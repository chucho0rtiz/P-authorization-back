import { UserRepository } from '../core/repositories';
import { TokenService } from '../core/repositories';
import { UserCredentials, AuthResult } from '../core/entities';

export class InvalidCredentialsError extends Error {
  statusCode = 401;

  constructor(message: string) {
    super(message);
    this.name = 'InvalidCredentialsError';
  }
}

export class LoginUseCase {
  constructor(
    private userRepository: UserRepository,
    private tokenService: TokenService
  ) {}

  async execute(username: string, password: string): Promise<AuthResult> {
    // validamos que la contraseña sea correctas y si haga match con un usuario
    const userExists = await this.userRepository.verifyUserPassword(username, password);

    if (!userExists) {
      throw new InvalidCredentialsError('Credenciales inválidas: usuario o contraseña incorrectos');
    }

    // Verificamos que el usuario realmente tenga un rol asignado
    const userData = await this.userRepository.getUserCredentials(username) as UserCredentials;

    if (!userData) {
      throw new InvalidCredentialsError('Usuario no encontrado');
    }

    // busca los permisos según el rol del usuario
    const permissions = await this.userRepository.getUserPermissions(userData.id, userData.id_rol);

    const token = this.tokenService.generateToken({
      userId: userData.id.toString(),
      username: userData.user,
      role: userData.rol_name,
      permissions,
    });

    return {
      token,
      user: {
        id: userData.id,
        fullName: userData.full_name || userData.user,
        username: userData.user,
        role: userData.rol_name,
        permissions,
      },
      expiresIn: '1h',
    };
  }
}