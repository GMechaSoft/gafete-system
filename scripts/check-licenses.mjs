#!/usr/bin/env node
// Fails when a third-party dependency carries a license outside the allow-list
// (ADR-017 §4; licensing policy in CLAUDE.md). Source code may be delivered to clients,
// so copyleft and source-available licenses need an explicit, reviewed exception.
//
// Usage: pnpm check:licenses
import { execFileSync } from 'node:child_process';

/** Permissive licenses accepted anywhere, including production dependencies. */
const PERMISSIVE_LICENSES = new Set([
  '0BSD',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'CC0-1.0',
  'ISC',
  'MIT',
  'MIT-0',
  // Python Software Foundation licenses (argparse 2 and 3): permissive, no copyleft.
  'PSF-2.0',
  'Python-2.0',
  'Unlicense',
]);

/**
 * Reviewed exceptions. Each entry names the package (a pattern, for per-platform binaries),
 * the license, where it is accepted and why:
 * - `development`: development dependencies only.
 * - `build-tooling`: production dependencies too, for packages that only compile an app and
 *   never reach what is delivered. `expo` declares its CLI, Metro and Babel as regular
 *   dependencies, so the mobile app's build tooling counts as production (ADR-020 §2).
 *   Checked against the bundle written by `expo export`: none of these packages is in it.
 */
const EXCEPTIONS = [
  {
    packagePattern: /^lightningcss(-[a-z0-9-]+)?$/,
    license: 'MPL-2.0',
    scope: 'build-tooling',
    reason:
      'CSS transformer run at build time by Vite and by @expo/metro-config (expo → @expo/cli); never bundled.',
  },
  {
    packagePattern: /^caniuse-lite$/,
    license: 'CC-BY-4.0',
    scope: 'build-tooling',
    reason:
      'Browser-support data read by browserslist at build time (Angular CLI, babel-preset-expo); never bundled.',
  },
];

function listLicenses(scopeFlags) {
  const output = execFileSync(
    'pnpm',
    ['licenses', 'list', '--json', '--recursive', ...scopeFlags],
    {
      encoding: 'utf8',
      shell: process.platform === 'win32',
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const packagesByLicense = output.trim() === '' ? {} : JSON.parse(output);
  return Object.entries(packagesByLicense).flatMap(([license, packages]) =>
    packages.map((dependency) => ({
      name: dependency.name,
      versions: dependency.versions,
      license,
    })),
  );
}

/** Accepts SPDX expressions: `A OR B` needs one allowed side, `A AND B` needs both. */
function isPermissive(licenseExpression) {
  const expression = licenseExpression.replace(/[()]/g, ' ').trim();
  return expression
    .split(/\s+OR\s+/)
    .some((alternative) =>
      alternative.split(/\s+AND\s+/).every((license) => PERMISSIVE_LICENSES.has(license.trim())),
    );
}

/** Production dependencies accept `build-tooling` exceptions only; development, any. */
function findException(dependency, { production }) {
  return EXCEPTIONS.find(
    (exception) =>
      exception.packagePattern.test(dependency.name) &&
      exception.license === dependency.license &&
      (!production || exception.scope === 'build-tooling'),
  );
}

function describe(dependency) {
  return `${dependency.name}@${dependency.versions.join(', ')} (${dependency.license})`;
}

const productionViolations = listLicenses(['--prod']).filter(
  (dependency) =>
    !isPermissive(dependency.license) &&
    findException(dependency, { production: true }) === undefined,
);
const allDependencies = listLicenses([]);
const developmentViolations = allDependencies.filter(
  (dependency) =>
    !isPermissive(dependency.license) &&
    findException(dependency, { production: false }) === undefined,
);

for (const dependency of allDependencies) {
  const exception = isPermissive(dependency.license)
    ? undefined
    : findException(dependency, { production: false });
  if (exception !== undefined) {
    console.log(
      `accepted ${exception.scope} exception: ${describe(dependency)}: ${exception.reason}`,
    );
  }
}

const violations = [
  ...productionViolations.map((dependency) => `production dependency ${describe(dependency)}`),
  ...developmentViolations.map((dependency) => `dependency ${describe(dependency)}`),
];

if (violations.length > 0) {
  console.error('License check failed. Not allowed without an explicit, reviewed exception:');
  for (const violation of violations) console.error(`  - ${violation}`);
  process.exit(1);
}

console.log('License check passed.');
