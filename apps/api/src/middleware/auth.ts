import { timingSafeEqual } from 'node:crypto';

import { Elysia } from 'elysia';

import type { Config } from '#config';
import { AppError } from '#lib/error';
import type { Logger } from '#lib/logger';

export class AuthMiddleware {
  private readonly bypass = ['/docs'];

  constructor(
    private readonly cfg: Config,
    private readonly log: Logger,
  ) {}

  public handle() {
    return new Elysia({ name: 'auth-middleware' })
      .onBeforeHandle(({ headers, path, request }) => {
        if (this.bypass.some((p) => path.startsWith(p))) return;

        const authHeader = headers['authorization'];
        const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : '';
        if (!bearerToken) {
          this.log.warn({ method: request.method, path }, 'akses endpoint tanpa token');
          throw new AppError('UNAUTHORIZED', { message: 'Token tidak valid' });
        }

        const expected = Buffer.from(this.cfg.APP_KEY, 'hex');
        const received = Buffer.from(bearerToken, 'hex');
        const allowed = received.length === expected.length && timingSafeEqual(received, expected);
        if (!allowed) {
          this.log.warn({ method: request.method, path }, 'token autentikasi tidak valid');
          throw new AppError('UNAUTHORIZED', { message: 'Token tidak valid' });
        }

        return;
      })
      .as('global');
  }
}
