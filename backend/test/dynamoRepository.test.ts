import {
  ConditionalCheckFailedException,
  DescribeTableCommand,
  type DynamoDBClient,
} from '@aws-sdk/client-dynamodb';
import { DeleteObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import {
  DeleteCommand,
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '../src/logger.js';
import { DynamoTaskRepository } from '../src/repositories/DynamoTaskRepository.js';
import type { Task } from '../src/schemas.js';

// Small fakes: each test decides what `send` returns and checks the command it got.
const send = vi.fn<(command: unknown) => Promise<unknown>>();
const s3Send = vi.fn<(command: unknown) => Promise<unknown>>();
const logger = createLogger('silent');

function createRepo(options: { archive: boolean } = { archive: true }) {
  return new DynamoTaskRepository({
    dynamo: { send } as unknown as DynamoDBClient,
    doc: { send } as unknown as DynamoDBDocumentClient,
    tableName: 'tasks',
    archive: options.archive
      ? { s3: { send: s3Send } as unknown as S3Client, bucketName: 'archive' }
      : undefined,
    logger,
  });
}

const makeTask = (id: string, createdAt: string): Task => ({
  id,
  title: id,
  priority: 'low',
  done: false,
  createdAt,
  updatedAt: createdAt,
});
const oldTask = makeTask('old', '2026-01-01T00:00:00.000Z');
const newerTask = makeTask('new', '2026-02-01T00:00:00.000Z');

/** Returns the input of the nth command, after checking its type. */
function inputOf<T>(mock: typeof send, type: new (input: never) => { input: T }, call = 0): T {
  const command = mock.mock.calls[call]?.[0];
  expect(command).toBeInstanceOf(type);
  return (command as { input: T }).input;
}

beforeEach(() => {
  send.mockReset().mockResolvedValue({});
  s3Send.mockReset().mockResolvedValue({});
});

describe('checkReady', () => {
  it('accepts an active table', async () => {
    send.mockResolvedValue({ Table: { TableStatus: 'ACTIVE' } });
    await createRepo().checkReady();
    expect(inputOf(send, DescribeTableCommand)).toEqual({ TableName: 'tasks' });
  });

  it('rejects a table that is not usable', async () => {
    send.mockResolvedValue({ Table: { TableStatus: 'CREATING' } });
    await expect(createRepo().checkReady()).rejects.toThrow('CREATING');
  });
});

describe('reads', () => {
  it('lists every page, newest first', async () => {
    send
      .mockResolvedValueOnce({ Items: [oldTask], LastEvaluatedKey: { id: 'old' } })
      .mockResolvedValueOnce({ Items: [newerTask] });
    await expect(createRepo().list()).resolves.toEqual([newerTask, oldTask]);
    expect(inputOf(send, ScanCommand, 1).ExclusiveStartKey).toEqual({ id: 'old' });
  });

  it('filters by done', async () => {
    await createRepo().list({ done: false });
    expect(inputOf(send, ScanCommand).ExpressionAttributeValues).toEqual({ ':done': false });
  });

  it('gets one task, or undefined', async () => {
    send.mockResolvedValueOnce({ Item: oldTask });
    await expect(createRepo().get('old')).resolves.toEqual(oldTask);
    expect(inputOf(send, GetCommand).Key).toEqual({ id: 'old' });
    await expect(createRepo().get('nope')).resolves.toBeUndefined();
  });
});

describe('writes', () => {
  it('creates a task and archives it', async () => {
    const task = await createRepo().create({ title: 'A', priority: 'high' });
    expect(inputOf(send, PutCommand).Item).toEqual(task);
    expect(inputOf(s3Send, PutObjectCommand)).toMatchObject({
      Bucket: 'archive',
      Key: `tasks/${task.id}.json`,
      Body: JSON.stringify(task),
    });
  });

  it('updates only the given fields and archives the result', async () => {
    send.mockResolvedValue({ Attributes: oldTask });
    await expect(createRepo().update('old', { done: true })).resolves.toEqual(oldTask);
    const input = inputOf(send, UpdateCommand);
    expect(input.UpdateExpression).toBe('SET #done = :done, #updatedAt = :updatedAt');
    expect(input.ConditionExpression).toBe('attribute_exists(#id)');
    expect(inputOf(s3Send, PutObjectCommand).Key).toBe('tasks/old.json');
  });

  it('returns undefined when updating a missing task', async () => {
    send.mockRejectedValue(new ConditionalCheckFailedException({ message: 'x', $metadata: {} }));
    await expect(createRepo().update('nope', { done: true })).resolves.toBeUndefined();
    expect(s3Send).not.toHaveBeenCalled();
  });

  it('passes other update errors on', async () => {
    send.mockRejectedValue(new Error('throttled'));
    await expect(createRepo().update('old', { done: true })).rejects.toThrow('throttled');
  });

  it('deletes the task and its archive', async () => {
    send.mockResolvedValue({ Attributes: oldTask });
    await expect(createRepo().delete('old')).resolves.toBe(true);
    expect(inputOf(send, DeleteCommand).Key).toEqual({ id: 'old' });
    expect(inputOf(s3Send, DeleteObjectCommand)).toEqual({
      Bucket: 'archive',
      Key: 'tasks/old.json',
    });
  });

  it('reports a missing task on delete', async () => {
    await expect(createRepo().delete('nope')).resolves.toBe(false);
    expect(s3Send).not.toHaveBeenCalled();
  });

  it('still succeeds when S3 fails, or is not configured', async () => {
    s3Send.mockRejectedValue(new Error('S3 down'));
    await expect(createRepo().create({ title: 'A', priority: 'low' })).resolves.toBeDefined();
    s3Send.mockClear();
    await createRepo({ archive: false }).create({ title: 'B', priority: 'low' });
    expect(s3Send).not.toHaveBeenCalled();
  });
});
