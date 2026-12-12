import { Elysia } from 'elysia';

import { Logger } from '#lib/logger';
import { Sqlite } from '#platform/sqlite';

const log = new Logger();
const sqlite = new Sqlite();
const app = new Elysia({ name: 'main-router' });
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
