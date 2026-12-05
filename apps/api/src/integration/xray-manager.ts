import crypto from 'node:crypto';
import fsp from 'node:fs/promises';

import type { Logger } from '#lib/logger';
import type { Account } from '#platform/sqlite/type';

type XrayProtocol = Exclude<Account['protocol'], 'ssh'>;

interface XrayMakeLink {
  hostname: string;
  port: number;
  username: Account['username'];
  password: Account['password'];
  net: 'ws' | 'grpc' | 'httpupgrade';
  path: string;
  isTls: boolean;
}

const XRAY_API = '127.0.0.1:62789';
const CONF_DIR = '/etc/xray/conf.d';

export class XrayManager {
  private readonly locks = new Map<XrayProtocol, Promise<unknown>>();

  constructor(private readonly log: Logger) {}

  public async addToMemory(protocol: XrayProtocol, username: string, password: string): Promise<boolean> {
    const data = await this.getJsonData(protocol);
    if (!data) return false;

    const client = this.buildClient(protocol, username, password);
    const inbounds = data.inbounds.map((ib: any) => ({ ...ib, settings: { ...ib.settings, clients: [client] } }));

    const tmpPath = `/tmp/xray-adu-${crypto.randomUUID()}.json`;
    try {
      await Bun.write(tmpPath, JSON.stringify({ inbounds }));
      await fsp.chmod(tmpPath, 0o600);
      await Bun.$`xray api adu -s=${XRAY_API} ${tmpPath}`.quiet();
      return true;
    } catch (err) {
      this.log.error({ err }, `gagal add user ${protocol} ke memory`);
      return false;
    } finally {
      await fsp.rm(tmpPath, { force: true }).catch(() => {});
    }
  }
  public addToJson(protocol: XrayProtocol, username: string, password: string): Promise<boolean> {
    return this.withLock(protocol, async () => {
      const path = this.getJsonPath(protocol);
      const data = await this.getJsonData(protocol);
      if (!data) return false;

      const client = this.buildClient(protocol, username, password);
      for (const ib of data.inbounds) {
        ib.settings ??= {};
        const others = (ib.settings.clients ?? []).filter((c: any) => c.email !== username);
        ib.settings.clients = [...others, client];
      }

      try {
        await this.atomicWrite(path, data);
        return true;
      } catch (err) {
        this.log.error({ err }, `gagal tulis json xray ${protocol}`);
        return false;
      }
    });
  }

  public async delFromMemory(protocol: XrayProtocol, username: string): Promise<boolean> {
    const data = await this.getJsonData(protocol);
    if (!data) return false;

    let ok = true;
    for (const ib of data.inbounds) {
      const tag = ib.tag;
      if (!tag) continue;

      try {
        await Bun.$`xray api rmu -s=${XRAY_API} -tag=${tag} ${username}`.quiet();
      } catch (err) {
        if (this.isNotFound(err)) continue;
        ok = false;
        this.log.error({ err, tag }, `gagal hapus user ${protocol} dari memory`);
      }
    }

    return ok;
  }
  public delFromJson(protocol: XrayProtocol, username: string): Promise<boolean> {
    return this.withLock(protocol, async () => {
      const path = this.getJsonPath(protocol);
      const data = await this.getJsonData(protocol);
      if (!data) return false;

      for (const ib of data.inbounds) {
        ib.settings ??= {};
        ib.settings.clients = (ib.settings.clients ?? []).filter((c: any) => c.email !== username);
      }

      try {
        await this.atomicWrite(path, data);
        return true;
      } catch (err) {
        this.log.error({ err }, `gagal tulis json xray ${protocol}`);
        return false;
      }
    });
  }

