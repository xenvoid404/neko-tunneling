import { Elysia } from 'elysia';

import type { Logger } from '#lib/logger';

export class LoggerMiddleware {
  constructor(private readonly log: Logger) {}

  public handle() {
    return new Elysia({ name: 'logger-middleware' })
      .derive(({ request, server }) => {
        const ip = (server?.requestIP(request)?.address ?? 'unknown').replace(/^::ffff:/, '');
        const startTime = performance.now();
        return { ip, startTime };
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
