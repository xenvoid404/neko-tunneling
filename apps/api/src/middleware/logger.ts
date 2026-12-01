import { Elysia } from 'elysia';

import type { Logger } from '#lib/logger';

export class LoggerMiddleware {
  constructor(private readonly log: Logger) {}

  public handle() {
    return new Elysia({ name: 'logger-middleware' })
      .derive(({ server, request }) => {
        const ip = (server?.requestIP(request)?.address ?? 'unknown').replace(/^::ffff:/, '');
        const startTime = performance.now();
        return { ip, startTime };
      })
      .onBeforeHandle(({ request, ip }) => {
        this.log.debug({ method: request.method, path: new URL(request.url).pathname, ip: ip }, 'Request Masuk');
      })
      .onAfterResponse(({ ip, request, set, startTime }) => {
        this.log.info(
          {
            status: set.status,
            method: request.method,
            path: new URL(request.url).pathname,
            ip: ip,
            latency: Math.round(performance.now() - startTime),
          },
          'Request Keluar',
        );
      })
      .as('global');
  }
}
