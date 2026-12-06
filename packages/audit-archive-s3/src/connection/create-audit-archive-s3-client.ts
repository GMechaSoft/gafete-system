import { S3Client } from '@aws-sdk/client-s3';
import type { AuditArchiveS3Config } from './audit-archive-s3-config.js';

/**
 * Creates the S3 client of the audit archive. It opens no connection until the first
 * request; checking that the bucket has Object Lock enabled is the adapter's job (ADR-004).
 */
export function createAuditArchiveS3Client(config: AuditArchiveS3Config): S3Client {
  const {
    AUDIT_ARCHIVE_S3_ENDPOINT: endpoint,
    AUDIT_ARCHIVE_S3_REGION: region,
    AUDIT_ARCHIVE_S3_ADDRESSING_STYLE: addressingStyle,
    AUDIT_ARCHIVE_S3_ACCESS_KEY_ID: accessKeyId,
    AUDIT_ARCHIVE_S3_SECRET_ACCESS_KEY: secretAccessKey,
  } = config;

  return new S3Client({
    region,
    forcePathStyle: addressingStyle === 'path',
    ...(endpoint === undefined ? {} : { endpoint }),
    ...(accessKeyId === undefined || secretAccessKey === undefined
      ? {}
      : { credentials: { accessKeyId, secretAccessKey } }),
  });
}
