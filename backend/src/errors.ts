import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

/** An error whose message is safe to show to the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'Not found'));
};

/** Body-parser and router errors carry a 4xx `status` (bad JSON, body too large, bad URL). */
function clientErrorStatus(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null || !('status' in err)) return undefined;
  const { status } = err;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

// Express recognises error handlers by their four parameters.
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    res.status(400).json({ error: 'Validation failed', details });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const status = clientErrorStatus(err);
  if (status !== undefined) {
    res.status(status).json({ error: status === 413 ? 'Request body too large' : 'Bad request' });
    return;
  }
  // Anything else is our fault: log the details, tell the client nothing.
  req.log.error({ err }, 'Unhandled error');
  res.status(500).json({ error: 'Internal server error' });
};
