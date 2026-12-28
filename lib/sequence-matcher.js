// Adapted from Python's difflib via @ewoudenberg/difflib. See THIRD-PARTY-LICENSES.
class SequenceMatcher {
  constructor (a, b, autojunk = true) {
    this.a = a
    this.b = b
    this.autojunk = autojunk
  }

  getOpcodes () {
    const { a, b } = this
    const positions = new Map()
    for (let j = 0; j < b.length; j++) {
      const indices = positions.get(b[j])
      if (indices) indices.push(j)
      else positions.set(b[j], [j])
    }
    // Popular values may extend a match, but cannot start one.
    if (this.autojunk && b.length >= 200) {
      const limit = Math.floor(b.length / 100) + 1
      for (const [value, indices] of positions) {
        if (indices.length > limit) positions.delete(value)
      }
    }

    // Each diagonal tracks a run of equal pairs. A gap of one row between
    // searches prevents a run from crossing a subproblem boundary.
    const rows = new Float64Array(a.length + b.length)
    const lengths = new Uint32Array(rows.length)
    let row = 0
    const pending = [[0, a.length, 0, b.length]]
    const blocks = []
    while (pending.length) {
      const [alo, ahi, blo, bhi] = pending.pop()
      let x = alo
      let y = blo
      let size = 0
      row++
      for (let i = alo; i < ahi; i++) {
        row++
        const indices = positions.get(a[i])
        if (!indices) continue
        for (const j of indices) {
          if (j < blo) continue
          if (j >= bhi) break
          const d = j - i + a.length
          const n = rows[d] === row - 1 ? lengths[d] + 1 : 1
          rows[d] = row
          lengths[d] = n
          // Keep the earliest match in a, then in b, on ties.
          if (n > size) {
            x = i - n + 1
            y = j - n + 1
            size = n
          }
        }
      }
      while (x > alo && y > blo && a[x - 1] === b[y - 1]) {
        x--
        y--
        size++
      }
      while (x + size < ahi && y + size < bhi && a[x + size] === b[y + size]) size++
      if (!size) continue
      blocks.push([x, y, size])
      if (alo < x && blo < y) pending.push([alo, x, blo, y])
      if (x + size < ahi && y + size < bhi) pending.push([x + size, ahi, y + size, bhi])
    }

    blocks.sort((left, right) => left[0] - right[0])
    blocks.push([a.length, b.length, 0])
    const ops = []
    let i = 0
    let j = 0
    for (const [x, y, size] of blocks) {
      if (i < x || j < y) {
        const tag = i === x ? 'insert' : j === y ? 'delete' : 'replace'
        ops.push([tag, i, x, j, y])
      }
      i = x + size
      j = y + size
      if (!size) break
      const last = ops[ops.length - 1]
      if (last && last[0] === 'equal') {
        last[2] = i
        last[4] = j
      } else {
        ops.push(['equal', x, i, y, j])
      }
    }
    return ops
  }
}

module.exports = { SequenceMatcher }
