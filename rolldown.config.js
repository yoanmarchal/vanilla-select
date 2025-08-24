/* eslint-disable import/no-unused-modules */

import { readFileSync } from 'fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

// eslint-disable-next-line unused-imports/no-unused-vars
export default [
  // UMD build
  {
    input: 'src/main.js',
    output: {
      name: 'Select',
      file: pkg.browser,
      format: 'umd',
      exports: 'default',
      treeshake: false,
    },
    // No plugins required for local ESM sources in this repo
    plugins: [],
  },
  // ESM build
  {
    input: 'src/main.js',
    // rolldown validates output strictly; use an object rather than an array
    output: { file: pkg.module, format: 'es' },
    plugins: [],
  },
];
