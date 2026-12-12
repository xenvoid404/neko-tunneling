import crypto from 'node:crypto';

import { AccountRepository } from '#api/modules/account';
import { ConfigRepository } from '#api/modules/config';
import { ApiError } from '#lib/api-error';
import type { Logger } from '#lib/logger';
import type { SshManager } from '#lib/ssh-manager';
import { dayjs } from '#utils/dayjs';

import * as dto from './dto';

export class SshService {
  constructor(
    private readonly log: Logger,
    private readonly configRepo: ConfigRepository,
    private readonly accountRepo: AccountRepository,
    private readonly sshMng: SshManager,
  ) {}

  public async create(req: dto.CreateRequest) {
    const usernameExist = this.accountRepo.findByUsername(req.username);
    if (usernameExist) {
      this.log.warn('create akun ssh gagal karena username sudah digunakan');
      throw new ApiError('VALIDATION_ERRORS', { fields: { username: ['username sudah digunakan'] } });
    }

    const cmd = await this.sshMng.addUser(req.username, req.password);
    if (!cmd) throw new ApiError('INTERNAL_SERVER_ERROR');

    const account = this.accountRepo.create({
      type: 'create',
      protocol: 'ssh',
      username: req.username,
      password: req.password,
      limitIp: req.limitIp,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'day').toDate(),
    });
    if (!account) {
      this.log.error('gagal insert data akun ssh ke database');
      throw new ApiError('INTERNAL_SERVER_ERROR');
    }

    const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
    const config = this.configRepo.find();
    if (!config) {
      this.log.error('gagal ambil data config dari database');
      throw new ApiError('INTERNAL_SERVER_ERROR');
    }

    return {
      isp: config.isp,
      city: config.city,
      hostname: config.domain,
      nameserver: config.nameserver,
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
    if (!cmd) throw new ApiError('INTERNAL_SERVER_ERROR');

    const account = this.accountRepo.create({
      type: 'trial',
      protocol: 'ssh',
      username,
      password,
      status: 'active',
      expiredAt: dayjs().add(req.expired, 'minute').toDate(),
    });
    if (!account) {
      this.log.error('gagal insert ssh trial ke database');
      throw new ApiError('INTERNAL_SERVER_ERROR');
    }

    const pubkey = (await Bun.file('/etc/slowdns/server.pub').text()).trim();
    const config = this.configRepo.find();
    if (!config) {
      this.log.error('gagal ambil data config dari database');
      throw new ApiError('INTERNAL_SERVER_ERROR');
    }

    return {
      isp: config.isp,
      city: config.city,
      hostname: config.domain,
      nameserver: config.nameserver,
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

  public renew(req: dto.RenewRequest) {
    const account = this.accountRepo.findByUsername(req.username);
    if (!account) {
      this.log.error('gagal mencari data akun ssh di database');
      throw new ApiError('NOT_FOUND', { message: 'akun tidak ditemukan' });
    }
    if (account.type === 'trial') {
      this.log.warn('renew akun ssh ditolak karena tipe trial');
      throw new ApiError('CONFLICT', { message: 'Akun trial tidak bisa diperpanjang' });
    }

    const oldExp = account.expiredAt;
    const newExp = dayjs(oldExp).add(req.expired, 'day').toDate();

    const updated = this.accountRepo.updateExpiredById(account.id, newExp);
    if (!updated) {
      this.log.error('gagal update expired akun ssh di database');
      throw new ApiError('INTERNAL_SERVER_ERROR');
    }

    return {
      username: updated.username,
      from: dayjs(oldExp).format('YYYY-MM-DD, HH:mm:ss'),
      to: dayjs(updated.expiredAt).format('YYYY-MM-DD, HH:mm:ss'),
    };
  }

  public async delete(param: dto.DeleteParam) {
    const account = this.accountRepo.findByUsername(param.username);
    if (!account) {
      this.log.error('gagal mencari data akun ssh di database');
      throw new ApiError('NOT_FOUND', { message: 'akun tidak ditemukan' });
    }
    if (account.type === 'trial') {
      this.log.warn('delete akun ssh ditolak karena tipe trial');
      throw new ApiError('CONFLICT', { message: 'Akun trial tidak bisa dihapus' });
    }

    const cmd = await this.sshMng.delUser(account.username);
    if (!cmd) throw new ApiError('INTERNAL_SERVER_ERROR');

    const deleted = this.accountRepo.delById(account.id);
    if (!deleted) {
      this.log.error('gagal hapus akun ssh dari database');
      throw new ApiError('INTERNAL_SERVER_ERROR');
    }
  }
}
