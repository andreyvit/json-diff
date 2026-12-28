const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

// colors/safe checks the environment when loaded, including under node --test.
delete process.env.NO_COLOR
process.env.FORCE_COLOR = '1'
const fs = require('node:fs')
const path = require('node:path')
const { diff, diffString } = require('..')

describe('diff', () => {
  describe('with simple scalar values', () => {
    it('should return undefined for two identical numbers', () => {
      assert.deepEqual(diff(42, 42), undefined)
    })

    it('should return undefined for two identical strings', () => {
      assert.deepEqual(diff('foo', 'foo'), undefined)
    })

    it('should return undefined for two identical dates', () => {
      const date = new Date()
      assert.deepEqual(diff(date, date), undefined)
    })

    it('should return { __old: <old value>, __new: <new value> } object for two different numbers', () => {
      assert.deepEqual(diff(42, 10), { __old: 42, __new: 10 })
    })

    it('should return { __old: <old value>, __new: <new value> } object for two different dates', () => {
      const oldDate = new Date()
      const newDate = new Date()
      newDate.setFullYear(oldDate.getFullYear() - 4)
      assert.deepEqual(diff(oldDate, newDate), { __old: oldDate, __new: newDate })
    })
  })

  describe('with objects', () => {
    it('should return undefined for two empty objects', () => {
      assert.deepEqual(diff({}, {}), undefined)
    })

    it('should return undefined for two objects with identical contents', () => {
      assert.deepEqual(diff({ foo: 42, bar: 10 }, { foo: 42, bar: 10 }), undefined)
    })

    it('should return undefined for two object hierarchies with identical contents', () => {
      assert.deepEqual(
        diff({ foo: 42, bar: { bbbar: 10, bbboz: 11 } }, { foo: 42, bar: { bbbar: 10, bbboz: 11 } }),
        undefined
      )
    })

    it('should return { <key>__deleted: <old value> } when the second object is missing a key', () => {
      assert.deepEqual(diff({ foo: 42, bar: 10 }, { bar: 10 }), { foo__deleted: 42 })
    })

    it('should return { <key>__added: <new value> } when the first object is missing a key', () => {
      assert.deepEqual(diff({ bar: 10 }, { foo: 42, bar: 10 }), { foo__added: 42 })
    })

    it('should return { <key>: { __old: <old value>, __new: <new value> } } for two objects with different scalar values for a key', () => {
      assert.deepEqual(diff({ foo: 42 }, { foo: 10 }), { foo: { __old: 42, __new: 10 } })
    })

    it('should return { <key>: <diff> } with a recursive diff for two objects with different values for a key', () => {
      assert.deepEqual(diff({ foo: 42, bar: { bbbar: 10, bbboz: 11 } }, { foo: 42, bar: { bbbar: 12 } }), {
        bar: { bbboz__deleted: 11, bbbar: { __old: 10, __new: 12 } }
      })
    })
  })

  describe('with arrays of scalars', () => {
    it('should return undefined for two arrays with identical contents', () => {
      assert.deepEqual(diff([10, 20, 30], [10, 20, 30]), undefined)
    })

    it("should return [..., ['-', <removed item>], ...] for two arrays when the second array is missing a value", () => {
      assert.deepEqual(diff([10, 20, 30], [10, 30]), [[' '], ['-', 20], [' ']])
    })

    it("should return [..., ['+', <added item>], ...] for two arrays when the second one has an extra value", () => {
      assert.deepEqual(diff([10, 30], [10, 20, 30]), [[' '], ['+', 20], [' ']])
    })

    it("should return [..., ['+', <added item>]] for two arrays when the second one has an extra value at the end (edge case test)", () => {
      assert.deepEqual(diff([10, 20], [10, 20, 30]), [[' '], [' '], ['+', 30]])
    })

    it('distinguishes booleans and numbers from their string forms', () => {
      assert.deepEqual(diff([true], ['true']), [
        ['-', true],
        ['+', 'true']
      ])
      assert.deepEqual(diff([0], ['0']), [
        ['-', 0],
        ['+', '0']
      ])
    })
  })

  describe('with arrays of objects', () => {
    it('should return undefined for two arrays with identical contents', () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { foo: 20 }, { foo: 30 }], [{ foo: 10 }, { foo: 20 }, { foo: 30 }]),
        undefined
      )
    })

    it('should return undefined for two arrays with identical, empty object contents', () => {
      assert.deepEqual(diff([{}], [{}]), undefined)
    })

    it('should return undefined for two arrays with identical, empty array contents', () => {
      assert.deepEqual(diff([[]], [[]]), undefined)
    })

    it("should return undefined for two arrays with identical array contents including 'null'", () => {
      assert.deepEqual(diff([1, null, null], [1, null, null]), undefined)
    })

    it('should return undefined for two arrays with identical, repeated contents', () => {
      assert.deepEqual(
        diff(
          [
            { a: 1, b: 2 },
            { a: 1, b: 2 }
          ],
          [
            { a: 1, b: 2 },
            { a: 1, b: 2 }
          ]
        ),
        undefined
      )
    })

    it("should return [..., ['-', <removed item>], ...] for two arrays when the second array is missing a value", () => {
      assert.deepEqual(diff([{ foo: 10 }, { foo: 20 }, { foo: 30 }], [{ foo: 10 }, { foo: 30 }]), [
        [' '],
        ['-', { foo: 20 }],
        [' ']
      ])
    })

    it("should return [..., ['+', <added item>], ...] for two arrays when the second array has an extra value", () => {
      assert.deepEqual(diff([{ foo: 10 }, { foo: 30 }], [{ foo: 10 }, { foo: 20 }, { foo: 30 }]), [
        [' '],
        ['+', { foo: 20 }],
        [' ']
      ])
    })

    it("should return [['+', <added item>], ..., ['+', <added item>]] for two arrays containing objects of 3 or more properties when the second array has extra values (fixes issue #57)", () => {
      assert.deepEqual(
        diff(
          [{ key1: 'a', key2: '12', key3: 'cm' }],
          [
            { key1: 'b', key2: '1', key3: 'm' },
            { key1: 'a', key2: '12', key3: 'cm' },
            { key1: 'c', key2: '1', key3: 'dm' }
          ]
        ),
        [['+', { key1: 'b', key2: '1', key3: 'm' }], [' '], ['+', { key1: 'c', key2: '1', key3: 'dm' }]]
      )
    })

    it("should return [..., ['+', <added item>], ...] for two arrays when the second array has a new but nearly identical object added", () => {
      assert.deepEqual(
        diff(
          [{ name: 'Foo', a: 3, b: 1 }, { foo: 10 }],
          [{ name: 'Foo', a: 3, b: 1 }, { name: 'Foo', a: 3, b: 1, c: 1 }, { foo: 10 }]
        ),
        [[' '], ['+', { name: 'Foo', a: 3, b: 1, c: 1 }], [' ']]
      )
    })

    it("should return [..., ['~', <diff>], ...] for two arrays when an item has been modified", () => {
      assert.deepEqual(
        diff(
          [
            { foo: 10, bar: { bbbar: 10, bbboz: 11 } },
            { foo: 20, bar: { bbbar: 50, bbboz: 25 } },
            { foo: 30, bar: { bbbar: 92, bbboz: 34 } }
          ],
          [
            { foo: 10, bar: { bbbar: 10, bbboz: 11 } },
            { foo: 21, bar: { bbbar: 50, bbboz: 25 } },
            { foo: 30, bar: { bbbar: 92, bbboz: 34 } }
          ]
        ),
        [[' '], ['~', { foo: { __old: 20, __new: 21 } }], [' ']]
      )
    })
  })

  describe('with reported bugs', () => {
    it('should handle type mismatch during scalarize', () => {
      assert.deepEqual(diff({ s: [[{ b: '123' }]] }, { s: [[{ b: 'abc' }], []] }), {
        s: [
          ['~', [['~', { b: { __old: '123', __new: 'abc' } }]]],
          ['+', []]
        ]
      })
    })

    it('should handle mixed scalars and non-scalars in scalarize', () => {
      assert.deepEqual(
        diff(['a', { foo: 'bar' }, { foo: 'bar' }], ['a', { foo: 'bar' }, { foo: 'bar' }]),
        undefined
      )
    })
  })
})

