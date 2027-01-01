import { createServer } from 'node:http';
import { createApp } from './app.js';
import { type Config, loadConfig } from './config.js';
import { createLogger } from './logger.js';
import { createRepository } from './repositories/index.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function loadConfigOrExit(): Config {
  try {
    return loadConfig();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

const config = loadConfigOrExit();
const logger = createLogger(config.logLevel);
const repo = createRepository(config, logger);
const server = createServer(createApp(repo, config, logger));

// Keep idle connections open longer than a typical load balancer does (60 s), so
// it never reuses a connection that we have just closed (a cause of random 502s).
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

server.on('error', (err) => {
  logger.fatal({ err }, 'Server error');
  process.exit(1);
});

server.listen(config.port, () => {
  logger.info(
    { port: config.port, storage: repo.storage, version: config.appVersion },
    'Server started',
  );
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down');

  setTimeout(() => {
    logger.error('Shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  // Stops accepting connections; the callback runs once in-flight requests finish.
  server.close(() => {
    logger.info('Shutdown complete');
    process.exit(0);
  });
  // Connections that become idle after close() would otherwise stay open.
  setInterval(() => server.closeIdleConnections(), 200).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
