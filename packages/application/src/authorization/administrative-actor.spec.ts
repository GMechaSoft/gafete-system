import { AdministrativePermissions, AdministrativeRoles } from '@core/domain';
import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '../sdk/errors/application-errors.js';
import { assertAdministrativePermission } from './administrative-actor.js';

describe('assertAdministrativePermission', () => {
  it('lets a granted role through', () => {
    expect(() => {
      assertAdministrativePermission(
        { userId: 'hr-1', role: AdministrativeRoles.HR_MANAGER },
        AdministrativePermissions.ONBOARD_COLLABORATOR,
      );
    }).not.toThrow();
  });

  it('throws ForbiddenError (HTTP 403) for a role without the permission', () => {
    expect(() => {
      assertAdministrativePermission(
        { userId: 'hr-2', role: AdministrativeRoles.HR_VIEWER },
        AdministrativePermissions.ONBOARD_COLLABORATOR,
      );
    }).toThrow(ForbiddenError);
  });
});
