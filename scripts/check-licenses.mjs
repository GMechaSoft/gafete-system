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
 * Reviewed exceptions, valid for development dependencies only. Each entry names the
 * package (a pattern, for per-platform binaries), the license and why it is acceptable.
 */
const DEVELOPMENT_EXCEPTIONS = [
  {
    packagePattern: /^lightningcss(-[a-z0-9-]+)?$/,
    license: 'MPL-2.0',
    reason: 'CSS transformer used by Vite at build time; its code is not shipped.',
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

function findException(dependency) {
  return DEVELOPMENT_EXCEPTIONS.find(
    (exception) =>
      exception.packagePattern.test(dependency.name) && exception.license === dependency.license,
  );
}

function describe(dependency) {
  return `${dependency.name}@${dependency.versions.join(', ')} (${dependency.license})`;
}

const productionViolations = listLicenses(['--prod']).filter(
  (dependency) => !isPermissive(dependency.license),
);
const developmentViolations = listLicenses([]).filter(
  (dependency) => !isPermissive(dependency.license) && findException(dependency) === undefined,
);

const acceptedExceptions = listLicenses([]).filter(
  (dependency) => !isPermissive(dependency.license) && findException(dependency) !== undefined,
);
for (const dependency of acceptedExceptions) {
  console.log(`accepted exception: ${describe(dependency)}: ${findException(dependency).reason}`);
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
