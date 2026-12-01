import { Elysia } from 'elysia';

import { Config } from '#config';
import { Logger } from '#lib/logger';
import { AuthMiddleware, LoggerMiddleware, RecoveryMiddleware } from '#middleware';
import { DocsRouter } from '#modules/docs';
import { UserRouter } from '#modules/user';
import { Sqlite } from '#platform/sqlite';

// =========================================
// Instansiasi Core Konstruktor
// =========================================
const cfg = new Config(Bun.env);
const log = new Logger(cfg);
const sqlite = new Sqlite(cfg);

const loggerMdl = new LoggerMiddleware(log);
const recoveryMdl = new RecoveryMiddleware(log);
const authMdl = new AuthMiddleware(cfg, log);

const docsRtr = new DocsRouter(cfg);
const userRtr = new UserRouter();

// =========================================
// Setup Router Elysia Utama
// =========================================
const app = new Elysia({ name: 'main-router' })
  .use(loggerMdl.handle())
  .use(recoveryMdl.handle())
  .use(authMdl.handle())
  .use(docsRtr.register())
  .use(userRtr.register());

log.info('Semua konstruktor berhasil dimuat');

// =========================================
// Inisiator I/O
// =========================================
sqlite.open();
log.info('Setup SQLite berhasil');

app.listen(cfg.APP_PORT);
log.info(`HTTP server berjalan di port ${cfg.APP_PORT}`);

// =========================================
// Graceful Shutdown
// =========================================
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
