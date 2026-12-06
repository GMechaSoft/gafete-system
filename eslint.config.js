// ESLint flat config for the whole workspace (ADR-017). Layer boundaries between
// packages are enforced by pnpm and dependency-cruiser (`pnpm lint:arch`), not here.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: ['**/dist/**', '**/coverage/**', '**/.turbo/**', '**/node_modules/**', 'docs/**'],
  },

  js.configs.recommended,

  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      // NestJS and Node declare option bags as classes (NestApplicationContextOptions,
      // IncomingMessage…) and expect structural typing; this rule only adds noise there.
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],

      // Naming (docs/architecture/coding-conventions): descriptive identifiers, including
      // callback parameters and generic type parameters.
      'id-length': ['error', { min: 3, properties: 'never', exceptions: ['id', '_'] }],
      'id-denylist': [
        'error',
        'tmp',
        'temp',
        'val',
        'obj',
        'arr',
        'str',
        'num',
        'res',
        'ret',
        'cb',
        'fn',
        'idx',
        'data',
        'item',
        'info',
        'foo',
        'bar',
        'baz',
      ],
      'id-match': [
        'error',
        '^(?!.*(?:^|[a-z])\\d+$)[A-Za-z_$][A-Za-z0-9_$]*$',
        { properties: false, onlyDeclarations: true },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'typeParameter',
          format: ['PascalCase'],
          custom: { regex: '^T[A-Z][A-Za-z0-9]*$', match: true },
        },
      ],
    },
  },

  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { globals: globals.node },
  },

  {
    // ADR-008: the application layer throws framework-free errors; from @nestjs/common
    // it may use dependency injection only, never HTTP exceptions.
    files: ['packages/application/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@nestjs/common',
              allowImportNames: ['Inject', 'Injectable'],
              message:
                'The application layer may import only Inject/Injectable from @nestjs/common (ADR-008).',
            },
          ],
        },
      ],
    },
  },

  {
    files: ['**/*.spec.ts'],
    rules: {
      // Tests assert on values they just built; non-null assertions keep them readable.
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      // Vitest asymmetric matchers (expect.any, expect.arrayContaining) are typed `any`.
      '@typescript-eslint/no-unsafe-assignment': 'off',
    },
  },
);
