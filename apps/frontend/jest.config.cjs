/** Jest + ts-jest (transpilación a CommonJS) con jsdom para React Testing Library. */
module.exports = {
  rootDir: 'src',
  // jsdom que conserva los globales fetch/Request/Response de Node (los necesita RTK Query).
  testEnvironment: 'jest-fixed-jsdom',
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  testRegex: '.*\\.test\\.tsx?$',
  transform: {
    '^.+\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
          module: 'commonjs',
          moduleResolution: 'node',
          esModuleInterop: true,
          isolatedModules: true,
          types: ['jest', '@testing-library/jest-dom'],
        },
        diagnostics: { ignoreCodes: [1343] },
      },
    ],
  },
  moduleNameMapper: {
    '\\.(css)$': 'identity-obj-proxy',
    // import.meta.env es exclusivo de Vite: los tests usan un módulo simple en su lugar.
    '^(.*)/config/env$': '<rootDir>/test/env.mock.ts',
  },
  collectCoverageFrom: [
    '**/*.{ts,tsx}',
    '!main.tsx',
    '!test/**',
    '!**/*.test.{ts,tsx}',
    '!config/env.ts',
    '!vite-env.d.ts',
  ],
  coverageDirectory: '../coverage',
  coverageReporters: ['text', 'text-summary', 'lcov'],
  coverageThreshold: { global: { branches: 80, functions: 80, lines: 80, statements: 80 } },
};
