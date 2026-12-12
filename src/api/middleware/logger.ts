import { Elysia } from 'elysia';

import type { TrustProxyMiddleware } from '#api/middleware';
import type { Logger } from '#lib/logger';

export class LoggerMiddleware {
  constructor(
    private readonly log: Logger,
    private readonly trustProxyMdl: TrustProxyMiddleware,
  ) {}

  public handle() {
    return new Elysia({ name: 'logger-middleware' })
      .use(this.trustProxyMdl.handle())
      .derive(() => {
        const startTime = performance.now();
        return { startTime };
      })
      .onBeforeHandle(({ ip, path, request }) => {
        this.log.debug({ method: request.method, path, ip }, 'Request Masuk');
      })
      .onAfterResponse(({ ip, path, request, set, startTime }) => {
        this.log.info(
          {
            status: set.status,
            method: request.method,
            path,
            ip,
            latency: Math.round(performance.now() - startTime),
          },
          'Request Keluar',
        );
      })
      .as('global');
  }
}
