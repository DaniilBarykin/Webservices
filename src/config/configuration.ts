import { LogLevel } from '@nestjs/common';

export default (): ServerConfig => ({
  env: process.env.NODE_ENV || '',
  port: parseInt(process.env.PORT || '3000'),
  cors: {
    origins: process.env.CORS_ORIGINS
      ? (JSON.parse(process.env.CORS_ORIGINS) as string[])
      : [],
    maxAge: parseInt(process.env.CORS_MAX_AGE || String(3 * 60 * 60)),
  },
  database: {
    url: process.env.DATABASE_URL || '',
  },
  log: {
    levels: process.env.LOG_LEVELS
      ? (JSON.parse(process.env.LOG_LEVELS) as LogLevel[])
      : ['log', 'error', 'warn'],
    disabled: process.env.LOG_DISABLED === 'true',
  },
  uploads: {
    dir: process.env.UPLOADS_DIR || 'uploads',
    maxFileSize: parseInt(
      process.env.UPLOADS_MAX_FILE_SIZE || String(5 * 1024 * 1024),
    ),
  },
  auth: {
    maxDelay: parseInt(process.env.AUTH_MAX_DELAY || '5000'),
    hashLength: parseInt(process.env.AUTH_HASH_LENGTH || '32'),
    timeCost: parseInt(process.env.AUTH_HASH_TIME_COST || '6'),
    memoryCost: parseInt(process.env.AUTH_HASH_MEMORY_COST || '65536'),
    jwt: {
      expirationInterval:
        Number(process.env.AUTH_JWT_EXPIRATION_INTERVAL) || 3600,
      secret: process.env.AUTH_JWT_SECRET || '',
      audience: process.env.AUTH_JWT_AUDIENCE || 'webshop.hogent.be',
      issuer: process.env.AUTH_JWT_ISSUER || 'webshop.hogent.be',
    },
  },
});

export interface ServerConfig {
  env: string;
  port: number;
  cors: CorsConfig;
  database: DatabaseConfig;
  log: LogConfig;
  uploads: UploadsConfig;
  auth: AuthConfig;
}

export interface UploadsConfig {
  dir: string;
  maxFileSize: number;
}

export interface CorsConfig {
  origins: string[];
  maxAge: number;
}

export interface DatabaseConfig {
  url: string;
}

export interface LogConfig {
  levels: LogLevel[];
  disabled: boolean;
}

export interface JwtConfig {
  expirationInterval: number;
  secret: string;
  audience: string;
  issuer: string;
}

export interface AuthConfig {
  maxDelay: number;
  hashLength: number;
  timeCost: number;
  memoryCost: number;
  jwt: JwtConfig;
}
