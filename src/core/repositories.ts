import { UserCredentials } from './entities';

export interface UserRepository {
  verifyUserPassword(username: string, password: string): Promise<boolean>;
  getUserCredentials(username: string): Promise<UserCredentials | null>;
  getUserPermissions(userId: number, roleId: number): Promise<string[]>;
}

export interface TokenService {
  generateToken(payload: { userId: string; username: string; role: string; permissions: string[] }): string;
  verifyToken(token: string): Promise<{ valid: boolean; decoded?: any; error?: string }>;
}