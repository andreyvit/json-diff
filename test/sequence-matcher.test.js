const { test } = require('node:test')
const assert = require('node:assert/strict')
const { SequenceMatcher } = require('../lib/sequence-matcher')

test('ties prefer the earliest match in the first sequence, then the second', () => {
  assert.deepEqual(new SequenceMatcher(['a', 'b'], ['b', 'a', 'a']).getOpcodes(), [
    ['insert', 0, 0, 0, 1],
    ['equal', 0, 1, 1, 2],
    ['replace', 1, 2, 2, 3]
  ])
})

test('autojunk filters popular anchors at 200 items but still extends matches', () => {
  const b = [1, ...Array(199).fill(0)]
  assert.deepEqual(new SequenceMatcher([0], b).getOpcodes(), [['replace', 0, 1, 0, 200]])
  assert.deepEqual(new SequenceMatcher([1, 0], b).getOpcodes()[0], ['equal', 0, 2, 0, 2])
  for (const matcher of [new SequenceMatcher([0], b.slice(0, 199)), new SequenceMatcher([0], b, false)]) {
    assert.deepEqual(matcher.getOpcodes()[1], ['equal', 0, 1, 1, 2])
  }
})
