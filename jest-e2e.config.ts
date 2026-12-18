import type { Config } from 'jest';

export default {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testEnvironment: 'node',
  globalSetup: './test/jest.global-setup.ts',
  globalTeardown: './test/jest.global-teardown.ts',
  testRegex: '.e2e-spec.ts$',
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/drizzle/seed.ts'],
  coverageDirectory: './coverage',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
} satisfies Config;
