import React, { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import _ from 'lodash'
import Badge from '../components/Badge'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { TableSkeleton } from '../components/Skeleton'
import PlanEditorDialog from './PlanEditorDialog'
import { loadCustomers, readCustomers, updateCustomer } from '../customerCache'
import { comparePlans, formatDate, formatNumber } from '../utils/format'

const STATUS_FILTERS = ['all', 'active', 'trialing', 'past_due', 'churned']

const SORTERS = {
  name: (a, b) => a.name.localeCompare(b.name),
  company: (a, b) => a.company.localeCompare(b.company),
  plan: (a, b) => comparePlans(a.plan, b.plan) || a.company.localeCompare(b.company),
  seats: (a, b) => b.seats - a.seats,
  createdAt: (a, b) => (a.createdAt < b.createdAt ? 1 : -1),
}

function isCustomerRecord(value) {
  return Boolean(
    value &&
    typeof value === 'object' &&
    typeof value.id === 'number' &&
    typeof value.plan === 'string' &&
    typeof value.seats === 'number' &&
    typeof value.company === 'string'
  )
}

export default function CustomersPage() {
  const { api, account } = useOutletContext()
  const accountRef = useRef(account)
  accountRef.current = account
  const [loadedAccount, setLoadedAccount] = useState(account)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [status, setStatus] = useState('all')
  const [sortKey, setSortKey] = useState('company')
  const [editing, setEditing] = useState(null)

  // Apply the new account before paint so the previous list cannot flash.
  // Filters and sort stay as they are.
  if (loadedAccount !== account) {
    const cached = readCustomers(account)
    setLoadedAccount(account)
    setRows(cached || [])
    setLoading(!cached)
    setError(null)
    setEditing(null)
  }

  useEffect(() => {
    const cached = readCustomers(account)
    if (cached) {
      setRows(cached)
      setError(null)
      setLoading(false)
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    loadCustomers(account, () => api.get('/api/customers')).then((next) => {
      if (cancelled || accountRef.current !== account) return
      setRows(next)
      setLoading(false)
    }).catch((err) => {
      if (cancelled || accountRef.current !== account) return
      setError(err.message)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [api, account])

  function completeEdit(originAccount, updated) {
    if (isCustomerRecord(updated)) {
      const next = updateCustomer(originAccount, updated)
      if (originAccount === accountRef.current && next) setRows(next)
    }
    if (originAccount === accountRef.current) setEditing(null)
  }

  const visible = rows
    .filter((row) => status === 'all' || row.status === status)
    .sort(SORTERS[sortKey])

  return (
    <div className="page">
      <PageHeader
        title="Customers"
        subtitle={loading ? 'Loading…' : `${formatNumber(rows.length)} customers on this account`}
        actions={
          <div className="segmented">
            {STATUS_FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                className={`segmented__option ${status === value ? 'is-active' : ''}`}
                onClick={() => setStatus(value)}
              >
                {value === 'all' ? 'All' : value === 'past_due' ? 'Past due' : value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
        }
      />

      {error && <div className="alert alert--error">{error}</div>}

      <div className="card">
        {loading ? (
          <TableSkeleton rows={10} columns={6} />
        ) : visible.length === 0 ? (
          <EmptyState title="No customers match" body="Try a different status filter." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <SortableHeader label="Name" value="name" current={sortKey} onChange={setSortKey} />
                <SortableHeader label="Company" value="company" current={sortKey} onChange={setSortKey} />
                <SortableHeader label="Plan" value="plan" current={sortKey} onChange={setSortKey} />
                <SortableHeader label="Seats" value="seats" current={sortKey} onChange={setSortKey} align="right" />
                <th>Status</th>
                <SortableHeader label="Customer since" value="createdAt" current={sortKey} onChange={setSortKey} />
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="table__primary">{row.name}</div>
                    <div className="table__secondary">{row.email}</div>
                  </td>
                  <td>{row.company}</td>
                  <td>
                    <Badge value={row.plan} />
                  </td>
                  <td className="table__num">{formatNumber(row.seats)}</td>
                  <td>
                    <Badge value={row.status} />
                  </td>
                  <td>{formatDate(row.createdAt)}</td>
                  <td className="table__actions">
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(row)}>
                      Edit plan
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <PlanEditorDialog
          customer={editing}
          api={api}
          onClose={(updated) => completeEdit(account, updated)}
        />
      )}
    </div>
  )
}

function SortableHeader({ label, value, current, onChange, align }) {
  const active = current === value
  return (
    <th className={align === 'right' ? 'table__num' : undefined}>
      <button type="button" className={`table__sort ${active ? 'is-active' : ''}`} onClick={() => onChange(value)}>
        {label}
        {active && <span aria-hidden="true"> ↓</span>}
      </button>
    </th>
  )
}
