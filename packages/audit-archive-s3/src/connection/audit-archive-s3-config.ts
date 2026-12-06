import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  ValidateIf,
} from 'class-validator';

export const S3_ADDRESSING_STYLES = ['virtual', 'path'] as const;
export type S3AddressingStyle = (typeof S3_ADDRESSING_STYLES)[number];

/** S3 bucket naming rules: 3–63 lowercase letters, digits, dots and hyphens. */
const BUCKET_NAME = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;

/**
 * Settings of the immutable audit archive (ADR-004), validated at startup with the
 * process's own (ADR-019).
 */
export class AuditArchiveS3Config {
  /** Endpoint of an S3-compatible server; absent for AWS, where the SDK derives it. */
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_tld: false, require_protocol: true })
  AUDIT_ARCHIVE_S3_ENDPOINT?: string;

  @IsString()
  @IsNotEmpty()
  AUDIT_ARCHIVE_S3_REGION!: string;

  /** Bucket created with Object Lock enabled (ADR-004). */
  @Matches(BUCKET_NAME)
  AUDIT_ARCHIVE_S3_BUCKET!: string;

  /** `virtual` (bucket in the host name) for AWS; `path` for most S3-compatible servers. */
  @IsIn(S3_ADDRESSING_STYLES)
  AUDIT_ARCHIVE_S3_ADDRESSING_STYLE: S3AddressingStyle = 'virtual';

  /** Static credentials, both or neither; neither uses the SDK's default chain (IAM role…). */
  @ValidateIf(
    (config: AuditArchiveS3Config) => config.AUDIT_ARCHIVE_S3_SECRET_ACCESS_KEY !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  AUDIT_ARCHIVE_S3_ACCESS_KEY_ID?: string;

  @ValidateIf((config: AuditArchiveS3Config) => config.AUDIT_ARCHIVE_S3_ACCESS_KEY_ID !== undefined)
  @IsString()
  @IsNotEmpty()
  AUDIT_ARCHIVE_S3_SECRET_ACCESS_KEY?: string;
}
