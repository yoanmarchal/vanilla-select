````markdown
[![CI](https://github.com/yoanmarchal/vanilla-select/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/yoanmarchal/vanilla-select/actions/workflows/ci.yml)

# Vanilla select

`npm run build` builds the library to `dist`, generating three files:

* `dist/select.cjs.js`
    A CommonJS bundle, suitable for use in Node.js, that `require`s the external dependency. This corresponds to the `"main"` field in package.json
* `dist/select.esm.js`
    an ES module bundle, suitable for use in other people's libraries and applications, that `import`s the external dependency. This corresponds to the `"module"` field in package.json
* `dist/select.umd.js`
    a UMD build, suitable for use in any environment (including the browser, as a `<script>` tag), that includes the external dependency. This corresponds to the `"browser"` field in package.json

`npm run dev` builds the library, then keeps rebuilding it whenever the source files change using [rollup-watch](https://github.com/rollup/rollup-watch).

`npm test` builds the library, then tests it (uses Vitest with a jsdom environment).

## Variations

* [babel](https://github.com/rollup/rollup-starter-lib/tree/babel) — illustrates writing the source code in ES2015 and transpiling it for older environments with [Babel](https://babeljs.io/)
* [buble](https://github.com/rollup/rollup-starter-lib/tree/buble) — similar, but using [Bublé](https://buble.surge.sh/) which is a faster alternative with less configuration
* [TypeScript](https://github.com/rollup/rollup-starter-lib/tree/typescript) — uses [TypeScript](https://www.typescriptlang.org/) for type-safe code and transpiling


### Todo 

#### handle click clear on search 
#### accessibility  


## Tests & CI

The test suite uses [Vitest](https://vitest.dev/) running in a `jsdom` environment. Run the tests locally with:

```bash
npm test
```

A GitHub Actions workflow is included in `.github/workflows/ci.yml` to run the tests on push and pull requests.

## License

[MIT](LICENSE).




on focus if search able search
after clear search show all options 
bug inherit reproduction add label before select
````