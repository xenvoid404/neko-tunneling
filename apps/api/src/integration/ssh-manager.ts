import { dayjs } from '#lib/dayjs';

export class SshManager {
  public async addUser(username: string, password: string, expired: string): Promise<boolean> {
    const cmdAdd = await Bun.$`useradd -M -N -s /bin/false ${username} -e ${dayjs(expired).format('YYYY-MM-DD')}`;
    if (cmdAdd.exitCode !== 0) return false;
    const cmdPass = await Bun.$`chpasswd ${username}:${password}`;
    if (cmdPass.exitCode !== 0) {
      await this.delUser(username);
      return false;
    }
    return true;
  }
  public async delUser(username: string): Promise<boolean> {
    const cmdDel = await Bun.$`userdel ${username}`;
    if (cmdDel.exitCode !== 0) return false;
    return true;
  }
}
