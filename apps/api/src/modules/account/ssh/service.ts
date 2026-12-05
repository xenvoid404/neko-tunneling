import crypto from 'node:crypto';

import type { Config } from '#config';
import type { SshManager } from '#integration/ssh-manager';
import { dayjs } from '#lib/dayjs';
import { AppError } from '#lib/error';
import type { AccountRepository } from '#modules/account';

import * as dto from './dto';

export class SshService {
  constructor(
    private readonly cfg: Config,
    private readonly accountRepo: AccountRepository,
    private readonly sshMng: SshManager,
  ) {}

  public async create(req: dto.CreateRequest) {
    const usernameExist = this.accountRepo.findByUsername(req.username);
    if (usernameExist) throw new AppError('VALIDATION_ERRORS', { fields: { username: ['username sudah digunakan'] } });

    const cmd = await this.sshMng.addUser(req.username, req.password);
    if (!cmd) throw new AppError('INTERNAL_SERVER_ERROR');

    const account = this.accountRepo.create({
      type: 'create',
      protocol: 'ssh',
      username: req.username,
      password: req.password,
      limitIp: req.limitIp,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'day').toDate(),
    });
    if (!account) throw new AppError('INTERNAL_SERVER_ERROR');

    const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
    return {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      nameserver: this.cfg.APP_NAMESERVER,
      pubkey,
      username: account.username,
      password: account.password,
      expired: dayjs(account.expiredAt).format('YYYY-MM-DD, HH:mm:ss'),
      port: {
        tls: ['443', '8443'],
        ntls: ['80', '8080'],
        ovpntcp: ['1194'],
        ovpnudp: ['25000'],
        slowdns: ['53', '5300'],
        udpcustom: ['1-65535'],
        udpgw: ['7100', '7200', '7300', '7400', '7500', '7600'],
      },
      payload: 'GET / HTTP/1.1[crlf]Host: [host_port][crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
    };
  }

  public async trial(req: dto.TrialRequest) {
    const username = `trial-${crypto.randomBytes(3).toString('hex')}`;
    const password = crypto.randomBytes(3).toString('hex');

    const cmd = await this.sshMng.addUser(username, password);
    if (!cmd) throw new AppError('INTERNAL_SERVER_ERROR');

    const account = this.accountRepo.create({
      type: 'trial',
      protocol: 'ssh',
      username,
      password,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'minute').toDate(),
    });
    if (!account) throw new AppError('INTERNAL_SERVER_ERROR');

    const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
    return {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      nameserver: this.cfg.APP_NAMESERVER,
      pubkey,
      username: account.username,
      password: account.password,
      expired: dayjs(account.expiredAt).format('YYYY-MM-DD, HH:mm:ss'),
      port: {
        tls: ['443', '8443'],
        ntls: ['80', '8080'],
        ovpntcp: ['1194'],
        ovpnudp: ['25000'],
        slowdns: ['53', '5300'],
        udpcustom: ['1-65535'],
        udpgw: ['7100', '7200', '7300', '7400', '7500', '7600'],
      },
      payload: 'GET / HTTP/1.1[crlf]Host: [host_port][crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
    };
  }
}