describe('diff({sort: true})', () => {
  describe('with arrays', () => {
    it('should return undefined for two arrays with the same contents in different order', () => {
      assert.deepEqual(
        diff(
          [1, undefined, null, true, '', { a: 4 }, [7, 8]],
          [[7, 8], { a: 4 }, true, null, undefined, '', 1],
          { sort: true }
        ),
        undefined
      )
    })
  })
})

describe('diff({keepUnchangedValues: true})', () => {
  describe('with nested object', () => {
    it('should return partial object with modified and unmodified elements in the edited scope', () => {
      assert.deepEqual(
        diff({ a: { b: [1, 2, 3], c: 'd' } }, { a: { b: [1, 3, 4], c: 'd' } }, { keepUnchangedValues: true }),
        {
          a: {
            b: [
              [' ', 1],
              ['-', 2],
              [' ', 3],
              ['+', 4]
            ]
          }
        }
      )
    })
  })
})

describe('diff({full: true})', () => {
  describe('with simple scalar values', () => {
    it('should return the number for two identical numbers', () => {
      assert.deepEqual(diff(42, 42, { full: true }), 42)
    })

    it('should return the string for two identical strings', () => {
      assert.deepEqual(diff('foo', 'foo', { full: true }), 'foo')
    })

    it('should return { __old: <old value>, __new: <new value> } object for two different numbers', () => {
      assert.deepEqual(diff(42, 10, { full: true }), { __new: 10, __old: 42 })
    })
  })

  describe('with objects', () => {
    it('should return an empty object for two empty objects', () => {
      assert.deepEqual(diff({}, {}, { full: true }), {})
    })

    it('should return the object for two objects with identical contents', () => {
      assert.deepEqual(diff({ foo: 42, bar: 10 }, { foo: 42, bar: 10 }, { full: true }), { foo: 42, bar: 10 })
    })

    it('should return the object for two object hierarchies with identical contents', () => {
      assert.deepEqual(
        diff(
          { foo: 42, bar: { bbbar: 10, bbboz: 11 } },
          { foo: 42, bar: { bbbar: 10, bbboz: 11 } },
          { full: true }
        ),
        { foo: 42, bar: { bbbar: 10, bbboz: 11 } }
      )
    })

    it('should return { <key>__deleted: <old value>, <remaining properties>} when the second object is missing a key', () => {
      assert.deepEqual(diff({ foo: 42, bar: 10 }, { bar: 10 }, { full: true }), { foo__deleted: 42, bar: 10 })
    })

    it('should return { <key>__added: <new value>, <remaining properties> } when the first object is missing a key', () => {
      assert.deepEqual(diff({ bar: 10 }, { foo: 42, bar: 10 }, { full: true }), { foo__added: 42, bar: 10 })
    })

    it('should return { <key>: { __old: <old value>, __new: <new value> } } for two objects with different scalar values for a key', () => {
      assert.deepEqual(diff({ foo: 42 }, { foo: 10 }, { full: true }), { foo: { __old: 42, __new: 10 } })
    })

    it('should return { <key>: <diff>, <equal properties> } with a recursive diff for two objects with different values for a key', () => {
      assert.deepEqual(
        diff({ foo: 42, bar: { bbbar: 10 } }, { foo: 42, bar: { bbbar: 12 } }, { full: true }),
        { foo: 42, bar: { bbbar: { __old: 10, __new: 12 } } }
      )
    })

    it('should return { <key>: <diff>, <equal properties> } with a recursive diff for two objects with different values for a key', () => {
      assert.deepEqual(
        diff({ foo: 42, bar: { bbbar: 10, bbboz: 11 } }, { foo: 42, bar: { bbbar: 12 } }, { full: true }),
        { foo: 42, bar: { bbboz__deleted: 11, bbbar: { __old: 10, __new: 12 } } }
      )
    })
  })

  describe('with arrays of scalars', () => {
    it('should return an array showing no changes for any element for two arrays with identical contents', () => {
      assert.deepEqual(diff([10, 20, 30], [10, 20, 30], { full: true }), [10, 20, 30])
    })

    it("should return [[' ', <unchanged item>], ['-', <removed item>], [' ', <unchanged item>]] for two arrays when the second array is missing a value", () => {
      assert.deepEqual(diff([10, 20, 30], [10, 42, 30], { full: true }), [
        [' ', 10],
        ['-', 20],
        ['+', 42],
        [' ', 30]
      ])
    })

    it("should return [' ', <unchanged item>], ['+', <added item>], [' ', <unchanged item>]] for two arrays when the second one has an extra value", () => {
      assert.deepEqual(diff([10, 30], [10, 20, 30], { full: true }), [
        [' ', 10],
        ['+', 20],
        [' ', 30]
      ])
    })

    it("should return [' ', <unchanged item>s], ['+', <added item>]] for two arrays when the second one has an extra value at the end (edge case test)", () => {
      assert.deepEqual(diff([10, 20], [10, 20, 30], { full: true }), [
        [' ', 10],
        [' ', 20],
        ['+', 30]
      ])
    })
  })

  describe('with arrays of objects', () => {
    it('should return an array of unchanged elements for two arrays with identical contents', () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { foo: 20 }, { foo: 30 }], [{ foo: 10 }, { foo: 20 }, { foo: 30 }], {
          full: true
        }),
        [{ foo: 10 }, { foo: 20 }, { foo: 30 }]
      )
    })

    it('should return an array with an unchanged element for two arrays with identical, empty object contents', () => {
      assert.deepEqual(diff([{}], [{}], { full: true }), [{}])
    })

    it('should return an array with an unchanged element for two arrays with identical, empty array contents', () => {
      assert.deepEqual(diff([[]], [[]], { full: true }), [[]])
    })

    it("should return an array of unchanged elements for two arrays with identical array contents including 'null'", () => {
      assert.deepEqual(diff([1, null, null], [1, null, null], { full: true }), [1, null, null])
    })

    it('should return an array of unchanged elements for two arrays with identical, repeated contents', () => {
      assert.deepEqual(
        diff(
          [
            { a: 1, b: 2 },
            { a: 1, b: 2 }
          ],
          [
            { a: 1, b: 2 },
            { a: 1, b: 2 }
          ],
          { full: true }
        ),
        [
          { a: 1, b: 2 },
          { a: 1, b: 2 }
        ]
      )
    })

    it("should return [[' ', <unchanged item>], ['-', <removed item>], [' ', <unchanged item>]] for two arrays when the second array is missing a value", () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { foo: 20 }, { foo: 30 }], [{ foo: 10 }, { foo: 30 }], { full: true }),
        [
          [' ', { foo: 10 }],
          ['-', { foo: 20 }],
          [' ', { foo: 30 }]
        ]
      )
    })

    it("should return [[' ', <unchanged item>], ['+', <added item>], [' ', <unchanged item>]] for two arrays when the second array has an extra value", () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { foo: 30 }], [{ foo: 10 }, { foo: 20 }, { foo: 30 }], { full: true }),
        [
          [' ', { foo: 10 }],
          ['+', { foo: 20 }],
          [' ', { foo: 30 }]
        ]
      )
    })

    it("should return [[' ', <unchanged item>], ['+', <added item>], [' ', <unchanged item>]] for two arrays when the second array has a new but nearly identical object added", () => {
      assert.deepEqual(
        diff(
          [{ name: 'Foo', a: 3, b: 1 }, { foo: 10 }],
          [{ name: 'Foo', a: 3, b: 1 }, { name: 'Foo', a: 3, b: 1, c: 1 }, { foo: 10 }],
          { full: true }
        ),
        [
          [' ', { name: 'Foo', a: 3, b: 1 }],
          ['+', { name: 'Foo', a: 3, b: 1, c: 1 }],
          [' ', { foo: 10 }]
        ]
      )
    })

    it("should return [[' ', <unchanged item>], ['~', <diff>], [' ', <unchanged item>]] for two arrays when an item has been modified", () => {
      assert.deepEqual(
        diff(
          [
            { foo: 10, bar: { bbbar: 10, bbboz: 11 } },
            { foo: 20, bar: { bbbar: 50, bbboz: 25 } },
            { foo: 30, bar: { bbbar: 92, bbboz: 34 } }
          ],
          [
            { foo: 10, bar: { bbbar: 10, bbboz: 11 } },
            { foo: 21, bar: { bbbar: 50, bbboz: 25 } },
            { foo: 30, bar: { bbbar: 92, bbboz: 34 } }
          ],
          { full: true }
        ),
        [
          [' ', { foo: 10, bar: { bbbar: 10, bbboz: 11 } }],
          ['~', { foo: { __old: 20, __new: 21 }, bar: { bbbar: 50, bbboz: 25 } }],
          [' ', { foo: 30, bar: { bbbar: 92, bbboz: 34 } }]
        ]
      )
    })
  })
})

