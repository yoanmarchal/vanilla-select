import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import pkg from './package.json' assert { type: "json" }

export default [
	// browser-friendly UMD build
	{
		strictDeprecations: true,
		input: 'src/main.js',
		output: {
			name: 'Select',
			file: pkg.browser,
			format: 'umd',
			exports: 'default',
		},
		plugins: [
			resolve(), // so Rollup can find imported modules
//			commonjs(), // so Rollup can convert `ms` to an ES module
			//terser()
		]
	},
	{
		input: 'src/main.js',
		output: [
			{ file: pkg.module, format: 'es' }
		],

	}
];
