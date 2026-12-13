module.exports = {
  testEnvironment: 'jsdom',
  testMatch: ['<rootDir>/tests/ui/**/*.test.jsx'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.cjs'],
  clearMocks: true,
  moduleNameMapper: { '\\.css$': '<rootDir>/tests/styleMock.cjs' },
  transform: {
    '^.+\\.jsx?$': ['babel-jest', {
      presets: [
        ['@babel/preset-env', { targets: { node: 'current' } }],
        ['@babel/preset-react', { runtime: 'automatic' }],
      ],
    }],
  },
}
