const { SequenceMatcher } = require('./sequence-matcher')
const { extendedTypeOf, prepareObj, renderKeys, setOwn } = require('./util')

class JsonDiff {
  constructor (options) {
    options = { ...options }
    options.outputKeys = options.outputKeys || []
    options.excludeKeys = options.excludeKeys || []
    this.options = options
  }

  isScalar (obj) {
    return typeof obj !== 'object' || obj === null
  }

  objectDiff (obj1, obj2) {
    const { excludeKeys, outputKeys, outputNewOnly, full } = this.options
    const keys = Object.keys(obj1).filter(key => !excludeKeys.includes(key))
    const result = {}
    let score = 0
    let equal = true

    if (!outputNewOnly) {
      for (const key of keys) {
        if (!Object.hasOwn(obj2, key)) {
          setOwn(result, key + '__deleted', obj1[key])
          score -= 30
          equal = false
        }
      }
    }
    for (const key of Object.keys(obj2)) {
      if (!Object.hasOwn(obj1, key) && !excludeKeys.includes(key)) {
        setOwn(result, outputNewOnly ? key : key + '__added', obj2[key])
        score -= 30
        equal = false
      }
    }
    // Keep the display order (including omitted keys) out of the raw JSON.
    const order = this.options.showElisionsForObjects && !full ? { ...result } : null
    for (const key of keys) {
      if (!Object.hasOwn(obj2, key)) continue
      if (order) setOwn(order, key, true)
      const change = this.diff(obj1[key], obj2[key])
      // Preserve rounding order for fuzzy-match ties.
      score += 20
      score += Math.min(20, Math.max(-10, change.score / 5))
      if (!change.equal) {
        setOwn(result, key, change.result)
        equal = false
      } else if (full || outputKeys.includes(key)) {
        setOwn(result, key, obj1[key])
      }
    }

    if (equal) {
      score = 100 * Math.max(Object.keys(obj1).length, 0.5)
      return { score, result: full ? result : undefined, equal }
    }

    // Excluded context never participates in comparison or matching.
    const source = outputNewOnly ? obj2 : obj1
    for (const key of outputKeys) {
      if (excludeKeys.includes(key) && Object.hasOwn(source, key) && !Object.hasOwn(result, key)) {
        setOwn(result, key, source[key])
      }
    }
    if (order) {
      Object.defineProperty(result, renderKeys, { value: Object.keys({ ...order, ...result }) })
    }
    return { score: Math.max(0, score), result, equal }
  }

  findMatchingObject (item, index, originals, sameKey) {
    const type = extendedTypeOf(item)
    const same = originals.get(sameKey)
    let sameChange
    if (same && type === extendedTypeOf(same.item)) {
      sameChange = this.diff(item, same.item)
      if (sameChange.equal) return { key: sameKey, score: sameChange.score }
    }

    let bestMatch = null
    for (const [key, candidate] of originals) {
      if (type !== extendedTypeOf(candidate.item)) continue
      const { score } = key === sameKey ? sameChange : this.diff(item, candidate.item)
      const indexDistance = Math.abs(candidate.index - index)
      if (!bestMatch || score > bestMatch.score ||
          (score === bestMatch.score && indexDistance < bestMatch.indexDistance)) {
        bestMatch = { score, key, indexDistance }
      }
    }
    return bestMatch
  }

  scalarize (array, originals, nextKey, fuzzyOriginals, firstSequence) {
    const fuzzyMatches = []
    if (fuzzyOriginals) {
      const keyScores = new Map()
      for (let index = 0; index < array.length; index++) {
        const item = array[index]
        if (this.isScalar(item)) continue
        const match = this.findMatchingObject(item, index, fuzzyOriginals, firstSequence[index])
        if (match && (!keyScores.has(match.key) || match.score > keyScores.get(match.key).score)) {
          keyScores.set(match.key, { score: match.score, index })
        }
      }
      for (const [key, match] of keyScores) fuzzyMatches[match.index] = key
    }

    return array.map((item, index) => {
      if (this.isScalar(item)) return item
      const key = fuzzyMatches[index] || nextKey()
      originals.set(key, { item, index })
      return key
    })
  }

  descalarize (item, originals) {
    return originals.has(item) ? originals.get(item).item : item
  }

