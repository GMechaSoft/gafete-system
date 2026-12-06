/**
 * Invalid or missing configuration found at startup (RNF-SEG-03). Port of finance-app's
 * `ConfigurationException`. It names the variables and failed rules, never their values,
 * which may be secrets.
 */
export class ConfigurationError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Invalid configuration:\n- ${problems.join('\n- ')}`);
    this.name = 'ConfigurationError';
    this.problems = Object.freeze([...problems]);
  }
}
