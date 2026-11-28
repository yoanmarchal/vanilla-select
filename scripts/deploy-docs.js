// Publish the documentation site to the gh-pages branch.
//
//   pnpm deploy:docs              build, commit to gh-pages, push
//   pnpm deploy:docs --dry-run    build and commit in a temporary worktree, do not push
//
// The site is the documentation page and what it loads: index.html, docs/, css/select.css,
// the minified UMD build and the examples. It is built from the current checkout, which must
// be clean so the published BUILD.txt points at a real commit.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dryRun = process.argv.includes('--dry-run')
const allowDirty = process.argv.includes('--allow-dirty')

const FILES = [
  'index.html',
  'fr/index.html',
  'docs/docs.css',
  'docs/docs.js',
  'css/select.css',
  'dist/select.umd.min.js',
  'dist/select.umd.min.js.map',
  'examples/adresse.html',
]

const run = (cmd, args, cwd = root) =>
  execFileSync(cmd, args, {
    cwd,
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
    // pnpm is a .cmd shim on Windows and needs a shell; git must not get one (it would
    // split arguments such as the commit message on spaces)
    shell: process.platform === 'win32' && cmd === 'pnpm',
  }).trim()
const git = (args, cwd = root) => run('git', args, cwd)

if (!allowDirty && git(['status', '--porcelain'])) {
  console.error('deploy-docs: the working tree has changes; commit or stash them (or pass --allow-dirty).')
  process.exit(1)
}

const sha = git(['rev-parse', '--short', 'HEAD'])
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'])
console.log(`deploy-docs: building ${branch} @ ${sha}`)
run('pnpm', ['build'])

for (const file of FILES) {
  if (!existsSync(join(root, file))) {
    console.error(`deploy-docs: missing ${file} after the build`)
    process.exit(1)
  }
}

// Check out gh-pages (or start it) in a temporary worktree.
const work = mkdtempSync(join(tmpdir(), 'vs-gh-pages-'))
rmSync(work, { recursive: true, force: true })
let hasRemote = true
try {
  git(['fetch', '-q', 'origin', 'gh-pages'])
} catch {
  hasRemote = false
}
if (hasRemote) git(['worktree', 'add', '-q', '--detach', work, 'origin/gh-pages'])
else git(['worktree', 'add', '-q', '--orphan', '-b', 'gh-pages', work])

try {
  // replace the whole site with the fresh build
  for (const entry of readdirSync(work)) {
    if (entry !== '.git') rmSync(join(work, entry), { recursive: true, force: true })
  }
  for (const file of FILES) {
    mkdirSync(dirname(join(work, file)), { recursive: true })
    cpSync(join(root, file), join(work, file))
  }
  writeFileSync(join(work, '.nojekyll'), '')
  writeFileSync(
    join(work, 'BUILD.txt'),
    `Built from ${branch} @ ${sha}. Do not edit by hand: run \`pnpm deploy:docs\` on main.\n`
  )

  git(['add', '-A'], work)
  if (!git(['status', '--porcelain'], work)) {
    console.log('deploy-docs: gh-pages is already up to date')
  } else {
    git(['commit', '-q', '-m', `Documentation site built from ${branch} (${sha})`], work)
    if (dryRun) {
      console.log(`deploy-docs: committed in ${work} (dry run, not pushed)`)
    } else {
      git(['push', '-q', 'origin', 'HEAD:gh-pages'], work)
      console.log(`deploy-docs: pushed gh-pages (${git(['rev-parse', '--short', 'HEAD'], work)})`)
    }
  }
} finally {
  if (!dryRun) git(['worktree', 'remove', '--force', work])
}
