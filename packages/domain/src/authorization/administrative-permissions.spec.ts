import { describe, expect, it } from 'vitest';
import {
  AdministrativePermissions,
  AdministrativeRoles,
  hasPermission,
  type AdministrativeRole,
} from './administrative-permissions.js';

describe('hasPermission', () => {
  it.each([
    [AdministrativeRoles.ADMINISTRATOR, true],
    [AdministrativeRoles.HR_MANAGER, true],
    [AdministrativeRoles.HR_VIEWER, false],
  ])('lets %s onboard collaborators: %s (CA-19, CA-20, CA-41)', (role, isGranted) => {
    expect(hasPermission(role, AdministrativePermissions.ONBOARD_COLLABORATOR)).toBe(isGranted);
  });

  it.each(['COLLABORATOR', 'toString', '__proto__'])(
    'grants nothing to a role outside the table: %s',
    (role) => {
      expect(
        hasPermission(role as AdministrativeRole, AdministrativePermissions.ONBOARD_COLLABORATOR),
      ).toBe(false);
    },
  );
});
