import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const readJson = path => JSON.parse(readFileSync(join(root, path), 'utf8'))
const manifest = readJson('package.json')
const features = [
  ['export', 'session-export', '@overnaive/dsh-session-manager-export'],
  ['import', 'session-import', '@overnaive/dsh-session-manager-import'],
  ['delete', 'session-delete', '@overnaive/dsh-session-manager-delete'],
  ['transfer', 'session-transfer', '@overnaive/dsh-session-manager-transfer'],
]

test('the root is one bundle whose patch inserts four feature rows', () => {
  assert.equal(manifest.name, '@overnaive/dsh-session-manager')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
  for (const [dir, rowId, packageName] of features) {
    assert.match(patch, new RegExp(`id: ${rowId}\\b`))
    assert.match(patch, new RegExp(`name: '${packageName}'`))
    assert.equal(manifest.dependencies[packageName], `file:./packages/${dir}`)
    assert.equal(existsSync(join(root, 'packages', dir, 'index.js')), true)
    assert.equal(existsSync(join(root, 'packages', dir, 'client.js')), true)
    assert.equal(existsSync(join(root, 'packages', dir, 'client.src.js')), true)
  }
  assert.equal(manifest.files.includes('packages'), true)
  assert.equal(manifest.files.includes('cordis.patch.yml'), true)
})

test('each feature is a dual-face package with no bundle declaration of its own', () => {
  for (const [dir, , packageName] of features) {
    const pkg = readJson(`packages/${dir}/package.json`)
    assert.equal(pkg.name, packageName)
    assert.equal(pkg.version, manifest.version)
    assert.equal(pkg.dsh.bundle, undefined)
    assert.deepEqual(pkg.dsh.client.platform, 'web')
    assert.equal(pkg.exports['.'], './index.js')
    assert.equal(pkg.exports['./client'], './client.js')
    assert.equal(pkg.exports['./icon'], './icon.svg')
    assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
    assert.equal(pkg.dependencies['@overnaive/dsh-session-manager-core'], 'file:../core')
    for (const file of ['index.js', 'client.js', 'client.src.js', 'icon.svg', 'locale/en.json', 'locale/zh.json']) {
      assert.equal(existsSync(join(root, 'packages', dir, file)), true, `${dir}/${file}`)
    }
    const built = readFileSync(join(root, 'packages', dir, 'client.js'), 'utf8')
    assert.match(built, new RegExp(`id: ${JSON.stringify(packageName)}`))
    assert.match(built, /window\.__ModuleLoader__\.load\(/)
    assert.match(built, /function createSessionManagerShared\(require\)/)
    assert.match(built, new RegExp(`createSessionManager${dir[0].toUpperCase()}${dir.slice(1)}\\(shared\\)`))
    const en = readJson(`packages/${dir}/locale/en.json`)
    const zh = readJson(`packages/${dir}/locale/zh.json`)
    assert.ok(en.meta.title && en.meta.description)
    assert.ok(zh.meta.title && zh.meta.description)
  }
})

test('every package requires DSH 0.4 and above without an upper bound', () => {
  assert.equal(manifest.engines.dsh, '>=0.4.0-alpha.1')
  for (const [dir] of features) {
    assert.equal(readJson(`packages/${dir}/package.json`).engines.dsh, manifest.engines.dsh, dir)
  }
  const core = readJson('packages/core/package.json')
  assert.equal(core.engines.dsh, manifest.engines.dsh)
  for (const [name, range] of Object.entries(core.peerDependencies)) {
    assert.equal(range, manifest.engines.dsh, name)
  }
})

test('feature host entries export the Cordis plugin shape', async () => {
  for (const [dir, , packageName] of features) {
    const mod = await import(new URL(`../packages/${dir}/index.js`, import.meta.url))
    assert.equal(typeof mod.apply, 'function', `${packageName} apply`)
    assert.equal(typeof mod.name, 'string', `${packageName} name`)
    if (dir !== 'export') assert.ok(Array.isArray(mod.inject) && mod.inject.includes('connection'))
  }
})

test('the core package declares every DSH import used by its host modules', () => {
  const core = readJson('packages/core/package.json')
  const source = ['lib/archive.js', 'lib/delete.js', 'lib/import.js', 'lib/live-agent.js', 'lib/transfer.js', 'lib/errors.js', 'lib/routes.js', 'lib/workspace.js']
    .map(file => readFileSync(join(root, 'packages/core', file), 'utf8')).join('\n')
  const imports = new Set([...source.matchAll(/from '(@deepseek-ai\/[^']+)'/g)].map(match => match[1]))
  for (const name of imports) assert.ok(core.peerDependencies[name], `missing peer ${name}`)
})
