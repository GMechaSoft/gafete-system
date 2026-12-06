// Architecture rules checked by `pnpm lint:arch` (ADR-009 §8). pnpm and project
// references already stop a package from importing what it does not declare; these
// rules catch what declarations cannot express.

/**
 * Workspace packages each layer package may import (ADR-009 §4), by folder under
 * `packages/`. The single source of truth for layer boundaries: rules are generated.
 */
const ALLOWED_PACKAGE_DEPENDENCIES = {
  domain: [],
  application: ['domain'],
  'http-common': ['application'],
  'persistence-common': [],
  'persistence-typeorm-base': ['domain', 'application', 'persistence-common'],
  'persistence-typeorm-postgres': ['persistence-typeorm-base'],
  'token-store-redis': ['domain', 'application', 'persistence-common'],
  'messaging-rabbitmq': ['application'],
  'audit-archive-s3': ['application'],
  security: ['domain', 'application'],
  contracts: [],
};

/** Feature folders shared by the layer packages and the HTTP layer of each API. */
const FEATURES = '(collaborator|device-session|badge|admin-identity|audit)';
const FRONTENDS = '(mobile|admin-web|verify-web)';
const TEST_FILES = '\\.spec\\.ts$';

const packageBoundaryRules = Object.entries(ALLOWED_PACKAGE_DEPENDENCIES).map(([pkg, allowed]) => ({
  name: `layer-boundary:${pkg}`,
  comment: `packages/${pkg} may import only: ${allowed.join(', ') || 'no workspace package'} (ADR-009 §4).`,
  severity: 'error',
  from: { path: `^packages/${pkg}/` },
  to: { path: '^packages/', pathNot: `^packages/(${[pkg, ...allowed].join('|')})/` },
}));

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    ...packageBoundaryRules,
    {
      name: 'domain-is-dependency-free',
      comment: '@core/domain imports no framework, library or Node built-in (ADR-009).',
      severity: 'error',
      from: { path: '^packages/domain/src/', pathNot: TEST_FILES },
      to: {
        dependencyTypes: [
          'npm',
          'npm-dev',
          'npm-optional',
          'npm-peer',
          'npm-no-pkg',
          'npm-unknown',
          'core',
        ],
      },
    },
    {
      name: 'sdk-knows-no-business',
      comment:
        'sdk/ is business-agnostic and reusable: it never imports feature code (ADR-009 §8).',
      severity: 'error',
      from: { path: '^packages/([^/]+)/src/sdk/' },
      to: { path: '^packages/$1/src/', pathNot: '^packages/$1/src/sdk/' },
    },
    {
      name: 'no-cross-feature-imports',
      comment:
        'Features talk through events or application ports, never through internals (ADR-009 §8).',
      severity: 'error',
      from: { path: `^(packages/[^/]+/src|apps/[^/]+/src/http)/${FEATURES}/` },
      to: { path: `^$1/${FEATURES}/`, pathNot: '^$1/$2/' },
    },
    {
      name: 'http-sees-application-only',
      comment:
        'apps/*/src/http imports @core/application and @adapters/http-common only (ADR-009 §5).',
      severity: 'error',
      from: { path: '^apps/[^/]+/src/http/' },
      to: { path: '^packages/', pathNot: '^packages/(application|http-common)/' },
    },
    {
      name: 'apis-are-independent',
      comment: 'The public and admin APIs never import each other (ADR-009 §2).',
      severity: 'error',
      from: { path: '^apps/(public-api|admin-api)/' },
      to: { path: '^apps/(public-api|admin-api)/', pathNot: '^apps/$1/' },
    },
    {
      name: 'frontends-see-contracts-only',
      comment: 'Mobile and web apps import only @gafete/contracts from the workspace (ADR-009 §8).',
      severity: 'error',
      from: { path: `^apps/${FRONTENDS}/` },
      to: { path: '^(packages|apps)/', pathNot: ['^packages/contracts/', `^apps/$1/`] },
    },
    {
      name: 'not-to-unresolvable',
      comment:
        'Every import must resolve; with pnpm an undeclared package never does (ADR-009 §8.1).',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-circular',
      comment: 'Circular dependencies make layers and features inseparable.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    // Workspace packages resolve to their built dist/ (package.json exports): record
    // the dependency, but do not cruise build output or third-party code.
    doNotFollow: { path: ['node_modules', '/dist/'] },
    exclude: { path: ['/coverage/', '\\.d\\.ts$'] },
    tsPreCompilationDeps: true,
    combinedDependencies: false,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      // Without the `types` condition: resolving a workspace package to its .d.ts would
      // drop the edge, because declaration files are excluded below.
      conditionNames: ['import', 'require', 'node', 'default'],
      mainFields: ['module', 'main'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
