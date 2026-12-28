const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

// colors/safe checks the environment when loaded, including under node --test.
delete process.env.NO_COLOR
process.env.FORCE_COLOR = '1'
const { colorize, colorizeToArray } = require('../lib/colorize')

describe('colorizeToArray', () => {
  it("should return ' <value>' for a scalar value", () => {
    assert.deepEqual(colorizeToArray(42), [' 42'])
  })

  it("should return ' <value>' for 'null' value", () => {
    assert.deepEqual(colorizeToArray(null), [' null'])
  })

  it("should return ' <value>' for 'false' value", () => {
    assert.deepEqual(colorizeToArray(false), [' false'])
  })

  it("should return '-<old value>', '+<new value>' for a scalar diff", () => {
    assert.deepEqual(colorizeToArray({ __old: 42, __new: 10 }), ['-42', '+10'])
  })

  it("should return '-<old value>', '+<new value>' for 'null' and 'false' diff", () => {
    assert.deepEqual(colorizeToArray({ __old: false, __new: null }), ['-false', '+null'])
  })

  it("should return '-<removed key>: <removed value>' for an object diff with a removed key", () => {
    assert.deepEqual(colorizeToArray({ foo__deleted: 42 }), [' {', '-  foo: 42', ' }'])
  })

  it("should return '+<added key>: <added value>' for an object diff with an added key", () => {
    assert.deepEqual(colorizeToArray({ foo__added: 42 }), [' {', '+  foo: 42', ' }'])
  })

  it("should return '+<added key>: <added value>' for an object diff with an added key with 'null' value", () => {
    assert.deepEqual(colorizeToArray({ foo__added: null }), [' {', '+  foo: null', ' }'])
  })

  it("should return '+<added key>: <added value>' for an object diff with an added key with 'false' value", () => {
    assert.deepEqual(colorizeToArray({ foo__added: false }), [' {', '+  foo: false', ' }'])
  })

  it("should return '+<added key>: <added stringified value>' for an object diff with an added key and a non-scalar value", () => {
    assert.deepEqual(colorizeToArray({ foo__added: { bar: 42 } }), [
      ' {',
      '+  foo: {',
      '+    bar: 42',
      '+  }',
      ' }'
    ])
  })

  it("should return ' <modified key>: <colorized diff>' for an object diff with a modified key", () => {
    assert.deepEqual(colorizeToArray({ foo: { __old: 42, __new: 10 } }), [
      ' {',
      '-  foo: 42',
      '+  foo: 10',
      ' }'
    ])
  })

  it("should return '+<inserted item>' for an array diff", () => {
    assert.deepEqual(
      colorizeToArray([
        [' ', 10],
        ['+', 20],
        [' ', 30]
      ]),
      [' [', '   10', '+  20', '   30', ' ]']
    )
  })

  it("should return '-<deleted item>' for an array diff", () => {
    assert.deepEqual(
      colorizeToArray([
        [' ', 10],
        ['-', 20],
        [' ', 30]
      ]),
      [' [', '   10', '-  20', '   30', ' ]']
    )
  })

  it('should handle an array diff with subobject diff', () => {
    const input = [[' '], ['~', { foo__added: 42 }], [' ']]
    const expected = [' [', '   ...', '   {', '+    foo: 42', '   }', '   ...', ' ]']
    assert.deepEqual(colorizeToArray(input), expected)
  })

  it("should collapse long sequences of identical subobjects into one '...'", () => {
    const input = [[' '], [' '], [' '], [' '], [' '], [' '], [' '], ['~', { foo__added: 42 }], [' ']]
    const expected = [' [', '   ... (7 entries)', '   {', '+    foo: 42', '   }', '   ...', ' ]']
    assert.deepEqual(colorizeToArray(input, { maxElisions: 5 }), expected)
  })
})

describe('colorize', () => {
  it('should return a string with ANSI escapes', () => {
    assert.equal(
      colorize({ foo: { __old: 42, __new: 10 } }),
      ' {\n\u001b[31m-  foo: 42\u001b[39m\n\u001b[32m+  foo: 10\u001b[39m\n }\n'
    )
  })

  it('should return a string without ANSI escapes on { color: false }', () => {
    assert.equal(
      colorize({ foo: { __old: 42, __new: 10 } }, { color: false }),
      ' {\n-  foo: 42\n+  foo: 10\n }\n'
    )
  })
})
