import { randomBytes } from 'node:crypto';

import type { Config } from '#config';
import type { SshManager } from '#integration/ssh-manager';
import { dayjs } from '#lib/dayjs';
import { AppError } from '#lib/error';

import * as dto from './dto';
import { UserRepository } from './repository';

export class UserService {
  constructor(
    private readonly cfg: Config,
    private readonly userRepo: UserRepository,
    private readonly sshMng: SshManager,
  ) {}

  public async createSsh(req: dto.CreateRequest) {
    if (!req.password) throw new AppError('VALIDATION_ERRORS', { fields: { password: ['password wajib diisi'] } });
    const usernameExist = this.userRepo.findByUsername(req.username);
    if (usernameExist) throw new AppError('VALIDATION_ERRORS', { fields: { username: ['username sudah digunakan'] } });

    const cmd = await this.sshMng.addUser(req.username, req.password);
    if (!cmd) throw new AppError('INTERNAL_SERVER_ERROR');

    const user = this.userRepo.create({
      protocol: 'ssh',
      username: req.username,
      password: req.password,
      limitIp: req.limitIp,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'day').toDate(),
    });
    if (!user) throw new AppError('INTERNAL_SERVER_ERROR');

    const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
    return {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      nameserver: this.cfg.APP_NAMESERVER,
      pubkey,
      username: user.username,
      password: user.password,
      expired: dayjs(user.expiredAt).format('YYYY-MM-DD HH:mm:ss'),
    };
  }
  public async trialSsh(req: dto.TrialRequest) {
    const username = `trial-${randomBytes(2).toString('hex')}`;
    const password = randomBytes(3).toString('hex');

    const cmd = await this.sshMng.addUser(username, password);
    if (!cmd) throw new AppError('INTERNAL_SERVER_ERROR');

    const user = this.userRepo.create({
      protocol: 'ssh',
      username,
      password,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'minute').toDate(),
    });
    if (!user) throw new AppError('INTERNAL_SERVER_ERROR');

    const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
    return {
      isp: this.cfg.APP_ISP,
      city: this.cfg.APP_CITY,
      hostname: this.cfg.APP_DOMAIN,
      nameserver: this.cfg.APP_NAMESERVER,
      pubkey,
      username: user.username,
      password: user.password,
      expired: dayjs(user.expiredAt).format('YYYY-MM-DD HH:mm:ss'),
    };
  }
}
