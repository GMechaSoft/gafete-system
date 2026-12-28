import { Query } from '@nestjs/cqrs';

export interface SetupStatusDto {
  /** Whether the first-Administrator wizard can be used. */
  readonly available: boolean;
}

/** Tells the admin web whether to show the setup wizard (CA-34). */
export class GetSetupStatusQuery extends Query<SetupStatusDto> {}
