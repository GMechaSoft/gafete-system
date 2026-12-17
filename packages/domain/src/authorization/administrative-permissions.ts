/**
 * Roles of the admin web app (RF-11). A collaborator has no administrative role and never
 * signs in there (CA-20).
 */
export const AdministrativeRoles = {
  HR_VIEWER: 'HR_VIEWER',
  HR_MANAGER: 'HR_MANAGER',
  ADMINISTRATOR: 'ADMINISTRATOR',
} as const;

export type AdministrativeRole = (typeof AdministrativeRoles)[keyof typeof AdministrativeRoles];

/** Admin API actions that need a role (ADR-021 §4). The list grows with each use case. */
export const AdministrativePermissions = {
  ONBOARD_COLLABORATOR: 'ONBOARD_COLLABORATOR',
} as const;

export type AdministrativePermission =
  (typeof AdministrativePermissions)[keyof typeof AdministrativePermissions];

/** The permission table of RF-11: what each role may do. */
const PERMISSIONS_BY_ROLE: Readonly<
  Record<AdministrativeRole, ReadonlySet<AdministrativePermission>>
> = {
  HR_VIEWER: new Set(),
  HR_MANAGER: new Set([AdministrativePermissions.ONBOARD_COLLABORATOR]),
  ADMINISTRATOR: new Set([AdministrativePermissions.ONBOARD_COLLABORATOR]),
};

/** Whether the role grants the permission. A role outside the table grants nothing. */
export function hasPermission(
  role: AdministrativeRole,
  permission: AdministrativePermission,
): boolean {
  return Object.hasOwn(PERMISSIONS_BY_ROLE, role) && PERMISSIONS_BY_ROLE[role].has(permission);
}
