export default {
  testEnvironment: 'node',
  transform: {},
  moduleNameMapper: {},
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js' // server.js runs listen()
  ],
  coverageThreshold: {
    global: {
      branches: 85,
      functions: 92,
      lines: 95,
      statements: 95
    }
  },
  verbose: true
};