describe('diff({ outputKeys: foo,bar })', () => {
  it('should return keys foo and bar although they have no changes', () => {
    assert.deepEqual(
      diff({ foo: 42, bar: 10 }, { foo: 42, bar: 10, bbar: 5 }, { outputKeys: ['foo', 'bar'] }),
      { foo: 42, bar: 10, bbar__added: 5 }
    )
  })

  it('should return keys foo (with addition) and bar (with no changes) ', () => {
    assert.deepEqual(diff({ bar: 10 }, { foo: 42, bar: 10, bbar: 5 }, { outputKeys: ['foo', 'bar'] }), {
      foo__added: 42,
      bar: 10,
      bbar__added: 5
    })
  })

  it('should return keys foo and bar (with addition) ', () => {
    assert.deepEqual(diff({ bbar: 5 }, { foo: 42, bar: 10, bbar: 5 }, { outputKeys: ['foo', 'bar'] }), {
      foo__added: 42,
      bar__added: 10
    })
  })

  it('should return nothing as the entire object is equal, no matter that show keys has some of them', () => {
    assert.deepEqual(
      diff({ foo: 42, bar: 10, bbar: 5 }, { foo: 42, bar: 10, bbar: 5 }, { outputKeys: ['foo', 'bar'] }),
      undefined
    )
  })

  it('should return the keys of an entire object although it has no changes ', () => {
    assert.deepEqual(
      diff(
        { foo: { a: 1, b: 2, c: [1, 2] } },
        { foo: { a: 1, b: 2, c: [1, 2] }, bbar: 5 },
        { outputKeys: ['foo', 'bar'] }
      ),
      { foo: { a: 1, b: 2, c: [1, 2] }, bbar__added: 5 }
    )
  })
})