  equalScalarArrays (a, b) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i] || !this.isScalar(a[i])) return false
    }
    return true
  }

  arrayDiff (obj1, obj2) {
    if (this.equalScalarArrays(obj1, obj2)) {
      return { score: Number.MAX_SAFE_INTEGER, result: this.options.full ? obj1 : undefined, equal: true }
    }

    // Unique tokens cannot collide with input strings. Keep their old sort order.
    let next = 1
    const nextKey = () => {
      const label = '__$!SCALAR' + next++
      return { toString: () => label }
    }
    const originals1 = new Map()
    const originals2 = new Map()
    const seq1 = this.scalarize(obj1, originals1, nextKey)
    const seq2 = this.scalarize(obj2, originals2, nextKey, originals1, seq1)

    if (this.options.sort) {
      seq1.sort()
      seq2.sort()
    }
    const opcodes = new SequenceMatcher(seq1, seq2).getOpcodes()

    let result = []
    let score = 0
    let equal = true

    for (const [op, i1, i2, j1, j2] of opcodes) {
      let i, j
      let asc, end
      let asc1, end1
      let asc2, end2
      if (!(op === 'equal' || (this.options.keysOnly && op === 'replace'))) {
        equal = false
      }

      switch (op) {
        case 'equal':
          for (
            i = i1, end = i2, asc = i1 <= end;
            asc ? i < end : i > end;
            asc ? i++ : i--
          ) {
            const item = seq1[i]
            if (originals1.has(item)) {
              if (!originals2.has(item)) {
                throw new Error(
                  `internal bug: isScalarized(item, originals1) != isScalarized(item, originals2) for item ${JSON.stringify(
                    item
                  )}`
                )
              }
              const item1 = this.descalarize(item, originals1)
              const item2 = this.descalarize(item, originals2)
              const change = this.diff(item1, item2)
              if (!change.equal) {
                result.push(['~', change.result])
                equal = false
              } else {
                if (this.options.full || this.options.keepUnchangedValues) {
                  result.push([' ', item1])
                } else {
                  result.push([' '])
                }
              }
            } else {
              if (this.options.full || this.options.keepUnchangedValues) {
                result.push([' ', item])
              } else {
                result.push([' '])
              }
            }
            score += 10
          }
          break
        case 'delete':
          for (
            i = i1, end1 = i2, asc1 = i1 <= end1;
            asc1 ? i < end1 : i > end1;
            asc1 ? i++ : i--
          ) {
            result.push(['-', this.descalarize(seq1[i], originals1)])
            score -= 5
          }
          break
        case 'insert':
          for (
            j = j1, end2 = j2, asc2 = j1 <= end2;
            asc2 ? j < end2 : j > end2;
            asc2 ? j++ : j--
          ) {
            result.push(['+', this.descalarize(seq2[j], originals2)])
            score -= 5
          }
          break
        case 'replace':
          if (!this.options.keysOnly) {
            let asc3, end3
            let asc4, end4
            for (
              i = i1, end3 = i2, asc3 = i1 <= end3;
              asc3 ? i < end3 : i > end3;
              asc3 ? i++ : i--
            ) {
              result.push(['-', this.descalarize(seq1[i], originals1)])
              score -= 5
            }
            for (
              j = j1, end4 = j2, asc4 = j1 <= end4;
              asc4 ? j < end4 : j > end4;
              asc4 ? j++ : j--
            ) {
              result.push(['+', this.descalarize(seq2[j], originals2)])
              score -= 5
            }
          } else {
            let asc5, end5
            for (
              i = i1, end5 = i2, asc5 = i1 <= end5;
              asc5 ? i < end5 : i > end5;
              asc5 ? i++ : i--
            ) {
              const change = this.diff(
                this.descalarize(seq1[i], originals1),
                this.descalarize(seq2[i - i1 + j1], originals2)
              )
              if (!change.equal) {
                result.push(['~', change.result])
                equal = false
              } else {
                result.push([' '])
              }
            }
          }
          break
      }
    }

    if (equal || opcodes.length === 0) {
      if (!this.options.full) {
        result = undefined
      } else {
        result = obj1
      }
      score = Number.MAX_SAFE_INTEGER
    } else {
      score = Math.max(0, score)
    }

    return { score, result, equal }
  }

  diff (obj1, obj2) {
    const type1 = extendedTypeOf(obj1)
    const type2 = extendedTypeOf(obj2)

    if (type1 === type2) {
      switch (type1) {
        case 'object':
          return this.objectDiff(obj1, obj2)

        case 'array':
          return this.arrayDiff(obj1, obj2)
      }
    }

    // Compare primitives or complex objects of different types
    let score = 100
    let result = obj1
    let equal
    if (!this.options.keysOnly) {
      if (type1 === 'date' && type2 === 'date') {
        equal = obj1.getTime() === obj2.getTime()
      } else {
        equal = obj1 === obj2
      }
      if (!equal) {
        score = 0

        if (this.options.outputNewOnly) {
          result = obj2
        } else {
          result = { __old: obj1, __new: obj2 }
        }
      } else if (!this.options.full) {
        result = undefined
      }
    } else {
      equal = true
      result = undefined
    }

    return { score, result, equal }
  }
}

function diffWithMeta (obj1, obj2, options) {
  options = options || {}
  const { precision, treatUndefinedAsMissing } = options
  if (precision !== undefined || treatUndefinedAsMissing) {
    obj1 = prepareObj(obj1, precision, treatUndefinedAsMissing)
    obj2 = prepareObj(obj2, precision, treatUndefinedAsMissing)
  }
  return new JsonDiff(options).diff(obj1, obj2)
}

module.exports = { diffWithMeta }
