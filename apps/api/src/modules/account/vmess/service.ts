import crypto from 'node:crypto';

import type { Config } from '#config';
import type { XrayManager } from '#integration/xray-manager';
import { dayjs } from '#lib/dayjs';
import { AppError } from '#lib/error';
import type { AccountRepository } from '#modules/account';

import * as dto from './dto';

export class VmessService {
  constructor(
    private readonly cfg: Config,
    private readonly accountRepo: AccountRepository,
    private readonly xrayMng: XrayManager,
  ) {}

  public async create(req: dto.CreateRequest) {
    const usernameExist = this.accountRepo.findByUsername(req.username);
    if (usernameExist) throw new AppError('VALIDATION_ERRORS', { fields: { username: ['username sudah digunakan'] } });

    const password = Bun.randomUUIDv7();
    const cmdMem = await this.xrayMng.addToMemory('vmess', req.username, password);
    if (!cmdMem) throw new AppError('INTERNAL_SERVER_ERROR');

    const cmdFile = await this.xrayMng.addToJson('vmess', req.username, password);
    if (!cmdFile) throw new AppError('INTERNAL_SERVER_ERROR');

    const account = this.accountRepo.create({
      type: 'create',
      protocol: 'vmess',
      username: req.username,
      password,
      limitIp: req.limitIp,
      limitQuota: req.limitQuota,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'day').toDate(),
    });
    if (!account) throw new AppError('INTERNAL_SERVER_ERROR');

    return {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      username: account.username,
      password: account.password,
      expired: dayjs(account.expiredAt).format('YYYY-MM-DD, HH:mm:ss'),
      port: {
        tls: ['443', '8443'],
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
  }

  public async trial(req: dto.TrialRequest) {
    const username = `trial-${crypto.randomBytes(3).toString('hex')}`;
    const password = Bun.randomUUIDv7();

    const cmdMem = await this.xrayMng.addToMemory('vmess', username, password);
    if (!cmdMem) throw new AppError('INTERNAL_SERVER_ERROR');

    const account = this.accountRepo.create({
      type: 'trial',
      protocol: 'vmess',
      username,
      password,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'minute').toDate(),
    });
    if (!account) throw new AppError('INTERNAL_SERVER_ERROR');

    return {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      username: account.username,
      password: account.password,
      expired: dayjs(account.expiredAt).format('YYYY-MM-DD, HH:mm:ss'),
      port: {
        tls: ['443', '8443'],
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
  }
}
