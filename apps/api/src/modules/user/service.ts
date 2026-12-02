import { AppError } from '#lib/error';

import * as dto from './dto';
import { UserRepository } from './repository';

export class UserService {
  constructor(private readonly userRepo: UserRepository) {}

  public async createSsh(req: dto.CreateRequest) {
    if (!req.password) throw new AppError('VALIDATION_ERRORS', { fields: { password: ['password wajib diisi'] } });

    const usernameExist = this.userRepo.findByUsername(req.username);
    if (usernameExist) throw new AppError('VALIDATION_ERRORS', { fields: { username: ['username sudah digunakan'] } });

    const cmdAdd = await Bun.$`useradd -M -N -s /bin/false ${req.username}`.nothrow().quiet();
    if (cmdAdd.exitCode !== 0) throw new AppError('INTERNAL_SERVER_ERROR');

    const cmdPass = await Bun.$`chpasswd ${req.username}:${req.password}`.nothrow().quiet();
    if (cmdPass.exitCode !== 0) {
      await Bun.$`userdel ${req.username}`;
      throw new AppError('INTERNAL_SERVER_ERROR');
    }
  }
}
