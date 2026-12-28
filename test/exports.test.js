const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createRequire } = require('node:module')

test('CommonJS consumers can load the package and its legacy subpaths', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-diff-'))
  try {
    // Model an installed package without adding an exports map for self-reference.
    fs.mkdirSync(path.join(dir, 'node_modules'))
    fs.symlinkSync(path.resolve(__dirname, '..'), path.join(dir, 'node_modules', 'json-diff'), 'junction')
    const load = createRequire(path.join(dir, 'consumer.js'))
    assert.deepEqual(Object.keys(load('json-diff')), ['diff', 'diffString', 'colorize', 'colorizeToCallback'])
    assert.deepEqual(Object.keys(load('json-diff/lib/colorize')), [
      'colorize',
      'colorizeToArray',
      'colorizeToCallback'
    ])
    assert.equal(typeof load('json-diff/lib/cli'), 'function')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
