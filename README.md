# TaskFlow

Full-stack task app with a complete DevOps pipeline on AWS.

TaskFlow is a small task tracker: a React web UI and a REST API that stores tasks in DynamoDB and
can archive them to S3. Without any AWS settings it keeps tasks in memory, so it runs locally with
no AWS account.

## Tech stack

| Part     | Technology                                                                   |
| -------- | ---------------------------------------------------------------------------- |
| Backend  | Node.js 22, TypeScript, Express 5, zod, pino, prom-client, AWS SDK v3        |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4                                  |
| Quality  | Vitest, Supertest, Testing Library, ESLint, Prettier, TypeScript strict mode |
| Layout   | npm workspaces: `backend/` and `frontend/`                                   |

## Run locally

You need a current release of Node.js 22 (or newer) and npm.

```bash
npm install
```

Then use two terminals, both in the repo root:

```bash
# Terminal 1: API on http://localhost:8080
npm run dev -w backend
```

```bash
# Terminal 2: web UI on http://localhost:5173
npm run dev -w frontend
```

The Vite dev server forwards `/api`, `/health` and `/ready` to the API. To change settings, copy
`backend/.env.example` to `backend/.env`.

## Scripts

Run these in the repo root. Each one covers both workspaces.

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm run lint`      | ESLint and a Prettier format check           |
| `npm run format`    | Formats all files with Prettier              |
| `npm run typecheck` | TypeScript type check                        |
| `npm test`          | All tests                                    |
| `npm run build`     | Builds to `backend/dist` and `frontend/dist` |

For backend test coverage, run `npm run test:coverage -w backend`. To run the built API, use
`npm start -w backend`. It reads real environment variables only, not `.env`.

`frontend/dist` is a static site. The backend does not serve it, so in production something in front
must serve those files and send `/api` to the backend.

## API endpoints

| Method | Path             | Description                                                       |
| ------ | ---------------- | ----------------------------------------------------------------- |
| GET    | `/health`        | Liveness: `200 {"status":"ok"}`, no database call                 |
| GET    | `/ready`         | Readiness: checks the storage, `200` or `503`                     |
| GET    | `/metrics`       | Prometheus metrics                                                |
| GET    | `/api/info`      | App name, version, environment, storage and hostname              |
| GET    | `/api/tasks`     | Lists tasks, newest first. Optional `?done=true` or `?done=false` |
| POST   | `/api/tasks`     | Creates a task: `title`, optional `description` and `priority`    |
| GET    | `/api/tasks/:id` | Returns one task                                                  |
| PATCH  | `/api/tasks/:id` | Changes any of `title`, `description`, `priority`, `done`         |
| DELETE | `/api/tasks/:id` | Deletes a task: `204`                                             |

Errors are JSON: `{ "error": "...", "details": [...] }`. Status codes are `400` for invalid input,
`404` for not found, `413` for a body over 10 kB and `500` for unexpected errors. Every response has
an `x-request-id` header that matches the request's log lines.

## Environment variables

All are optional and are read by the backend at startup. Invalid values stop it with a clear message.

| Variable      | Default      | Description                                                          |
| ------------- | ------------ | -------------------------------------------------------------------- |
| `PORT`        | `8080`       | Port the API listens on                                              |
| `AWS_REGION`  | `ap-south-1` | AWS region for DynamoDB and S3                                       |
| `TABLE_NAME`  | (empty)      | DynamoDB table, partition key `id` (string). Empty: tasks in memory  |
| `BUCKET_NAME` | (empty)      | S3 bucket for task archives at `tasks/<id>.json`. Needs `TABLE_NAME` |
| `APP_VERSION` | `dev`        | Version shown by `/api/info` and the page footer                     |
| `APP_ENV`     | `local`      | Environment name shown by `/api/info` and the page footer            |
| `LOG_LEVEL`   | `info`       | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`       |

### AWS permissions

There are no AWS keys in this project. The AWS SDK uses its default credential chain, which is an IAM
role on AWS. That role needs:

- On the table: `dynamodb:DescribeTable`, `Scan`, `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`
- On `tasks/*` in the bucket, if used: `s3:PutObject`, `s3:DeleteObject`

## License

MIT, see [LICENSE](LICENSE).
