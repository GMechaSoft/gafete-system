import { IsInt, Max, Min } from 'class-validator';

/** Limit of failed sign-ins (ADR-023 §2, ADR-024 §3), validated at startup (ADR-019). */
export class SignInLimitConfig {
  /** Consecutive failures of one account before it has to wait. */
  @IsInt()
  @Min(1)
  @Max(100)
  SIGN_IN_MAX_ACCOUNT_FAILURES: number = 5;

  /** The same for one address, which a whole office may share. */
  @IsInt()
  @Min(1)
  @Max(10_000)
  SIGN_IN_MAX_IP_FAILURES: number = 20;

  /** First wait; it doubles with each further failure. */
  @IsInt()
  @Min(1)
  @Max(3_600)
  SIGN_IN_FIRST_WAIT_SECONDS: number = 30;

  /** The wait never grows beyond this, so nobody is locked out for good. */
  @IsInt()
  @Min(1)
  @Max(86_400)
  SIGN_IN_MAX_WAIT_SECONDS: number = 900;
}
