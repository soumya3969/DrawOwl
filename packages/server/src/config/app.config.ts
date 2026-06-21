import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  port: parseInt(process.env.PORT || '4000', 10),
  env: process.env.NODE_ENV || 'development',
  corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
  jwt: {
    secret: process.env.JWT_SECRET || 'drawflow-dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'drawflow-refresh-secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },
  cloudflare: {
    r2: {
      accountId: process.env.CF_R2_ACCOUNT_ID || '',
      accessKeyId: process.env.CF_R2_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.CF_R2_SECRET_ACCESS_KEY || '',
      bucket: process.env.CF_R2_BUCKET || 'drawflow',
      publicUrl: process.env.CF_R2_PUBLIC_URL || '',
    },
  },
  oauth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:4000/api/auth/google/callback',
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID || '',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
      callbackUrl: process.env.GITHUB_CALLBACK_URL || 'http://localhost:4000/api/auth/github/callback',
    },
  },
  rateLimit: {
    ttl: 60000,
    limit: 100,
  },
}));
