import { BlockList, isIP, isIPv6 } from 'node:net';

import { Elysia } from 'elysia';

export class TrustProxyMiddleware {
  private readonly trusted = new BlockList();
  private readonly headers = [
    'cf-connecting-ip',
    'true-client-ip',
    'cloudfront-viewer-address',
    'x-real-ip',
    'x-forwarded-for',
  ];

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
        const forwarded = this.isTrusted(peer) ? this.forwardedIp(request.headers) : undefined;
        return { ip: forwarded ?? peer };
      })
      .as('global');
  }

  private forwardedIp(headers: Headers): string | undefined {
    for (const name of this.headers) {
      const ip = this.parse(name, headers.get(name));
      if (ip && isIP(ip)) return ip;
    }
    return undefined;
  }
  private parse(name: string, value: string | null): string | undefined {
    if (!value) return undefined;
    if (name === 'x-forwarded-for') return value.split(',').at(-1)?.trim();
    if (name === 'cloudfront-viewer-address') {
      return value.slice(0, value.lastIndexOf(':')).replace(/^\[|\]$/g, '');
    }
    return value.trim();
  }
  private isTrusted(addr: string): boolean {
    const family = isIP(addr);
    return family !== 0 && this.trusted.check(addr, family === 6 ? 'ipv6' : 'ipv4');
  }
}
