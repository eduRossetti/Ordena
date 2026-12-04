import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const createJestConfig = nextJest({ dir: './' });

const shared: Config = {
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^infra/(.*)$': '<rootDir>/infra/$1',
  },
};

// next/jest precisa envolver cada projeto para aplicar o transform (SWC).
const unit = createJestConfig({
  ...shared,
  displayName: 'unit',
  testMatch: ['<rootDir>/tests/unit/**/*.test.{js,ts}'],
});

const integration = createJestConfig({
  ...shared,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.test.{js,ts}'],
  globalSetup: '<rootDir>/tests/integration/global-setup.ts',
  setupFiles: ['<rootDir>/tests/integration/setup-env.ts'],
  setupFilesAfterEnv: ['<rootDir>/tests/integration/disconnect-prisma.ts'],
});

const config = async (): Promise<Config> => ({
  projects: [await unit(), await integration()],
  // Cobertura só vale com `--coverage` (`npm run test:coverage`). Mede onde está a lógica;
  // telas, componentes e rotas ficam de fora (as rotas são exercitadas via os models).
  collectCoverageFrom: ['src/models/**/*.{js,ts}', 'src/lib/**/*.{js,ts}'],
  // Piso, não meta: ~5 pontos abaixo do medido em 2026-11-30 (models 96/90, lib 94/93).
  // Barra model novo sem teste sem travar refatoração. Suba aos poucos.
  coverageThreshold: {
    global: {},
    './src/models/': { lines: 90, branches: 85 },
    './src/lib/': { lines: 90, branches: 85 },
  },
});

export default config;
