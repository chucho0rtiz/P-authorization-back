import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { UserRepository } from '../core/repositories';
import { UserCredentials } from '../core/entities';
import 'dotenv/config';

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'system_tickets',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  max: 20,
  ssl: process.env.DB_SSL_MODE === 'require' ? { rejectUnauthorized: false } : false,
});

pool.on('connect', () => console.log('Conexión a PostgreSQL establecida'));
pool.on('error', (err: Error) => {
  console.error('Error en la conexión de PostgreSQL:', err);
  process.exit(1);
});

export class PostgreSQLUserRepository implements UserRepository {
  async verifyUserPassword(username: string, password: string): Promise<boolean> {
    const query = 'SELECT password FROM users WHERE "user" = $1';
    const { rows } = await pool.query(query, [username]);

    if (rows.length === 0) return false;

    const { password: hashedPassword } = rows[0];
    return new Promise((resolve, reject) => {
      bcrypt.compare(password, hashedPassword, (err, response) => {
        if (err) reject(err);
        else resolve(response as boolean);
      });
    });
  }

  async getUserCredentials(username: string): Promise<UserCredentials | null> {
    const query = `
      SELECT u.id, u."user", u.password, u.id_rol, u.full_name, r.rol_name
      FROM users u
      JOIN roles r ON u.id_rol = r.id
      WHERE u."user" = $1
    `;
    const { rows } = await pool.query(query, [username]);

    if (rows.length === 0) return null;
    return rows[0] as UserCredentials;
  }

  async getUserPermissions(userId: number, roleId: number): Promise<string[]> {
    const query = `
      SELECT DISTINCT p.permiso_name
      FROM roles_permisos rp
      JOIN permisos p ON rp.id_permiso = p.id
      WHERE rp.id_rol = $1
    `;
    const { rows } = await pool.query(query, [roleId]);
    return rows.map((row: { permiso_name: string }) => row.permiso_name);
  }
}