  public makeVmessLink({ hostname, port, username, password, net, path, isTls }: XrayMakeLink): string {
    const json = {
      v: '2',
      ps: username,
      add: hostname,
      port,
      id: password,
      aid: '0',
      scy: 'auto',
      net,
      type: 'none',
      host: hostname,
      path,
      tls: isTls ? 'tls' : '',
      sni: isTls ? hostname : '',
    };

    const link = Buffer.from(JSON.stringify(json)).toString('base64');
    return `vmess://${link}`;
  }
  public makeVlessLink({ hostname, port, username, password, net, path, isTls }: XrayMakeLink): string {
    const param = new URLSearchParams({
      security: isTls ? 'tls' : 'none',
      encryption: 'none',
      type: net,
    });

    if (isTls) param.set('sni', hostname);
    if (net === 'grpc') {
      param.set('mode', 'gun');
      param.set('serviceName', path);
    } else if (net === 'ws' || net === 'httpupgrade') {
      param.set('host', hostname);
      param.set('path', path);
    }

    return `vless://${password}@${hostname}:${port}?${param.toString()}#${username}`;
  }
  public makeTrojanLink({ hostname, port, username, password, net, path, isTls }: XrayMakeLink): string {
    const param = new URLSearchParams({
      security: isTls ? 'tls' : 'none',
      type: net,
    });

    if (isTls) param.set('sni', hostname);
    if (net === 'grpc') {
      param.set('mode', 'gun');
      param.set('serviceName', path);
    }
    if (net === 'ws' || net === 'httpupgrade') {
      param.set('path', path);
      param.set('host', hostname);
    }

    return `trojan://${password}@${hostname}:${port}?${param.toString()}#${username}`;
  }

  private withLock<T>(protocol: XrayProtocol, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(protocol) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.locks.set(
      protocol,
      next.catch(() => {}),
    );
    return next;
  }
  private isNotFound(err: unknown): boolean {
    const e = err as { stderr?: { toString(): string }; message?: string };
    const text = `${e?.stderr?.toString() ?? ''} ${e?.message ?? ''}`.toLowerCase();
    return text.includes('not found');
  }
  private getJsonPath(protocol: XrayProtocol): string {
    switch (protocol) {
      case 'vmess':
        return `${CONF_DIR}/002-vmess.json`;
      case 'vless':
        return `${CONF_DIR}/003-vless.json`;
      case 'trojan':
        return `${CONF_DIR}/004-trojan.json`;
    }
  }
  private async getJsonData(protocol: XrayProtocol): Promise<any | null> {
    const path = this.getJsonPath(protocol);
    try {
      const data = await Bun.file(path).json();
      if (!data || !Array.isArray(data.inbounds)) {
        throw new Error('field "inbounds" tidak ditemukan atau bukan array');
      }
      return data;
    } catch (err) {
      this.log.error({ err }, `gagal parsing json xray ${protocol}`);
      return null;
    }
  }
  private buildClient(protocol: XrayProtocol, username: string, password: string) {
    switch (protocol) {
      case 'vmess':
        return { id: password, alterId: 0, email: username };
      case 'vless':
        return { id: password, email: username };
      case 'trojan':
        return { password, email: username };
    }
  }
  private async atomicWrite(dest: string, data: unknown): Promise<void> {
    const tmpPath = `${dest}.tmp`;
    const bakPath = `${dest}.bak`;

    await fsp.copyFile(dest, bakPath).catch(() => {});

    try {
      const fh = await fsp.open(tmpPath, 'w', 0o644);
      try {
        await fh.writeFile(JSON.stringify(data, null, 2));
        await fh.sync();
      } finally {
        await fh.close();
      }

      const st = await fsp.stat(dest).catch(() => null);
      if (st) await fsp.chown(tmpPath, st.uid, st.gid).catch(() => {});
      await fsp.chmod(tmpPath, st ? st.mode & 0o777 : 0o644);

      await fsp.rename(tmpPath, dest);
    } catch (err) {
      await fsp.rm(tmpPath, { force: true }).catch(() => {});
      throw err;
    }
  }
}
