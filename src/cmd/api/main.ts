import { Elysia } from 'elysia';

import { AuthMiddleware, LoggerMiddleware, RecoveryMiddleware, TrustProxyMiddleware } from '#api/middleware';
import { ConfigRepository } from '#api/modules/config';
import { DocsRouter } from '#api/modules/docs';
import { Logger } from '#lib/logger';
import { Sqlite } from '#platform/sqlite';

const log = new Logger();
const sqlite = new Sqlite();

const configRepo = new ConfigRepository(sqlite);

const docsRtr = new DocsRouter();

const trustProxyMdl = new TrustProxyMiddleware(['127.0.0.1', '::1', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']);
const loggerMdl = new LoggerMiddleware(log, trustProxyMdl);
const recoveryMdl = new RecoveryMiddleware(log);
const authMdl = new AuthMiddleware(log, trustProxyMdl, configRepo);

const app = new Elysia({ name: 'main-router' })
  .use(trustProxyMdl.handle())
  .use(loggerMdl.handle())
  .use(recoveryMdl.handle())
  .use(docsRtr.register())
  .use(authMdl.handle());

log.info('Semua konstruktor berhasil dimuat');

sqlite.open();
log.info('Setup SQLite berhasil');

app.listen(3000);
log.info('HTTP server berjalan di port 3000');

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
