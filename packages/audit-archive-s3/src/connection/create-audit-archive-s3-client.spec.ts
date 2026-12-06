import 'reflect-metadata';
import { ConfigurationError, loadConfig } from '@adapters/runtime-common';
import { describe, expect, it } from 'vitest';
import { AuditArchiveS3Config } from './audit-archive-s3-config.js';
import { createAuditArchiveS3Client } from './create-audit-archive-s3-client.js';

const REQUIRED = { AUDIT_ARCHIVE_S3_REGION: 'us-east-1', AUDIT_ARCHIVE_S3_BUCKET: 'gafete-audit' };

describe('AuditArchiveS3Config', () => {
  it('defaults to AWS: virtual-hosted addressing and the default credential chain', () => {
    const config = loadConfig(AuditArchiveS3Config, REQUIRED);

    expect(config.AUDIT_ARCHIVE_S3_ADDRESSING_STYLE).toBe('virtual');
    expect(config.AUDIT_ARCHIVE_S3_ENDPOINT).toBeUndefined();
    expect(config.AUDIT_ARCHIVE_S3_ACCESS_KEY_ID).toBeUndefined();
  });

  it.each([
    { ...REQUIRED, AUDIT_ARCHIVE_S3_BUCKET: 'Audit_Bucket' },
    { ...REQUIRED, AUDIT_ARCHIVE_S3_ENDPOINT: 'ftp://s3.local' },
    { ...REQUIRED, AUDIT_ARCHIVE_S3_ADDRESSING_STYLE: 'dns' },
    { ...REQUIRED, AUDIT_ARCHIVE_S3_ACCESS_KEY_ID: 'only-the-key-id' },
    { ...REQUIRED, AUDIT_ARCHIVE_S3_SECRET_ACCESS_KEY: 'only-the-secret' },
    { AUDIT_ARCHIVE_S3_BUCKET: 'gafete-audit' },
  ])('rejects %j', (environment) => {
    expect(() => loadConfig(AuditArchiveS3Config, environment)).toThrow(ConfigurationError);
  });
});

describe('createAuditArchiveS3Client', () => {
  it('targets an S3-compatible server with path-style addressing and static keys', async () => {
    const config = loadConfig(AuditArchiveS3Config, {
      ...REQUIRED,
      AUDIT_ARCHIVE_S3_ENDPOINT: 'http://localhost:9000',
      AUDIT_ARCHIVE_S3_ADDRESSING_STYLE: 'path',
      AUDIT_ARCHIVE_S3_ACCESS_KEY_ID: 'gafete',
      AUDIT_ARCHIVE_S3_SECRET_ACCESS_KEY: 'change-me',
    });
    const client = createAuditArchiveS3Client(config);

    expect(await client.config.region()).toBe('us-east-1');
    expect(client.config.forcePathStyle).toBe(true);
    expect(await client.config.credentials()).toMatchObject({ accessKeyId: 'gafete' });
    client.destroy();
  });
});
