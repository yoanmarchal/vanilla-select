import resolve from '@rollup/plugin-node-resolve';
import { readFileSync } from 'fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

export default [
  // UMD build
  {
    input: 'src/main.js',
    output: {
      name: 'Select',
      file: pkg.browser,
      format: 'umd',
      exports: 'default',
    },
    plugins: [
      resolve(),
    ],
  },
  // ESM build
  {
    input: 'src/main.js',
    // rolldown validates output strictly; use an object rather than an array
    output: { file: pkg.module, format: 'es' },
    plugins: [resolve()],
  },
];
