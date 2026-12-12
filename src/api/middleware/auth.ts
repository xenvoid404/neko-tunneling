import crypto from 'node:crypto';

import { Elysia } from 'elysia';

import type { TrustProxyMiddleware } from '#api/middleware';
import type { ConfigRepository } from '#api/modules/config';
import { ApiError } from '#lib/api-error';
import type { Logger } from '#lib/logger';

export class AuthMiddleware {
  constructor(
    private readonly log: Logger,
    private readonly trustProxyMdl: TrustProxyMiddleware,
    private readonly configRepo: ConfigRepository,
  ) {}

  public handle() {
    return new Elysia({ name: 'auth-middleware' })
      .use(this.trustProxyMdl.handle())
      .onBeforeHandle(({ headers, ip, path, request }) => {
        const authHeader = headers['authorization'];
        const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : '';
        if (!bearerToken) {
          this.log.warn({ method: request.method, path, ip }, 'akses endpoint tanpa token');
          throw new ApiError('UNAUTHORIZED', { message: 'Token tidak valid' });
        }

        const config = this.configRepo.find();
        if (!config) {
          this.log.error('konfigurasi tidak ditemukan di database');
          throw new ApiError('INTERNAL_SERVER_ERROR');
        }

        const expected = Buffer.from(config.apiToken, 'hex');
        const received = Buffer.from(bearerToken, 'hex');
        const allowed = received.length === expected.length && crypto.timingSafeEqual(received, expected);
        if (!allowed) {
          this.log.warn({ method: request.method, path, ip }, 'token autentikasi tidak valid');
          throw new ApiError('UNAUTHORIZED', { message: 'Token tidak valid' });
        }

        return;
      })
      .as('global');
  }
}
