import nextJest from 'next/jest.js';

// Dependências só ESM (jose, swagger-parser) precisam do require(esm) do Jest, que exige Node 24.9+.
// Sem esta checagem, um Node antigo falha suíte por suíte com um erro que não aponta a causa.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 24 || (major === 24 && minor < 9)) {
  throw new Error(
    `Os testes exigem Node 24.9 ou mais novo (atual: ${process.versions.node}). Rode \`nvm use\` na raiz do projeto.`,
  );
}

const createJestConfig = nextJest({ dir: './' });

const shared = {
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
  testMatch: ['<rootDir>/tests/unit/**/*.test.js'],
});

const integration = createJestConfig({
  ...shared,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.test.js'],
  globalSetup: '<rootDir>/tests/integration/global-setup.js',
  setupFiles: ['<rootDir>/tests/integration/setup-env.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/integration/disconnect-prisma.js'],
});

const config = async () => ({
  projects: [await unit(), await integration()],
  // Cobertura só vale com `--coverage` (`npm run test:coverage`). Mede onde está a lógica;
  // telas, componentes e rotas ficam de fora (as rotas são exercitadas via os models).
  collectCoverageFrom: ['src/models/**/*.js', 'src/lib/**/*.js'],
  // Piso, não meta: ~5 pontos abaixo do medido em 2026-11-30 (models 96/90, lib 94/93).
  // Barra model novo sem teste sem travar refatoração. Suba aos poucos.
  coverageThreshold: {
    './src/models/': { lines: 90, branches: 85 },
    './src/lib/': { lines: 90, branches: 85 },
  },
});

export default config;
