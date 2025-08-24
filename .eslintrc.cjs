module.exports = {
  root: true,
  env: {
    es2021: true,
    node: true,
    browser: true,
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: ['import'],
  rules: {
    'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
    'import/no-unused-modules': ["warn", { unusedExports: true }]
  },
  overrides: [
    {
      files: ['src/main.js'],
      rules: {
        'import/no-unused-modules': 'off'
      }
    }
  ]
};
