module.exports = {
  testEnvironment: 'node',
  rootDir: 'src',
  transform: {
    '^.+\\.ts$': 'ts-jest',
    // midtown ships ES modules only; compile it to CommonJS for Jest so tests can load the route handlers
    '^.+/node_modules/midtown/.+\\.js$': '<rootDir>/../jest/esm-to-cjs.js',
  },
  transformIgnorePatterns: ['/node_modules/(?!midtown/)'],
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/$1',
    '^middleware/(.*)$': '<rootDir>/functions/middleware/$1',
    '^datastore/(.*)$': '<rootDir>/datastore/$1',
    '^util/(.*)$': '<rootDir>/util/$1',
  },
};