describe('diff({ excludeKeys: foo,bar })', () => {
  it("shouldn't return keys foo and bar even though they have changes", () => {
    assert.deepEqual(diff({ foo: 42 }, { bar: 10, bbar: 5 }, { excludeKeys: ['foo', 'bar'] }), {
      bbar__added: 5
    })
  })

  it("shouldn't return keys foo (with addition) and bar (with no changes) ", () => {
    assert.deepEqual(diff({ bar: 10 }, { foo: 42, bar: 10, bbar: 5 }, { excludeKeys: ['foo', 'bar'] }), {
      bbar__added: 5
    })
  })

  it("shouldn't return keys foo and bar (with addition) ", () => {
    assert.deepEqual(
      diff({ bbar: 5 }, { foo: 42, bar: 10, bbar: 5 }, { excludeKeys: ['foo', 'bar'] }),
      undefined
    )
  })
})

describe('diff({keysOnly: true})', () => {
  describe('with simple scalar values', () => {
    it('should return undefined for two identical numbers', () => {
      assert.deepEqual(diff(42, 42, { keysOnly: true }), undefined)
    })

    it('should return undefined for two identical strings', () => {
      assert.deepEqual(diff('foo', 'foo', { keysOnly: true }), undefined)
    })

    it('should return undefined object for two different numbers', () => {
      assert.deepEqual(diff(42, 10, { keysOnly: true }), undefined)
    })
  })

  describe('with objects', () => {
    it('should return undefined for two empty objects', () => {
      assert.deepEqual(diff({}, {}, { keysOnly: true }), undefined)
    })

    it('should return undefined for two objects with identical contents', () => {
      assert.deepEqual(diff({ foo: 42, bar: 10 }, { foo: 42, bar: 10 }, { keysOnly: true }), undefined)
    })

    it('should return undefined for two object hierarchies with identical contents', () => {
      assert.deepEqual(
        diff(
          { foo: 42, bar: { bbbar: 10, bbboz: 11 } },
          { foo: 42, bar: { bbbar: 10, bbboz: 11 } },
          { keysOnly: true }
        ),
        undefined
      )
    })

    it('should return { <key>__deleted: <old value> } when the second object is missing a key', () => {
      assert.deepEqual(diff({ foo: 42, bar: 10 }, { bar: 10 }, { keysOnly: true }), { foo__deleted: 42 })
    })

    it('should return { <key>__added: <new value> } when the first object is missing a key', () => {
      assert.deepEqual(diff({ bar: 10 }, { foo: 42, bar: 10 }, { keysOnly: true }), { foo__added: 42 })
    })

    it('should return undefined for two objects with different scalar values for a key', () => {
      assert.deepEqual(diff({ foo: 42 }, { foo: 10 }, { keysOnly: true }), undefined)
    })

    it('should return undefined with a recursive diff for two objects with different values for a key', () => {
      assert.deepEqual(
        diff({ foo: 42, bar: { bbbar: 10 } }, { foo: 42, bar: { bbbar: 12 } }, { keysOnly: true }),
        undefined
      )
    })

    it('should return { <key>: <diff> } with a recursive diff when second object is missing a key and two objects with different values for a key', () => {
      assert.deepEqual(
        diff({ foo: 42, bar: { bbbar: 10, bbboz: 11 } }, { foo: 42, bar: { bbbar: 12 } }, { keysOnly: true }),
        { bar: { bbboz__deleted: 11 } }
      )
    })
  })

  describe('with arrays of scalars', () => {
    it('should return undefined for two arrays with identical contents', () => {
      assert.deepEqual(diff([10, 20, 30], [10, 20, 30], { keysOnly: true }), undefined)
    })

    it('should return undefined for two arrays when an item has been modified', () => {
      assert.deepEqual(diff([10, 20, 30], [10, 42, 30], { keysOnly: true }), undefined)
    })

    it("should return [..., ['-', <removed item>], ...] for two arrays when the second array is missing a value", () => {
      assert.deepEqual(diff([10, 20, 30], [10, 30], { keysOnly: true }), [[' '], ['-', 20], [' ']])
    })

    it("should return [..., ['+', <added item>], ...] for two arrays when the second one has an extra value", () => {
      assert.deepEqual(diff([10, 30], [10, 20, 30], { keysOnly: true }), [[' '], ['+', 20], [' ']])
    })

    it("should return [..., ['+', <added item>]] for two arrays when the second one has an extra value at the end (edge case test)", () => {
      assert.deepEqual(diff([10, 20], [10, 20, 30], { keysOnly: true }), [[' '], [' '], ['+', 30]])
    })
  })

  describe('with arrays of objects', () => {
    it('should return undefined for two arrays with identical contents', () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { foo: 20 }, { foo: 30 }], [{ foo: 10 }, { foo: 20 }, { foo: 30 }], {
          keysOnly: true
        }),
        undefined
      )
    })

    it('should return undefined for two arrays with identical, empty object contents', () => {
      assert.deepEqual(diff([{}], [{}], { keysOnly: true }), undefined)
    })

    it('should return undefined for two arrays with identical, empty array contents', () => {
      assert.deepEqual(diff([[]], [[]], { keysOnly: true }), undefined)
    })

    it('should return undefined for two arrays with identical, repeated contents', () => {
      assert.deepEqual(
        diff(
          [
            { a: 1, b: 2 },
            { a: 1, b: 2 }
          ],
          [
            { a: 1, b: 2 },
            { a: 1, b: 2 }
          ],
          { keysOnly: true }
        ),
        undefined
      )
    })

    it("should return [..., ['-', <removed item>], ...] for two arrays when the second array is missing a value", () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { bar: 20 }, { bletch: 30 }], [{ foo: 10 }, { bletch: 30 }], { keysOnly: true }),
        [[' '], ['-', { bar: 20 }], [' ']]
      )
    })

    it("should return [..., ['+', <added item>], ...] for two arrays when the second array has an extra value", () => {
      assert.deepEqual(
        diff([{ foo: 10 }, { bletch: 30 }], [{ foo: 10 }, { bar: 20 }, { bletch: 30 }], { keysOnly: true }),
        [[' '], ['+', { bar: 20 }], [' ']]
      )
    })

    it("should return [..., ['~', <diff>], ...] for two arrays when an item has been modified", () => {
      assert.deepEqual(
        diff(
          [
            { foo: 10, bar: { bbbar: 10, bbboz: 11 } },
            { foo: 20, bar: { bbbar: 50, bbboz: 25 } },
            { foo: 30, bar: { bbbar: 92, bbboz: 34 } }
          ],
          [
            { foo: 10, bar: { bbbar: 10, bbboz: 11 } },
            { foo: 21, bar: { bbbar: 50, bbboz: 25 } },
            { foo: 30, bar: { bbbar: 92, bbboz: 34 } }
          ],
          { keysOnly: true }
        ),
        undefined
      )
    })
  })
})

