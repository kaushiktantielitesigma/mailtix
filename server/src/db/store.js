import { createId } from './ids.js'

/**
 * One document API for every Mailtix collection.
 * Tests use the in-memory driver. The live server uses Cloud Firestore.
 * Controllers keep the same calls they used with Mongo (find, updateOne, $set, $inc).
 */

let driver = null

export function useMemory() {
  driver = { kind: 'memory', cols: new Map() }
}

export function useFirestore(db) {
  driver = { kind: 'firestore', db }
}

export function resetMemory() {
  if (driver?.kind === 'memory') driver.cols.clear()
}

function column(name) {
  if (!driver) throw new Error('Database is not connected')
  if (driver.kind === 'memory') {
    if (!driver.cols.has(name)) driver.cols.set(name, new Map())
    return driver.cols.get(name)
  }
  return driver.db.collection(name)
}

const isOperator = (value) =>
  value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value) &&
  Object.keys(value).some((key) => key.startsWith('$'))

function same(a, b) {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (a == null && b == null) return true
  return String(a) === String(b)
}

function matches(doc, filter) {
  if (!filter) return true
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!cond.some((part) => matches(doc, part))) return false
      continue
    }
    if (key === '$and') {
      if (!cond.every((part) => matches(doc, part))) return false
      continue
    }
    const value = doc[key]
    if (cond instanceof RegExp) {
      if (!cond.test(String(value ?? ''))) return false
      continue
    }
    if (isOperator(cond)) {
      if ('$gt' in cond && !(value > cond.$gt)) return false
      if ('$gte' in cond && !(value >= cond.$gte)) return false
      if ('$lt' in cond && !(value < cond.$lt)) return false
      if ('$lte' in cond && !(value <= cond.$lte)) return false
      if ('$ne' in cond && same(value, cond.$ne)) return false
      if ('$in' in cond && !cond.$in.some((item) => same(value, item))) return false
      if ('$nin' in cond && cond.$nin.some((item) => same(value, item))) return false
      continue
    }
    if (!same(value, cond)) return false
  }
  return true
}

function applyUpdate(doc, update) {
  const next = { ...doc, updatedAt: new Date() }
  const set = update.$set || (!update.$inc && !update.$set ? update : null)
  if (set) Object.assign(next, set)
  if (update.$inc) {
    for (const [key, by] of Object.entries(update.$inc)) next[key] = (next[key] || 0) + by
  }
  return next
}

function project(doc, spec) {
  if (!spec) return { ...doc }
  const parts = String(spec).split(/\s+/).filter(Boolean)
  const include = parts.filter((part) => !part.startsWith('-') && part !== '_id')
  const exclude = parts.filter((part) => part.startsWith('-')).map((part) => part.slice(1))
  const out = {}
  if (include.length) {
    if (!exclude.includes('_id')) out._id = doc._id
    for (const key of include) out[key] = doc[key]
  } else {
    Object.assign(out, doc)
    for (const key of exclude) delete out[key]
  }
  return out
}

function compare(sort) {
  const keys = Object.entries(sort || {})
  return (a, b) => {
    for (const [key, dir] of keys) {
      const av = a[key] ?? null
      const bv = b[key] ?? null
      if (av == null && bv == null) continue
      if (av == null) return 1
      if (bv == null) return -1
      if (av > bv) return dir < 0 ? -1 : 1
      if (av < bv) return dir < 0 ? 1 : -1
    }
    return 0
  }
}

function clean(value) {
  if (value instanceof Date || value == null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(clean)
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue
    out[key] = clean(item)
  }
  return out
}

function revive(data) {
  const out = { ...data }
  for (const [key, value] of Object.entries(out)) {
    if (value && typeof value.toDate === 'function') out[key] = value.toDate()
    else if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) out[key] = revive(value)
  }
  return out
}

class Doc {
  constructor(model, data) {
    Object.assign(this, data)
    Object.defineProperty(this, '_model', { value: model, enumerable: false })
  }

  async save() {
    // A query may have loaded only some fields. Merge so the rest of the account is kept.
    const current = (await this._model._get(this._id)) || {}
    const data = { ...current, ...this }
    await this._model.replace(this._id, data)
    return this
  }
}

class Query {
  constructor(model, filter, { one = false } = {}) {
    this.model = model
    this.filter = filter
    this.one = one
    this._sort = null
    this._limit = null
    this._skip = 0
    this._select = null
    this._lean = false
  }

  sort(spec) { this._sort = spec; return this }
  limit(n) { this._limit = n; return this }
  skip(n) { this._skip = n; return this }
  select(spec) { this._select = spec; return this }
  lean() { this._lean = true; return this }

  then(resolve, reject) {
    return this.exec().then(resolve, reject)
  }

  async exec() {
    let rows = await this.model._matching(this.filter)
    if (this._sort) rows.sort(compare(this._sort))
    if (this._skip) rows = rows.slice(this._skip)
    if (this._limit != null) rows = rows.slice(0, this._limit)
    rows = rows.map((row) => project(row, this._select))
    if (this.one) {
      const row = rows[0]
      if (!row) return null
      return this._lean ? row : new Doc(this.model, row)
    }
    return this._lean ? rows : rows.map((row) => new Doc(this.model, row))
  }
}

