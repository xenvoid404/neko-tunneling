import { Elysia } from 'elysia';

import { Config } from '#config';
import { SshManager } from '#integration/ssh-manager';
import { XrayManager } from '#integration/xray-manager';
import { Logger } from '#lib/logger';
import { AuthMiddleware, LoggerMiddleware, RecoveryMiddleware } from '#middleware';
import { AccountRepository } from '#modules/account';
import { SshRouter, SshService } from '#modules/account/ssh';
import { TrojanRouter, TrojanService } from '#modules/account/trojan';
import { VlessRouter, VlessService } from '#modules/account/vless';
import { VmessRouter, VmessService } from '#modules/account/vmess';
import { DocsRouter } from '#modules/docs';
import { Sqlite } from '#platform/sqlite';

const cfg = new Config(Bun.env);
const log = new Logger(cfg);
const sqlite = new Sqlite(cfg);

const sshMng = new SshManager(log);
const xrayMng = new XrayManager(log);

const accountRepo = new AccountRepository(sqlite);

const sshSvc = new SshService(cfg, accountRepo, sshMng);
const vmessSvc = new VmessService(cfg, accountRepo, xrayMng);
const vlessSvc = new VlessService(cfg, accountRepo, xrayMng);
const trojanSvc = new TrojanService(cfg, accountRepo, xrayMng);

const loggerMdl = new LoggerMiddleware(log);
const recoveryMdl = new RecoveryMiddleware(log);
const authMdl = new AuthMiddleware(cfg, log);

const docsRtr = new DocsRouter(cfg);
const sshRtr = new SshRouter(sshSvc);
const vmessRtr = new VmessRouter(vmessSvc);
const vlessRtr = new VlessRouter(vlessSvc);
const trojanRtr = new TrojanRouter(trojanSvc);

const app = new Elysia({ name: 'main-router' })
  .use(loggerMdl.handle())
  .use(recoveryMdl.handle())
  .use(docsRtr.register())
  .use(authMdl.handle())
  .use(sshRtr.register())
  .use(vmessRtr.register())
  .use(vlessRtr.register())
  .use(trojanRtr.register());

log.info('Semua konstruktor berhasil dimuat');

sqlite.open();
log.info('Setup SQLite berhasil');

app.listen(cfg.APP_PORT);
log.info(`HTTP server berjalan di port ${cfg.APP_PORT}`);

function shutdown(signal: string) {
  log.info(`Menerima signal ${signal}, mematikan sistem...`);
  app.stop();
  log.info('HTTP server berhasil dimatikan');
  sqlite.close();
  log.info('Koneksi SQLite berhasil ditutup');
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
