import { test } from 'node:test'
import assert from 'node:assert/strict'
import jsonDiff from '../lib/index.js'
import { diff, diffString, colorize, colorizeToCallback } from '../lib/index.js'

test('ESM default and named imports expose the same functions', () => {
  const named = { diff, diffString, colorize, colorizeToCallback }
  assert.deepEqual(jsonDiff, named)
  for (const fn of Object.values(named)) assert.equal(typeof fn, 'function')
})
