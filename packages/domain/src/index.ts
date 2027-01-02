// Public entry point of @core/domain. Feature modules (collaborator, device-session,
// badge, admin-identity) export their aggregates, value objects and ports from here.
export * from './sdk/index.js';

export {
  ADMIN_SESSION_REPOSITORY,
  type AdminSessionRepository,
  type InactiveSessionBounds,
} from './admin-identity/admin-session-repository.js';
export {
  ADMIN_SESSION_POLICY,
  AdminSession,
  isRecentPasskeyVerification,
  type AdminSessionPolicy,
  type AdminSessionState,
} from './admin-identity/admin-session.js';
export {
  AdminIdentityErrorCodes,
  AdminUserStatuses,
  type AdminUserStatus,
} from './admin-identity/admin-user-rules.js';
export {
  ADMIN_USER_REPOSITORY,
  type AdminUserRepository,
} from './admin-identity/admin-user-repository.js';
export {
  AdminUser,
  type AdminUserProfile,
  type AdminUserState,
} from './admin-identity/admin-user.js';
export {
  INSTALLATION_REPOSITORY,
  type InstallationRepository,
} from './admin-identity/installation-repository.js';
export type { Passkey } from './admin-identity/passkey.js';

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
