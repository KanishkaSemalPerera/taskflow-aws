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
import type { Logger } from '../logger.js';
import type { CreateTaskInput, Task, UpdateTaskInput } from '../schemas.js';
import { newTask } from './newTask.js';
import type { TaskRepository } from './TaskRepository.js';

export interface DynamoTaskRepositoryOptions {
  dynamo: DynamoDBClient;
  /** Same connection as `dynamo`, but speaks plain JS objects instead of DynamoDB types. */
  doc: DynamoDBDocumentClient;
  tableName: string;
  /** When set, tasks are also archived as JSON at tasks/<id>.json. */
  archive?: { s3: S3Client; bucketName: string };
  logger: Logger;
}

export class DynamoTaskRepository implements TaskRepository {
  readonly storage = 'dynamodb';

  constructor(private readonly options: DynamoTaskRepositoryOptions) {}

  async checkReady(): Promise<void> {
    const { dynamo, tableName } = this.options;
    const { Table } = await dynamo.send(new DescribeTableCommand({ TableName: tableName }));
    // A table stays fully usable while UPDATING (for example, a capacity change).
    if (Table?.TableStatus !== 'ACTIVE' && Table?.TableStatus !== 'UPDATING') {
      throw new Error(`Table ${tableName} is ${Table?.TableStatus ?? 'unknown'}`);
    }
  }

  async list(filter: { done?: boolean } = {}): Promise<Task[]> {
    const { doc, tableName } = this.options;
    const filterParams =
      filter.done === undefined
        ? {}
        : {
            FilterExpression: '#done = :done',
            ExpressionAttributeNames: { '#done': 'done' },
            ExpressionAttributeValues: { ':done': filter.done },
          };

    // A Scan reads the whole table, 1 MB per page. Fine for a small task list;
    // a large one would need an index and paging in the API.
    const tasks: Task[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await doc.send(
        new ScanCommand({ TableName: tableName, ExclusiveStartKey: startKey, ...filterParams }),
      );
      // Safe cast: only this class writes to the table.
      tasks.push(...((page.Items ?? []) as Task[]));
      startKey = page.LastEvaluatedKey;
    } while (startKey);

    return tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string): Promise<Task | undefined> {
    const { doc, tableName } = this.options;
    const { Item } = await doc.send(new GetCommand({ TableName: tableName, Key: { id } }));
    return Item as Task | undefined;
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const { doc, tableName } = this.options;
    const task = newTask(input);
    await doc.send(new PutCommand({ TableName: tableName, Item: task }));
    await this.archiveTask(task);
    return task;
  }

  async update(id: string, patch: UpdateTaskInput): Promise<Task | undefined> {
    const { doc, tableName } = this.options;
    const changes = Object.entries({ ...patch, updatedAt: new Date().toISOString() }).filter(
      ([, value]) => value !== undefined,
    );

    try {
      const { Attributes } = await doc.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { id },
          // Builds "SET #title = :title, #updatedAt = :updatedAt".
          UpdateExpression: `SET ${changes.map(([key]) => `#${key} = :${key}`).join(', ')}`,
          ExpressionAttributeNames: {
            '#id': 'id',
            ...Object.fromEntries(changes.map(([key]) => [`#${key}`, key])),
          },
          ExpressionAttributeValues: Object.fromEntries(
            changes.map(([key, value]) => [`:${key}`, value]),
          ),
          // Without this, updating a deleted task would create a broken new one.
          ConditionExpression: 'attribute_exists(#id)',
          ReturnValues: 'ALL_NEW',
        }),
      );
      const task = Attributes as Task;
      await this.archiveTask(task);
      return task;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return undefined;
      throw err;
    }
  }

  async delete(id: string): Promise<boolean> {
    const { doc, tableName } = this.options;
    const { Attributes } = await doc.send(
      new DeleteCommand({ TableName: tableName, Key: { id }, ReturnValues: 'ALL_OLD' }),
    );
    if (!Attributes) return false;
    await this.withArchive('delete', id, (s3, location) =>
      s3.send(new DeleteObjectCommand(location)),
    );
    return true;
  }

  private archiveTask(task: Task): Promise<void> {
    return this.withArchive('write', task.id, (s3, location) =>
      s3.send(
        new PutObjectCommand({
          ...location,
          Body: JSON.stringify(task),
          ContentType: 'application/json',
        }),
      ),
    );
  }

  /**
   * DynamoDB is the source of truth and S3 is only a copy, so an S3 failure is
   * logged and does not fail the request.
   */
  private async withArchive(
    action: string,
    id: string,
    run: (s3: S3Client, location: { Bucket: string; Key: string }) => Promise<unknown>,
  ): Promise<void> {
    const { archive, logger } = this.options;
    if (!archive) return;
    try {
      await run(archive.s3, { Bucket: archive.bucketName, Key: `tasks/${id}.json` });
    } catch (err) {
      logger.error({ err, taskId: id }, `S3 archive ${action} failed`);
    }
  }
}