export function collection(name, { defaults, unique = [] } = {}) {
  return new Model(name, defaults, unique)
}

class Model {
  constructor(name, defaults, unique) {
    this.name = name
    this.defaults = defaults
    this.unique = unique
  }

  _bag() {
    return column(this.name)
  }

  async _all() {
    if (driver.kind === 'memory') return [...this._bag().values()].map((row) => ({ ...row }))
    const snap = await this._bag().get()
    return snap.docs.map((doc) => revive({ _id: doc.id, ...doc.data() }))
  }

  async _matching(filter) {
    if (filter && filter._id && !isOperator(filter._id)) {
      const one = await this._get(String(filter._id))
      return one && matches(one, filter) ? [one] : []
    }
    const entries = Object.entries(filter || {})
    const emptyIn = entries.find(([, value]) => isOperator(value) && Array.isArray(value.$in) && value.$in.length === 0)
    if (emptyIn) return []
    if (driver.kind === 'firestore') {
      const equality = entries.find(([key, value]) => key !== '$or' && key !== '$and' && !isOperator(value) && !(value instanceof RegExp))
      const membership = entries.find(([, value]) => isOperator(value) && Array.isArray(value.$in) && value.$in.length <= 30)
      let query = null
      if (equality) query = this._bag().where(equality[0], '==', equality[1])
      else if (membership) query = this._bag().where(membership[0], 'in', membership[1].$in)
      if (query) {
        const snap = await query.limit(5000).get()
        return snap.docs.map((doc) => revive({ _id: doc.id, ...doc.data() })).filter((row) => matches(row, filter))
      }
    }
    const rows = await this._all()
    return rows.filter((row) => matches(row, filter))
  }

  async _get(id) {
    if (driver.kind === 'memory') {
      const row = this._bag().get(id)
      return row ? { ...row } : null
    }
    const snap = await this._bag().doc(id).get()
    return snap.exists ? revive({ _id: snap.id, ...snap.data() }) : null
  }

  async _put(id, data) {
    const stored = clean(data)
    delete stored._id
    if (driver.kind === 'memory') {
      this._bag().set(id, { _id: id, ...stored })
      return
    }
    await this._bag().doc(id).set(stored)
  }

  async replace(id, data) {
    await this._put(id, data)
  }

  async _assertUnique(data, ignoreId) {
    for (const field of this.unique) {
      if (data[field] == null) continue
      const found = (await this._matching({ [field]: data[field] })).find((row) => row._id !== ignoreId)
      if (found) {
        const err = new Error(`${this.name}.${field} already exists`)
        err.code = 11000
        throw err
      }
    }
  }

  async create(input) {
    const base = typeof this.defaults === 'function' ? this.defaults() : { ...(this.defaults || {}) }
    const data = { ...base, ...input, createdAt: new Date(), updatedAt: new Date() }
    await this._assertUnique(data)
    const id = createId()
    await this._put(id, data)
    return new Doc(this, { _id: id, ...data })
  }

  async insertMany(rows) {
    const created = []
    for (const row of rows) created.push(await this.create(row))
    return created
  }

  find(filter = {}) {
    return new Query(this, filter)
  }

  findOne(filter = {}) {
    return new Query(this, filter, { one: true })
  }

  findById(id) {
    return new Query(this, { _id: String(id || '') }, { one: true })
  }

  async findByIdAndUpdate(id, update, options = {}) {
    const result = await this.updateOne({ _id: String(id) }, update.$set || update.$inc ? update : { $set: update })
    if (!result.matchedCount) return null
    if (options.new === false) return { _id: String(id) }
    return this.findById(id)
  }

  async exists(filter) {
    const row = await this.findOne(filter).lean()
    return row ? { _id: row._id } : null
  }

  async updateOne(filter, update) {
    const rows = await this._matching(filter)
    if (!rows.length) return { matchedCount: 0, modifiedCount: 0 }
    const next = applyUpdate(rows[0], update)
    await this._put(rows[0]._id, next)
    return { matchedCount: 1, modifiedCount: 1 }
  }

  async updateMany(filter, update) {
    const rows = await this._matching(filter)
    for (const row of rows) await this._put(row._id, applyUpdate(row, update))
    return { matchedCount: rows.length, modifiedCount: rows.length }
  }

  async deleteOne(filter) {
    const rows = await this._matching(filter)
    if (!rows.length) return { deletedCount: 0 }
    await this._delete(rows[0]._id)
    return { deletedCount: 1 }
  }

  async findOneAndDelete(filter) {
    const rows = await this._matching(filter)
    if (!rows.length) return null
    await this._delete(rows[0]._id)
    return rows[0]
  }

  async deleteMany(filter = {}) {
    const rows = await this._matching(filter)
    for (const row of rows) await this._delete(row._id)
    return { deletedCount: rows.length }
  }

  async _delete(id) {
    if (driver.kind === 'memory') this._bag().delete(id)
    else await this._bag().doc(id).delete()
  }

  async countDocuments(filter = {}) {
    return (await this._matching(filter)).length
  }
}
