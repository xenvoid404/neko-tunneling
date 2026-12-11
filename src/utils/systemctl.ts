export class Systemctl {
  public static async Enable(svc: string): Promise<void> {
    await Bun.$`systemctl daemon-reload`.nothrow();
    await Bun.$`systemctl enable ${svc}`.nothrow();
  }
  public static async Disable(svc: string): Promise<void> {
    await Bun.$`systemctl disable ${svc}`.nothrow();
  }
  public static async Start(svc: string): Promise<boolean> {
    await this.Enable(svc);
    await Bun.$`systemctl restart ${svc}`.nothrow();
    const isActive = await this.IsActive(svc);
    if (!isActive) return false;
    return true;
  }
  public static async Stop(svc: string): Promise<void> {
    await Bun.$`systemctl disable --now ${svc}`.nothrow();
  }
  public static async IsActive(svc: string): Promise<boolean> {
    const status = await Bun.$`systemctl is-active --quiet ${svc}`.nothrow().quiet();
    return status.exitCode === 0;
  }
}
