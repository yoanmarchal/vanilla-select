import { defineConfig } from 'tsdown'

// Rolldown + Oxc. File names are kept identical to 2.0.0 (package.json "exports",
// unpkg/jsdelivr URLs). Declarations are generated from src/select.ts with Oxc
// isolated declarations (tsconfig "isolatedDeclarations"), no type checker needed.
const banner = '/*! @yoanmarchal/vanilla-select | MIT */'

const shared = {
  entry: { select: 'src/select.ts' },
  outDir: 'dist',
  platform: 'browser' as const,
  target: 'es2022',
  sourcemap: true,
  clean: false,
  banner,
}

export default defineConfig([
  {
    ...shared,
    format: 'esm',
    dts: true,
    outExtensions: () => ({ js: '.esm.js', dts: '.d.ts' }),
  },
  {
    ...shared,
    format: 'cjs',
    // no Node APIs are used: build CJS for any platform (bundlers, SSR, tests)
    platform: 'neutral',
    dts: true,
    outExtensions: () => ({ js: '.cjs', dts: '.d.cts' }),
  },
  {
    ...shared,
    format: 'umd',
    globalName: 'Select',
    // tsdown already names UMD files `[name].umd.*`
    outExtensions: () => ({ js: '.js' }),
  },
  {
    ...shared,
    format: 'umd',
    globalName: 'Select',
    minify: true,
    outExtensions: () => ({ js: '.min.js' }),
  },
])
