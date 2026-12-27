import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useTableUrlState, type NavigateFn } from './use-table-url-state'

it('reads configured pagination and filters, retaining unrelated search parameters on edits', () => {
  const search = { page: 3, pageSize: 20, name: 'Clinic', locations: ['West'], tab: 'visits' }
  const navigate = vi.fn<NavigateFn>()
  const { result } = renderHook(() => useTableUrlState({
    search,
    navigate,
    columnFilters: [
      { columnId: 'name', searchKey: 'name', type: 'string' },
      { columnId: 'location', searchKey: 'locations', type: 'array' },
    ],
  }))

  expect(result.current.pagination).toEqual({ pageIndex: 2, pageSize: 20 })
  expect(result.current.columnFilters).toEqual([
    { id: 'name', value: 'Clinic' },
    { id: 'location', value: ['West'] },
  ])
  act(() => result.current.onColumnFiltersChange([{ id: 'location', value: ['East'] }]))
  const update = navigate.mock.calls[0][0].search
  expect(typeof update === 'function' && update(search)).toEqual({
    page: undefined, pageSize: 20, name: undefined, locations: ['East'], tab: 'visits',
  })
})
