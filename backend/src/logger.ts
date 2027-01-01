import { randomUUID } from 'node:crypto';
import { pino, type Logger } from 'pino';
import { pinoHttp } from 'pino-http';

export type { Logger };

/** JSON logger writing to stdout. Silent during tests. */
export function createLogger(level: string): Logger {
  return pino({
    level: process.env.NODE_ENV === 'test' ? 'silent' : level,
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

// Probes and metric scrapes run every few seconds and would drown real traffic.
const QUIET_PATHS = new Set(['/health', '/metrics']);

// Only accept sane incoming ids, so clients cannot inject junk into our logs.
const VALID_REQUEST_ID = /^[\w.:=-]{1,128}$/;

/** Logs each request and gives it an id, reusing x-request-id when the caller sent one. */
export function createRequestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = req.headers['x-request-id'];
      const id =
        typeof incoming === 'string' && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    autoLogging: {
      ignore: (req) => QUIET_PATHS.has((req.url ?? '').split('?')[0] ?? ''),
    },
    // Log only what is useful: full headers could contain cookies or tokens.
    serializers: {
      req: (req: { id: string; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        url: req.url,
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  });
}
