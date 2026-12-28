/** What the setup wizard asks for (CA-34). Both steps send it whole. */
export interface FirstAdministratorInput {
  readonly serverCode: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}
