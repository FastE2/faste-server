import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

const DEFAULT_ALLOWED_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
const DEFAULT_ALLOWED_HEADERS =
  'Content-Type, Authorization, X-Requested-With, Accept, Origin';
const PREFLIGHT_MAX_AGE_SECONDS = '86400';

@Injectable()
export class CorsMiddleware implements NestMiddleware {
  private readonly allowedOrigins: string[];

  constructor() {
    const rawOrigins =
      process.env.CORS_ORIGINS ?? process.env.CORS_ORIGIN ?? '';
    this.allowedOrigins = rawOrigins
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  use(req: Request, res: Response, next: NextFunction): void {
    const origin = req.headers.origin;
    const isAllowed =
      this.allowedOrigins.length === 0 ||
      this.allowedOrigins.includes('*') ||
      (origin !== undefined && this.allowedOrigins.includes(origin));

    if (origin && isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }

    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', DEFAULT_ALLOWED_METHODS);

    const requestHeaders = req.headers['access-control-request-headers'];
    res.setHeader(
      'Access-Control-Allow-Headers',
      typeof requestHeaders === 'string' && requestHeaders.trim().length > 0
        ? requestHeaders
        : DEFAULT_ALLOWED_HEADERS,
    );
    res.setHeader('Access-Control-Max-Age', PREFLIGHT_MAX_AGE_SECONDS);

    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }

    next();
  }
}
