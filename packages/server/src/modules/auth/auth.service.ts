import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { User } from '../users/entities/user.entity';
import { SignUpDto } from './dto/signup.dto';
import { SignInDto } from './dto/signin.dto';
import { JWTPayload } from '@drawflow/shared';

@Injectable()
export class AuthService {
  private readonly SALT_ROUNDS = 12;

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async signUp(dto: SignUpDto) {
    const existing = await this.userRepo.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.SALT_ROUNDS);

    const user = this.userRepo.create({
      id: uuidv4(),
      email: dto.email,
      passwordHash,
      name: dto.name,
      status: 'active',
      emailVerified: false,
      preferences: {
        theme: 'system',
        canvasSettings: {
          defaultTool: 'select',
          defaultColor: '#000000',
          defaultStrokeWidth: 2,
          gridEnabled: true,
          snapEnabled: true,
        },
        notifications: {
          emailOnComment: true,
          emailOnMention: true,
          emailOnInvite: true,
          pushEnabled: false,
        },
        locale: 'en-US',
        timezone: 'UTC',
      },
    });

    await this.userRepo.save(user);
    const tokens = await this.generateTokens(user);

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async signIn(dto: SignInDto) {
    const user = await this.userRepo.findOne({ where: { email: dto.email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === 'suspended') {
      throw new UnauthorizedException('Account suspended');
    }

    user.lastLoginAt = new Date().toISOString();
    user.status = 'active';
    await this.userRepo.save(user);

    const tokens = await this.generateTokens(user);

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async validateUser(userId: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { id: userId } });
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET || 'drawflow-refresh-secret',
      });
      const user = await this.validateUser(payload.sub);
      if (!user) {
        throw new UnauthorizedException('User not found');
      }
      return this.generateTokens(user);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async handleOAuthLogin(profile: {
    provider: string;
    providerId: string;
    email: string;
    name: string;
    avatarUrl?: string;
  }) {
    // Find or create user from OAuth
    let user = await this.userRepo
      .createQueryBuilder('user')
      .leftJoin('user', 'auth_accounts', 'auth_accounts')
      .where('auth_accounts.provider = :provider AND auth_accounts.provider_account_id = :providerId', {
        provider: profile.provider,
        providerId: profile.providerId,
      })
      .getOne();

    if (!user) {
      // Check if user exists with same email
      user = await this.userRepo.findOne({ where: { email: profile.email } });
      if (!user) {
        user = this.userRepo.create({
          id: uuidv4(),
          email: profile.email,
          name: profile.name,
          avatarUrl: profile.avatarUrl || null,
          status: 'active',
          emailVerified: true,
          preferences: {
            theme: 'system',
            canvasSettings: {
              defaultTool: 'select',
              defaultColor: '#000000',
              defaultStrokeWidth: 2,
              gridEnabled: true,
              snapEnabled: true,
            },
            notifications: {
              emailOnComment: true,
              emailOnMention: true,
              emailOnInvite: true,
              pushEnabled: false,
            },
            locale: 'en-US',
            timezone: 'UTC',
          },
        });
        await this.userRepo.save(user);
      }
    }

    user.lastLoginAt = new Date().toISOString();
    await this.userRepo.save(user);

    const tokens = await this.generateTokens(user);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  private async generateTokens(user: User) {
    const payload: JWTPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET || 'drawflow-refresh-secret',
      expiresIn: '30d',
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60,
    };
  }

  private sanitizeUser(user: User) {
    const { passwordHash, ...sanitized } = user as any;
    return sanitized;
  }
}
