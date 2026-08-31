import jwt from 'jsonwebtoken';
import 'dotenv/config';

const rawSecret = process.env.JWT_SECRET;

if (!rawSecret) {
  throw new Error(
    'JWT_SECRET no está definido en las variables de entorno. Configúralo en el .env antes de iniciar el servicio.'
  );
}

const JWT_SECRET: string = rawSecret;

export class JwtTokenService {
  generateToken(payload: { userId: string; username: string; role: string; permissions: string[] }): string {
    return jwt.sign(
      payload,
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' } as any
    ) as string;
  }

  async verifyToken(token: string): Promise<{ valid: boolean; decoded?: any; error?: string }> {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      return { valid: true, decoded };
    } catch (error: any) {
      return { valid: false, error: error.message };
    }
  }
}