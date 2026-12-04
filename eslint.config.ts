import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

const databaseRestrictedPattern = {
  group: ['**/infra/database', 'infra/database', '**/infra/prisma/generated/**', '@prisma/client'],
  message: 'Só src/models/ pode acessar o banco. Use um model.',
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'infra/prisma/generated/**',
    'next-env.d.ts',
  ]),
  {
    // Regra de camadas: só os models falam com o banco.
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/models/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [databaseRestrictedPattern],
        },
      ],
    },
  },
  {
    // Regra de camadas: views não importam models (nem tipos).
    files: [
      'src/app/**/*.{js,jsx,ts,tsx}',
      'src/components/**/*.{js,jsx,ts,tsx}',
      'src/hooks/**/*.{js,jsx,ts,tsx}',
      'src/lib/**/*.{js,jsx,ts,tsx}',
    ],
    ignores: ['src/app/api/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            databaseRestrictedPattern,
            {
              group: ['@/models/*', '@/models/**'],
              message: 'Telas usam os tipos de `@/types/api`, não os models.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.{js,jsx,ts,tsx,mjs}'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'infra/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['tests/**/*.{js,ts}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
]);

export default eslintConfig;
