import { BlockList, isIP, isIPv6 } from 'node:net';

import { Elysia } from 'elysia';

export class TrustProxyMiddleware {
  private readonly trusted = new BlockList();

  constructor(cidrs: string[]) {
    for (const cidr of cidrs) {
      const [addr, prefix] = cidr.trim().split('/');
      if (!addr) continue;
      const v6 = isIPv6(addr);
      this.trusted.addSubnet(addr, prefix ? Number(prefix) : v6 ? 128 : 32, v6 ? 'ipv6' : 'ipv4');
    }
  }

  public handle() {
    return new Elysia({ name: 'trust-proxy-middleware' })
      .derive(({ request, server }) => {
        const peer = (server?.requestIP(request)?.address ?? 'unknown').replace(/^::ffff:/, '');
        const last = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
        const forwarded = this.isTrusted(peer) && last && isIP(last) ? last : undefined;
        return { ip: forwarded || peer };
      })
      .as('global');
  }

  private isTrusted(addr: string): boolean {
    const family = isIP(addr);
    return family !== 0 && this.trusted.check(addr, family === 6 ? 'ipv6' : 'ipv4');
  }
}
