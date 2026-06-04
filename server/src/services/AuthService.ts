import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { Database } from '../database/Database';
import { User, RegisterData, UserCredentials, AuthResponse, GameState, JWT_SECRET, TOKEN_EXPIRY } from '../types/auth';

export class AuthService {
  private userDB: Database<GameState>;

  constructor() {
    this.userDB = new Database<GameState>('gameState.json', {
      users: [],
      gameTime: 0,
      lastTickTime: new Date().toISOString(),
      announcements: []
    });
  }

  async register(data: RegisterData): Promise<AuthResponse> {
    const state = this.userDB.getData();

    if (state.users.find(u => u.username === data.username)) {
      return { success: false, message: '用户名已存在' };
    }

    if (state.users.find(u => u.email === data.email)) {
      return { success: false, message: '邮箱已被注册' };
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user: User = {
      id: uuidv4(),
      username: data.username,
      email: data.email,
      passwordHash,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };

    this.userDB.update(state => {
      state.users.push(user);
    });

    const token = this.generateToken(user);
    return {
      success: true,
      token,
      user: this.sanitizeUser(user)
    };
  }

  async login(credentials: UserCredentials): Promise<AuthResponse> {
    const state = this.userDB.getData();
    const user = state.users.find(u => u.username === credentials.username);

    if (!user) {
      return { success: false, message: '用户名或密码错误' };
    }

    const isValid = await bcrypt.compare(credentials.password, user.passwordHash);
    if (!isValid) {
      return { success: false, message: '用户名或密码错误' };
    }

    this.userDB.update(state => {
      const u = state.users.find(x => x.id === user.id);
      if (u) {
        u.lastLoginAt = new Date().toISOString();
      }
    });

    const token = this.generateToken(user);
    return {
      success: true,
      token,
      user: this.sanitizeUser(user)
    };
  }

  validateToken(token: string): User | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
      const state = this.userDB.getData();
      const user = state.users.find(u => u.id === decoded.userId);
      return user || null;
    } catch {
      return null;
    }
  }

  getGameState(): GameState {
    return this.userDB.getData();
  }

  updateGameState(updater: (state: GameState) => void): void {
    this.userDB.update(updater);
  }

  private generateToken(user: User): string {
    return jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, {
      expiresIn: TOKEN_EXPIRY
    });
  }

  private sanitizeUser(user: User): Omit<User, 'passwordHash'> {
    const { passwordHash, ...sanitized } = user;
    return sanitized;
  }

  getUserById(userId: string): User | null {
    const state = this.userDB.getData();
    return state.users.find(u => u.id === userId) || null;
  }

  getAllUsers(): Omit<User, 'passwordHash'>[] {
    const state = this.userDB.getData();
    return state.users.map(u => {
      const { passwordHash, ...sanitized } = u;
      return sanitized;
    });
  }
}
