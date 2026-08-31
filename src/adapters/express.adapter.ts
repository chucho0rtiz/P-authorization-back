import { Request, Response } from 'express';
import { LoginUseCase } from '../use-cases/login.use-case';
import { PostgreSQLUserRepository } from '../adapters/database.adapter';
import { JwtTokenService } from '../adapters/jwt.adapter';

export function setupExpressServer() {
  const userRepository = new PostgreSQLUserRepository();
  const jwtService = new JwtTokenService();

  const loginUseCase = new LoginUseCase(userRepository, jwtService);

  const express = require('express');
  const app = express();
  app.use(express.json());

  // Crear el token
  app.post('/auth/login', async (req: Request, res: Response) => {
    try {
      const { user, password } = req.body;

      if (!user || !password) {
        return res.status(400).json({
          error: 'Faltan campos requeridos: user o password',
        });
      }

      const result = await loginUseCase.execute(user, password);

      res.cookie('auth_token', result.token, {
        httpOnly: true,
        secure: false, // Solo para desarrollo con http://localhost
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 1000, // 1 hora
      });

      res.json({
        token: result.token,
        user: {
          id: result.user.id,
          fullName: result.user.fullName,
          username: result.user.username,
          role: result.user.role,
          permissions: result.user.permissions,
        },
        expiresIn: result.expiresIn,
      });
    } catch (err: any) {
      console.error('Error en servidor local:', err);
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        error: statusCode === 401 ? err.message : 'Error interno del servidor',
        ...(statusCode !== 401 ? { details: err.message } : {}),
      });
    }
  });
  // Verificar el token
  app.get('/auth/verify', async (req: Request, res: Response) => {
    // Extraer token del header
    const authHeader = req.headers.authorization || '';
    const bearerToken  = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

    const cookies = Object.fromEntries(
      (req.headers.cookie || '')
        .split(';')
        .filter(Boolean)
        .map((cookie) => {
          const [key, ...value] = cookie.trim().split('=');
          return [key, decodeURIComponent(value.join('='))];
        })
    );

    const token = cookies.auth_token || bearerToken;
    
    const jwtService = new JwtTokenService();
    const result = await jwtService.verifyToken(token);
    
    if (!result.valid) {
      return res.status(401).json({ error: 'Token inválido o expirado' });
    }
    
    // Si es válido, retornar datos del payload
    const decoded = result.decoded || {};
    return res.json({
      token: '',  // Tuya es vacía, ya viene en header
      user: {
        id: decoded.userId || decoded.sub || '',
        fullName: decoded.username || decoded.user || '',
        username: decoded.username || decoded.user || '',
        role: decoded.role || '',
        permissions: decoded.permissions || [],
      },
      expiresIn: '1h',
    });
  });

  const port = process.env.PORT || 3001;
  const server = app.listen(port, () => {
    console.log(`🚀 Servidor local de autorización corriendo en http://localhost:${port}`);
    console.log('   POST /auth/login - Iniciar sesión y obtener JWT');
  });

  return server;
}