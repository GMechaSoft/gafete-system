import type { CommonPasswordChecker } from '@core/application';
import { COMMON_PASSWORDS } from './common-passwords.js';

/** Looks the password up in the embedded list, so it never leaves the process (ADR-023 §1). */
export class EmbeddedCommonPasswordChecker implements CommonPasswordChecker {
  isCommon(password: string): boolean {
    return COMMON_PASSWORDS.has(password.normalize('NFKC').toLowerCase());
  }
}
