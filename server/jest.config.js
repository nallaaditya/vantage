/** Unit tests live next to code (*.spec.ts); end-to-end tests live in test/ (*.e2e-spec.ts). */
module.exports = {
    rootDir: '.',
    roots: ['<rootDir>/src', '<rootDir>/test'],
    testRegex: '.*\\.(e2e-)?spec\\.ts$',
    moduleFileExtensions: ['js', 'json', 'ts'],
    transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] },
    testEnvironment: 'node',
};
