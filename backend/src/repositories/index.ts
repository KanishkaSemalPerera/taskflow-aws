import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Config } from '../config.js';
import type { Logger } from '../logger.js';
import { DynamoTaskRepository } from './DynamoTaskRepository.js';
import { InMemoryTaskRepository } from './InMemoryTaskRepository.js';
import type { TaskRepository } from './TaskRepository.js';

/** Uses DynamoDB when TABLE_NAME is set, otherwise memory. */
export function createRepository(config: Config, logger: Logger): TaskRepository {
  if (!config.tableName) {
    if (config.bucketName) logger.warn('BUCKET_NAME is ignored because TABLE_NAME is not set');
    return new InMemoryTaskRepository();
  }

  // No credentials here: the SDK finds them itself (an IAM role on AWS).
  const clientConfig = {
    region: config.awsRegion,
    // Fail instead of hanging if AWS is unreachable (values in ms).
    requestHandler: { connectionTimeout: 2000, requestTimeout: 5000 },
  };
  const dynamo = new DynamoDBClient(clientConfig);
  return new DynamoTaskRepository({
    dynamo,
    doc: DynamoDBDocumentClient.from(dynamo, { marshallOptions: { removeUndefinedValues: true } }),
    tableName: config.tableName,
    archive: config.bucketName
      ? { s3: new S3Client(clientConfig), bucketName: config.bucketName }
      : undefined,
    logger,
  });
}
