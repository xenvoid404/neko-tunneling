import { Logger } from '#lib/logger';

export class SshManager {
  constructor(private readonly log: Logger) {}

  public async addUser(username: string, password: string): Promise<boolean> {
    try {
      await Bun.$`useradd -M -N -s /bin/false ${username}`.quiet();
    } catch (err) {
      this.log.error({ err }, 'useradd ssh gagal');
      return false;
    }

    try {
      await Bun.$`echo ${username}:${password} | chpasswd`.quiet();
      return true;
    } catch (err) {
      this.log.error({ err }, 'chpasswd ssh gagal');
      return await this.delUser(username);
    }
  }
  public async delUser(username: string): Promise<boolean> {
    try {
      await Bun.$`userdel -r ${username}`.quiet();
      return true;
    } catch (err) {
      this.log.error({ err }, 'userdel ssh gagal');
      return false;
    }
  }
}