describe('diffString', () => {
  const readExampleFile = (file) => fs.readFileSync(path.join(__dirname, '../example', file), 'utf8')
  const a = JSON.parse(readExampleFile('a.json'))
  const b = JSON.parse(readExampleFile('b.json'))
  const big_a = JSON.parse(readExampleFile('big_a.json'))
  const big_b = JSON.parse(readExampleFile('big_b.json'))
  // The original compact examples predate the decimal precision fixtures.
  it('matches the compact examples with unchanged array values', () => {
    const left = { ...a, boz: [1, 2, 3, 4, 5, 6] }
    const right = { ...b, boz: [0, 1, 4, 5, 6, 7] }
    assert.equal(
      diffString(left, right, { color: false, keepUnchangedValues: true }),
      readExampleFile('result.jsdiff')
    )
    assert.equal(
      diffString(left, right, { color: true, keepUnchangedValues: true }),
      readExampleFile('result-colored.jsdiff')
    )
  })

  it('should produce the expected result for the example JSON files', () => {
    assert.equal(diffString(a, b, { color: false, full: true }), readExampleFile('full-result.jsdiff'))
    assert.equal(
      diffString(big_a, big_b, { color: false, maxElisions: 5 }),
      readExampleFile('big_result.jsdiff')
    )
  })

  it('should produce the expected result for the example JSON files with precision set to 1', () => {
    assert.equal(
      diffString(structuredClone(a), structuredClone(b), { color: false, full: true, precision: 1 }),
      readExampleFile('full-result-precision-1.jsdiff')
    )
  })

  it('should produce the expected colored result for the example JSON files', () => {
    assert.equal(diffString(a, b, { color: true, full: true }), readExampleFile('full-result-colored.jsdiff'))
  })

  it('return an empty string when no diff found', () => {
    assert.equal(diffString(a, a), '')
  })
})

