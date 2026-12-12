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
}
