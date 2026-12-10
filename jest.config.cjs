module.exports = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.js'],
  testMatch: ['**/*.test.{js,jsx}'],
  moduleNameMapper: { '\\.(css|svg)$': '<rootDir>/src/test/styleMock.cjs' },
  collectCoverageFrom: ['src/**/*.{js,jsx}', 'server/app.js', '!src/main.jsx', '!src/test/**', '!src/**/*.test.{js,jsx}'],
  coverageReporters: ['text-summary', 'lcov'],
  coverageThreshold: { global: { statements: 75, branches: 65, functions: 70, lines: 78 } },
};
