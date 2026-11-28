import terser from '@rollup/plugin-terser'
import pkg from './package.json' with { type: 'json' }

// No transpilation: the source targets evergreen browsers (Baseline, ES2020).
// The library has no runtime dependencies, so no resolve/commonjs plugins either.
const banner = `/*! ${pkg.name} v${pkg.version} | ${pkg.license} */`

export default {
  input: 'src/main.js',
  output: [
    { file: pkg.module, format: 'es', sourcemap: true, banner },
    { file: pkg.main, format: 'cjs', exports: 'default', sourcemap: true, banner },
    {
      file: 'dist/select.umd.js',
      format: 'umd',
      name: 'Select',
      exports: 'default',
      sourcemap: true,
      banner,
    },
    {
      file: pkg.unpkg, // dist/select.umd.min.js
      format: 'umd',
      name: 'Select',
      exports: 'default',
      sourcemap: true,
      plugins: [terser({ format: { comments: /^!/ } })],
    },
  ],
}
