// Public entry point of @core/domain. Feature modules (collaborator, device-session,
// badge, admin-identity) export their aggregates, value objects and ports from here.
export * from './sdk/index.js';

export {
  AdministrativePermissions,
  AdministrativeRoles,
  hasPermission,
  type AdministrativePermission,
  type AdministrativeRole,
} from './authorization/administrative-permissions.js';

export {
  COLLABORATOR_REPOSITORY,
  type CollaboratorRepository,
} from './collaborator/collaborator-repository.js';
export {
  CollaboratorErrorCodes,
  CollaboratorFormats,
  CollaboratorLimits,
  CollaboratorStatuses,
  type CollaboratorStatus,
} from './collaborator/collaborator-rules.js';
export {
  Collaborator,
  type CollaboratorProfile,
  type CollaboratorState,
} from './collaborator/collaborator.js';
