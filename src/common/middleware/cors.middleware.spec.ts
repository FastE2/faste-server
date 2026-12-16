import { CorsMiddleware } from './cors.middleware';
import { Request, Response } from 'express';

describe('CorsMiddleware', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.CORS_ORIGINS;
    delete process.env.CORS_ORIGIN;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  const createMockResponse = () => {
    const headers: Record<string, string> = {};
    const sendStatus = jest.fn();
    const res = {
      setHeader: jest.fn((key: string, value: string) => {
        headers[key] = value;
      }),
      sendStatus,
    } as unknown as Response;
    return { res, headers, sendStatus };
  };

  it('sets CORS headers for an allowed origin from CORS_ORIGINS', () => {
    process.env.CORS_ORIGINS = 'http://localhost:3000, http://localhost:3300';
    const middleware = new CorsMiddleware();
    const { res, headers, sendStatus } = createMockResponse();
    const next = jest.fn();
    const req = {
      method: 'GET',
      headers: { origin: 'http://localhost:3300' },
    } as unknown as Request;

    middleware.use(req, res, next);

    expect(headers['Access-Control-Allow-Origin']).toBe(
      'http://localhost:3300',
    );
    expect(headers['Vary']).toBe('Origin');
    expect(headers['Access-Control-Allow-Credentials']).toBe('true');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('does not set Access-Control-Allow-Origin for a disallowed origin', () => {
    process.env.CORS_ORIGIN = 'http://localhost:3000';
    const middleware = new CorsMiddleware();
    const { res, headers, sendStatus } = createMockResponse();
    const next = jest.fn();
    const req = {
      method: 'GET',
      headers: { origin: 'https://evil.example.com' },
    } as unknown as Request;

    middleware.use(req, res, next);

    expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('responds with 204 and skips next() for OPTIONS preflight requests', () => {
    process.env.CORS_ORIGIN = 'http://localhost:3000';
    const middleware = new CorsMiddleware();
    const { res, headers, sendStatus } = createMockResponse();
    const next = jest.fn();
    const req = {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:3000',
        'access-control-request-headers': 'Authorization, Content-Type',
      },
    } as unknown as Request;

    middleware.use(req, res, next);

    expect(headers['Access-Control-Allow-Headers']).toBe(
      'Authorization, Content-Type',
    );
    expect(sendStatus).toHaveBeenCalledWith(204);
    expect(next).not.toHaveBeenCalled();
  });
});
