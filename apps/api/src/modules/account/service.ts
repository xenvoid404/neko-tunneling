import type { Config } from '#config';
import type { SshManager } from '#integration/ssh-manager';
import type { XrayManager } from '#integration/xray-manager';
import { dayjs } from '#lib/dayjs';
import { AppError } from '#lib/error';
import type { Account } from '#platform/sqlite/type';

import * as dto from './dto';
import { AccountRepository } from './repository';

export class AccountService {
  constructor(
    private readonly cfg: Config,
    private readonly accountRepo: AccountRepository,
    private readonly sshMng: SshManager,
    private readonly xrayMng: XrayManager,
  ) {}

  public async create(req: dto.CreateRequest, protocol: Account['protocol']) {
    if (protocol === 'ssh' && !req.password) {
      throw new AppError('VALIDATION_ERRORS', { fields: { password: ['password wajib diisi'] } });
    }
    const usernameExist = this.accountRepo.findByUsername(req.username);
    if (usernameExist) throw new AppError('VALIDATION_ERRORS', { fields: { username: ['username sudah digunakan'] } });

    let cred: string;
    if (protocol === 'ssh') {
      cred = req.password!;
      const cmd = await this.sshMng.addUser(req.username, cred);
      if (!cmd) throw new AppError('INTERNAL_SERVER_ERROR');
    } else {
      cred = Bun.randomUUIDv7();
      const cmdMem = await this.xrayMng.addToMemory(protocol, req.username, cred);
      if (!cmdMem) throw new AppError('INTERNAL_SERVER_ERROR');
      const cmdFile = await this.xrayMng.addToJson(protocol, req.username, cred);
      if (!cmdFile) throw new AppError('INTERNAL_SERVER_ERROR');
    }

    const account = this.accountRepo.create({
      type: 'create',
      protocol,
      username: req.username,
      password: cred,
      limitIp: req.limitIp,
      limitQuota: req.limitQuota,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'day').toDate(),
    });
    if (!account) throw new AppError('INTERNAL_SERVER_ERROR');

    return await this.makeCreateRes(account);
  }

  private async makeCreateRes(account: Account) {
    const base = {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      username: account.username,
      password: account.password,
      expired: dayjs(account.expiredAt).format('DD-MM-YYYY, HH:mm:ss'),
      port: {
        tls: ['443', '8443'],
      },
    };

    switch (account.protocol) {
      case 'ssh':
        const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
        return {
          ...base,
          nameserver: this.cfg.APP_NAMESERVER,
          pubkey,
          port: {
            ...base.port,
            ntls: ['80', '8080'],
            ovpntcp: ['1194'],
            ovpnudp: ['25000'],
            slowdns: ['53', '5300'],
            udpcustom: ['1-65535'],
            udpgw: ['7100', '7200', '7300', '7400', '7500', '7600'],
          },
          payload: 'GET / HTTP/1.1[crlf]Host: [host_port][crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
        };
      case 'vmess':
        return {
          ...base,
          port: {
            ...base.port,
            ntls: ['80', '8080'],
          },
          path: {
            ws: '/vmess-ws',
            hu: '/vmess-hu',
            grpc: 'vmess-grpc',
          },
          link: {
            tls: this.xrayMng.makeVmessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'ws',
              path: '/vmess-ws',
              isTls: true,
            }),
            ntls: this.xrayMng.makeVmessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 80,
              username: account.username,
              password: account.password,
              net: 'ws',
              path: '/vmess-ws',
              isTls: false,
            }),
            hutls: this.xrayMng.makeVmessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'httpupgrade',
              path: '/vmess-hu',
              isTls: true,
            }),
            huntls: this.xrayMng.makeVmessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 80,
              username: account.username,
              password: account.password,
              net: 'httpupgrade',
              path: '/vmess-hu',
              isTls: false,
            }),
            grpc: this.xrayMng.makeVmessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'grpc',
              path: 'vmess-grpc',
              isTls: true,
            }),
          },
        };
      case 'vless':
        return {
          ...base,
          port: {
            ...base.port,
            ntls: ['80', '8080'],
          },
          path: {
            ws: '/vless-ws',
            hu: '/vless-hu',
            grpc: 'vless-grpc',
          },
          link: {
            tls: this.xrayMng.makeVlessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'ws',
              path: '/vless-ws',
              isTls: true,
            }),
            ntls: this.xrayMng.makeVlessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 80,
              username: account.username,
              password: account.password,
              net: 'ws',
              path: '/vless-ws',
              isTls: false,
            }),
            hutls: this.xrayMng.makeVlessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'httpupgrade',
              path: '/vless-hu',
              isTls: true,
            }),
            huntls: this.xrayMng.makeVlessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 80,
              username: account.username,
              password: account.password,
              net: 'httpupgrade',
              path: '/vless-hu',
              isTls: false,
            }),
            grpc: this.xrayMng.makeVlessLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'grpc',
              path: 'vless-grpc',
              isTls: true,
            }),
          },
        };
      case 'trojan':
        return {
          ...base,
          port: {
            ...base.port,
          },
          path: {
            ws: '/trojan-ws',
            hu: '/trojan-hu',
            grpc: 'trojan-grpc',
          },
          link: {
            tls: this.xrayMng.makeTrojanLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'ws',
              path: '/trojan-ws',
              isTls: true,
            }),
            hutls: this.xrayMng.makeTrojanLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'httpupgrade',
              path: '/trojan-hu',
              isTls: true,
            }),
            grpc: this.xrayMng.makeTrojanLink({
              hostname: this.cfg.APP_DOMAIN,
              port: 443,
              username: account.username,
              password: account.password,
              net: 'grpc',
              path: 'trojan-grpc',
              isTls: true,
            }),
          },
        };
    }
  }
}
