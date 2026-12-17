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
  'runtime-common': [],
  'http-common': ['application', 'runtime-common'],
  'persistence-common': [],
  'persistence-typeorm-base': ['domain', 'application', 'persistence-common'],
  // Adapters with connection settings validate them with runtime-common (ADR-019).
  'persistence-typeorm-postgres': ['persistence-typeorm-base', 'runtime-common'],
  'token-store-redis': ['domain', 'application', 'persistence-common', 'runtime-common'],
  'messaging-rabbitmq': ['application', 'runtime-common'],
  'audit-archive-s3': ['application', 'runtime-common'],
  security: ['domain', 'application'],
  contracts: [],
};

/**
 * Extra packages a layer package's tests (`*.spec.ts`) may import. An engine package runs the
 * base repositories against its database and builds the aggregates they store (ADR-022 §3).
 */
const ALLOWED_TEST_DEPENDENCIES = {
  'persistence-typeorm-postgres': ['domain'],
};

/** Feature folders shared by the layer packages, the APIs' HTTP layer and the consumers. */
const FEATURES = '(collaborator|device-session|badge|admin-identity|audit)';
/** Delivery layers of the apps: API controllers and broker consumers (ADR-009 §3). */
const DELIVERY = 'apps/[^/]+/src/(?:http|consumers)';
const FRONTENDS = '(mobile|admin-web|verify-web)';
const TEST_FILES = '\\.spec\\.ts$';

function boundaryRule(name, pkg, from, allowed) {
  return {
    name,
    comment: `packages/${pkg} may import only: ${allowed.join(', ') || 'no workspace package'} (ADR-009 §4).`,
    severity: 'error',
    from,
    to: { path: '^packages/', pathNot: `^packages/(${[pkg, ...allowed].join('|')})/` },
  };
}

const packageBoundaryRules = Object.entries(ALLOWED_PACKAGE_DEPENDENCIES).flatMap(
  ([pkg, allowed]) => {
    const allowedInTests = ALLOWED_TEST_DEPENDENCIES[pkg] ?? [];
    if (allowedInTests.length === 0) {
      return [boundaryRule(`layer-boundary:${pkg}`, pkg, { path: `^packages/${pkg}/` }, allowed)];
    }
    return [
      boundaryRule(
        `layer-boundary:${pkg}`,
        pkg,
        { path: `^packages/${pkg}/`, pathNot: TEST_FILES },
        allowed,
      ),
      boundaryRule(
        `layer-boundary:${pkg}:tests`,
        pkg,
        { path: [`^packages/${pkg}/.*${TEST_FILES}`] },
        [...allowed, ...allowedInTests],
      ),
    ];
  },
);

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
      from: { path: `^(packages/[^/]+/src|${DELIVERY})/${FEATURES}/` },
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
      name: 'consumers-see-application-only',
      comment:
        'apps/*/src/consumers imports @core/application only, like the HTTP layer (ADR-009).',
      severity: 'error',
      from: { path: '^apps/[^/]+/src/consumers/' },
      to: { path: '^packages/', pathNot: '^packages/application/' },
    },
    {
      name: 'apps-are-independent',
      comment:
        'No app imports another: the APIs and the worker are separate processes (ADR-009 §2).',
      severity: 'error',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/', pathNot: '^apps/$1/' },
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
