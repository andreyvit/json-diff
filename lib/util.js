const extendedTypeOf = function (obj) {
  const result = typeof obj
  if (obj == null) {
    return 'null'
  } else if (Array.isArray(obj)) {
    return 'array'
  } else if (result === 'object' && obj instanceof Date) {
    return 'date'
  } else {
    return result
  }
}

function setOwn (obj, key, value) {
  if (key === '__proto__') {
    Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true })
  } else {
    obj[key] = value
  }
}

function roundObj (data, precision) {
  if (Array.isArray(data)) return data.map(value => roundObj(value, precision))
  if (data === null || data instanceof Date) return data
  if (typeof data === 'object') {
    const keys = Object.keys(data)
    if (!keys.length) return data
    const copy = Object.create(Object.getPrototypeOf(data))
    for (const key of keys) {
      setOwn(copy, key, roundObj(data[key], precision))
    }
    return copy
  }
  if (precision !== undefined && Number.isFinite(data) && !Number.isInteger(data)) return +data.toFixed(precision)
  return data
}

module.exports = { extendedTypeOf, roundObj, setOwn }
