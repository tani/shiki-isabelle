import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
    sortPackageJson: true,
    ignorePatterns: [
      'src/symbols.js',
      'syntaxes/**',
      'samples/**',
      'test/fixtures/**',
      '.claude/**',
    ],
  },
  lint: {
    ignorePatterns: ['src/symbols.js', '.claude/**'],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
});