describe('diff({ outputNewOnly: true })', () => {
  it('should return only new diffs (added)', () => {
    assert.deepEqual(diff({ foo: 42, bar: 10 }, { foo: 42, bar: 10, bbar: 5 }, { outputNewOnly: true }), {
      bbar: 5
    })
  })

  it('should return only new diffs (changed)', () => {
    assert.deepEqual(diff({ foo: 42, bar: 10 }, { foo: 13, bar: 10, bbar: 5 }, { outputNewOnly: true }), {
      foo: 13,
      bbar: 5
    })
  })

  it('should return only new diffs (deleted)', () => {
    assert.deepEqual(diff({ foo: 42, bar: 10 }, { bar: 10, bbar: 5 }, { outputNewOnly: true }), { bbar: 5 })
  })

  it('should return only old diffs - exchanged first and second json (added)', () => {
    assert.deepEqual(
      diff({ foo: 42, bar: 10, bbar: 5 }, { foo: 42, bar: 10 }, { outputNewOnly: true }),
      undefined
    )
  })

  it('should return only old diffs - exchanged first and second json (changed)', () => {
    assert.deepEqual(diff({ foo: 13, bar: 10, bbar: 5 }, { foo: 42, bar: 10 }, { outputNewOnly: true }), {
      foo: 42
    })
  })

  it('should return only old diffs - exchanged first and second json (deleted)', () => {
    assert.deepEqual(diff({ bar: 10, bbar: 5 }, { foo: 42, bar: 10 }, { outputNewOnly: true }), { foo: 42 })
  })
})

it('pairs both modified holes in a nested array (#125)', () => {
  const hole = (x, name) => ({
    depth: 11.5,
    diameter: 8,
    start: { x: 218, y: 241, z: 9 },
    end: { x, y: 241, z: -2.5 },
    plankFaceId: '0',
    name,
    type: 'PLANK'
  })
  const before = [{ holes: [hole(220, '短木销_修改'), hole(220, '短木销_修改')] }]
  const after = [{ holes: [hole(218, '短木销'), hole(218, '短木销')] }]
  const change = [
    '~',
    {
      end: { x: { __old: 220, __new: 218 } },
      name: { __old: '短木销_修改', __new: '短木销' }
    }
  ]
  assert.deepEqual(diff(before, after, {}), [['~', { holes: [change, change] }]])
})
