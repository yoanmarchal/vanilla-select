import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import pkg from './package.json' with { type: "json" }

export default [
	// browser-friendly UMD build
	{
		strictDeprecations: true,
		input: 'src/main.js',
		output: {
			name: 'Select',
			file: pkg.unpkg,
			format: 'umd',
			exports: 'default',
		},
		plugins: [
			resolve(), // so Rollup can find imported modules
			commonjs(), // so Rollup can convert `ms` to an ES module
			//terser()
		]
	},

	// CommonJS (for Node) and ES module (for bundlers) build.
	// (We could have three entries in the configuration array
	// instead of two, but it's quicker to generate multiple
	// builds from a single configuration where possible, using
	// an array for the `output` option, where we can specify
	// `file` and `format` for each target)
	{
		input: 'src/main.js',
		//external: ['ms'], since we got not external deps
		output: [
			{ file: pkg.main, format: 'cjs', exports: 'default' },
			{ file: pkg.module, format: 'es' }
		]
	}
];
