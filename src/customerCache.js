// Account-scoped customer lists shared by the Customers and Overview screens.
// A revision stops a slow GET from overwriting a newer list or a saved edit.

const entries = new Map()
const inflight = new Map()

function entryFor(account) {
  let entry = entries.get(account)
  if (!entry) {
    entry = { rev: 0, rows: null, pending: null }
    entries.set(account, entry)
  }
  return entry
}

export function readCustomers(account) {
  const entry = entries.get(account)
  return entry && entry.rows ? entry.rows : null
}

export function startRead(account) {
  return entryFor(account).rev
}

export function commitRead(account, rev, rows) {
  const entry = entryFor(account)
  if (entry.rows && entry.rev !== rev) return entry.rows
  let next = rows
  if (entry.pending) {
    next = rows.map((row) => entry.pending[row.id] || row)
  }
  entry.rows = next
  entry.pending = null
  return next
}

export function loadCustomers(account, fetcher) {
  const cached = readCustomers(account)
  if (cached) return Promise.resolve(cached)
  const pending = inflight.get(account)
  if (pending) return pending
  const rev = startRead(account)
  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      if (inflight.get(account) === promise) inflight.delete(account)
      return commitRead(account, rev, data)
    })
    .catch((error) => {
      if (inflight.get(account) === promise) inflight.delete(account)
      throw error
    })
  inflight.set(account, promise)
  return promise
}

export function updateCustomer(account, customer) {
  const entry = entryFor(account)
  entry.rev += 1
  if (entry.rows) {
    entry.rows = entry.rows.map((row) => (row.id === customer.id ? customer : row))
    entry.pending = null
  } else {
    entry.pending = { ...(entry.pending || {}), [customer.id]: customer }
  }
  return entry.rows
}
