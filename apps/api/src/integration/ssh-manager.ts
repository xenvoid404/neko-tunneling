import { dayjs } from '#lib/dayjs';

export class SshManager {
  public async addUser(username: string, password: string, expired: number): Promise<boolean> {
    const cmdAdd =
      await Bun.$`useradd -M -N -s /bin/false ${username} -e ${dayjs().add(expired, 'day').format('YYYY-MM-DD')}`;
    if (cmdAdd.exitCode !== 0) return false;
    const cmdPass = await Bun.$`echo ${username}:${password} | chpasswd`;
    if (cmdPass.exitCode !== 0) {
      await this.delUser(username);
      return false;
    }
    return true;
  }
  public async delUser(username: string): Promise<boolean> {
    const cmdDel = await Bun.$`userdel -r ${username}`;
    if (cmdDel.exitCode !== 0) return false;
    return true;
  }
}
