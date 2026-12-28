const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function loadLibrary (globals) {
  const context = vm.createContext(globals)
  const sources = new Map()
  for (const name of ['index', 'core', 'colorize', 'util', 'sequence-matcher']) {
    const source = fs.readFileSync(path.join(__dirname, '../lib', name + '.js'), 'utf8')
    sources.set('./' + name, source)
  }
  const modules = new Map()
  function load (id) {
    assert.ok(sources.has(id), `Unexpected dependency: ${id}`)
    if (!modules.has(id)) {
      const module = { exports: {} }
      modules.set(id, module)
      const run = vm.runInContext(`(function (module, require) {\n${sources.get(id)}\n})`, context, { filename: id })
      run(module, load)
    }
    return modules.get(id).exports
  }
  for (const source of sources.values()) {
    for (const [, id] of source.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]/g)) {
      assert.ok(sources.has(id), `Unexpected dependency: ${id}`)
    }
  }
  context.api = load('./index')
  return context
}

const plain = '-1\n+2\n'
const ansi = '\u001b[31m-1\u001b[39m\n\u001b[32m+2\u001b[39m\n'

test('the library works without process, Node built-ins or external modules', () => {
  const context = loadLibrary({})
  assert.equal(vm.runInContext('JSON.stringify(api.diff([1], [2]))', context), '[["-",1],["+",2]]')
  assert.equal(context.api.diffString(1, 2), plain)
  const theme = { '-': text => `<del>${text}</del>` }
  assert.equal(context.api.diffString(1, 2, { theme }), '<del>-1</del>\n+2\n')
  assert.equal(context.api.diffString(1, 2, { theme, color: false }), plain)
  assert.equal(context.api.diffString(1, 2, { color: true }), ansi)
})

test('explicit color overrides FORCE_COLOR, NO_COLOR, TERM and TTY detection', () => {
  const runtime = { get argv () { throw new Error('Library read process.argv') } }
  const { api } = loadLibrary({ process: runtime })
  for (const [env, isTTY, expected] of [
    [{ FORCE_COLOR: '1', NO_COLOR: '1', TERM: 'dumb' }, false, ansi],
    [{ FORCE_COLOR: '' }, false, ansi],
    [{ FORCE_COLOR: '0' }, true, plain],
    [{ FORCE_COLOR: undefined, NO_COLOR: '1' }, true, plain],
    [{ NO_COLOR: '' }, true, ansi],
    [{ TERM: 'dumb' }, true, plain],
    [{}, true, ansi],
    [{}, false, plain]
  ]) {
    runtime.env = env
    runtime.stdout = { isTTY }
    const label = JSON.stringify({ env, isTTY })
    assert.equal(api.diffString(1, 2), expected, label)
    assert.equal(api.diffString(1, 2, { color: true }), ansi, label)
    assert.equal(api.diffString(1, 2, { color: false }), plain, label)
    const theme = { '-': () => 'old', '+': () => 'new' }
    assert.equal(api.diffString(1, 2, { theme }), 'old\nnew\n', label)
  }
})

test('denied environment or stdout access falls back to plain text', () => {
  for (const key of ['env', 'stdout']) {
    const runtime = Object.defineProperty({}, key, { get () { throw new Error('access denied') } })
    const { api } = loadLibrary({ process: runtime })
    assert.equal(api.diffString(1, 2), plain)
    assert.equal(api.diffString(1, 2, { color: true }), ansi)
  }
})
