import { LoginUseCase } from '../use-cases/login.use-case';
import { PostgreSQLUserRepository } from '../adapters/database.adapter';
import { JwtTokenService } from '../adapters/jwt.adapter';

// Evento de API Gateway HTTP API (payload format 2.0) — ver serverless.yml
type ApiGatewayV2Event = {
  body?: string;
  headers?: { [key: string]: string };
  rawPath?: string;
  requestContext?: {
    http?: {
      method?: string;
      path?: string;
    };
  };
};

type LambdaResponse = {
  statusCode: number;
  body: string;
  headers: { 'Content-Type': string };
  multiValueHeaders?: Record<string, string[]>;
};

function getCookieToken(headers?: Record<string, string>) {
  const rawCookies = headers?.cookie || headers?.Cookie || '';

  return rawCookies
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith('auth_token='))
    ?.slice('auth_token='.length);
}

function sessionCookie(token: string) {
  return `auth_token=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`;
}

function jsonResponse(
  statusCode: number,
  body: unknown,
  multiValueHeaders?: Record<string, string[]>
): LambdaResponse {
  return {
    statusCode,
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
    ...(multiValueHeaders ? { multiValueHeaders } : {}),
  };
}

async function handleLogin(event: ApiGatewayV2Event): Promise<LambdaResponse> {
  const { user, password } = JSON.parse(event.body || '{}');

  if (!user || !password) {
    return jsonResponse(400, { error: 'Faltan campos requeridos: user y password' });
  }

  const userRepository = new PostgreSQLUserRepository();
  const jwtService = new JwtTokenService();
  const loginUseCase = new LoginUseCase(userRepository, jwtService);

  try {
    const result = await loginUseCase.execute(user, password);

    return jsonResponse(
      200,
      {
        token: result.token,
        user: result.user,
        expiresIn: result.expiresIn,
      },
      { 'Set-Cookie': [sessionCookie(result.token)] }
    );
  } catch (err: any) {
    const statusCode = err.statusCode || 500;
    return jsonResponse(statusCode, {
      error: statusCode === 401 ? err.message : 'Error interno del servidor',
      ...(statusCode !== 401 ? { details: err.message } : {}),
    });
  }
}

async function handleVerify(event: ApiGatewayV2Event): Promise<LambdaResponse> {
  const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const token = getCookieToken(event.headers) || bearerToken;

  if (!token) {
    return jsonResponse(401, { error: 'Token inválido o expirado' });
  }

  const jwtService = new JwtTokenService();
  const result = await jwtService.verifyToken(token);

  if (!result.valid) {
    return jsonResponse(401, { error: 'Token inválido o expirado' });
  }

  const decoded = result.decoded || {};
  return jsonResponse(200, {
    user: {
      id: decoded.userId || decoded.sub || '',
      fullName: decoded.username || decoded.user || '',
      username: decoded.username || decoded.user || '',
      role: decoded.role || '',
      permissions: decoded.permissions || [],
    },
    expiresIn: '1h',
  });
}

export async function handler(event: ApiGatewayV2Event): Promise<LambdaResponse> {
  try {
    const method = event.requestContext?.http?.method || '';
    const path = event.rawPath || event.requestContext?.http?.path || '';

    if (method === 'POST' && path.endsWith('/auth/login')) {
      return await handleLogin(event);
    }

    if (method === 'GET' && path.endsWith('/auth/verify')) {
      return await handleVerify(event);
    }

    return jsonResponse(404, { error: 'Ruta no encontrada' });
  } catch (err: any) {
    console.error('Error en handler de autorización:', err);
    return jsonResponse(500, {
      error: 'Error interno del servidor',
      details: err.message,
    });
  }
}
