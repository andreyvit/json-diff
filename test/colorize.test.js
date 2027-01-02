const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { colorize, colorizeToArray, colorizeToCallback } = require('../lib/colorize')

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
      colorize({ foo: { __old: 42, __new: 10 } }, { color: true }),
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

it('uses custom theme callbacks and falls back to ANSI for missing entries', () => {
  const change = { __old: 1, __new: 2 }
  const theme = { '-': text => `<${text}>` }
  assert.equal(colorize(change, { color: true, theme }), '<-1>\n\u001b[32m+2\u001b[39m\n')
  assert.equal(colorize(change, { color: false, theme }), '-1\n+2\n')
})

for (const options of [undefined, null]) {
  it(`renders elisions with ${options} options`, () => {
    const diff = [[' '], [' ']]
    const lines = []
    colorizeToCallback(diff, options, (prefix, line) => lines.push(prefix + line))
    assert.deepEqual(lines, [' [', '   ...', '   ...', ' ]'])
    assert.deepEqual(colorizeToArray(diff, options), lines)
    assert.equal(colorize(diff, options), lines.join('\n') + '\n')
  })
}

it('applies custom formatting without explicit color unless disabled', () => {
  const theme = { '-': text => `<del>${text}</del>`, '+': text => `<ins>${text}</ins>` }
  const change = { __old: 1, __new: 2 }
  assert.equal(colorize(change, { theme }), '<del>-1</del>\n<ins>+2</ins>\n')
  assert.equal(colorize(change, { theme, color: false }), '-1\n+2\n')
})

describe('custom elisions', () => {
  const { diff, diffString } = require('..')
  const before = { a: 1, b: 2, entry: { id: 3, value: 4, note: '' }, c: null }
  const after = { ...before, entry: { ...before.entry, value: 5 } }

  it('can show consecutive unchanged keys without changing the raw delta', () => {
    const options = Object.freeze({ showElisionsForObjects: true, color: false, maxElisions: 2 })
    const delta = diff(before, after, options)
    assert.deepEqual(delta, { entry: { value: { __old: 4, __new: 5 } } })
    assert.equal(JSON.stringify(delta), JSON.stringify(diff(before, after)))
    const expected = [
      ' {', '   ... (2 entries)', '   entry: {', '     ...',
      '-    value: 4', '+    value: 5', '     ...', '   }', '   ...', ' }'
    ]
    assert.deepEqual(colorizeToArray(delta, options), expected)
    assert.equal(diffString(before, after, options), expected.join('\n') + '\n')
    assert.equal(diffString(before, before, options), '')
    assert.equal(diffString(before, after, { color: false }), expected.filter(s => !s.includes('...')).join('\n') + '\n')
  })

  it('keeps explicit context, skips excluded keys and respects full output', () => {
    const options = { showElisionsForObjects: true, outputKeys: ['a'], excludeKeys: ['b'], outputNewOnly: true, color: false }
    const a = { a: false, b: 2, c: 3, d: 4 }
    const b = { ...a, d: 0 }
    assert.equal(diffString(a, b, options), ' {\n   a: false\n   ...\n   d: 0\n }\n')
    assert.equal(diffString(a, b, { ...options, full: true }), ' {\n   a: false\n   c: 3\n   d: 0\n }\n')
  })

  it('lets a renderer return one or several indented lines for each run', () => {
    const options = {
      showElisionsForObjects: true,
      maxElisions: 2,
      renderElision: (count, max) => count < max ? 'idem' : ['idem', count + ' éléments']
    }
    const delta = diff({ a: 1, b: 2, c: [0] }, { a: 1, b: 2, c: [0, 1] }, options)
    const lines = []
    colorizeToCallback(delta, options, (prefix, line) => lines.push(prefix + line))
    assert.deepEqual(lines, [' {', '   idem', '   2 éléments', '   c: [', '     idem', '+    1', '   ]', ' }'])
    assert.equal(colorize([[' ']], { renderElision: (n, max) => n + '/' + max }), ' [\n   1/Infinity\n ]\n')
  })
})
