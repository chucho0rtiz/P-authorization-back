export interface UserCredentials {
  id: number;
  user: string;
  password: string;
  id_rol: number;
  rol_name: string;
  full_name: string | null;
}

export interface AuthResult {
  token: string;
  user: {
    id: number;
    fullName: string | null;
    username: string;
    role: string;
    permissions: string[];
  };
  expiresIn: string;
}