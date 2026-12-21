import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { patchCachedListItem } from './optimistic'

type Row = { id: string; status: string }
type List = { items: Row[]; pagination: { total: number } }

function setup() {
  const queryClient = new QueryClient()
  const page1: List = {
    items: [
      { id: 'a', status: 'ACTIVE' },
      { id: 'b', status: 'ACTIVE' },
    ],
    pagination: { total: 2 },
  }
  const filtered: List = { items: [{ id: 'b', status: 'ACTIVE' }], pagination: { total: 1 } }
  queryClient.setQueryData(['things', 'list', { page: 1 }], page1)
  queryClient.setQueryData(['things', 'list', { search: 'b' }], filtered)
  queryClient.setQueryData(['things', 'detail', 'b'], { id: 'b', status: 'ACTIVE' })
  const read = (key: unknown[]) => queryClient.getQueryData<List>(key)
  return { queryClient, read }
}

describe('patchCachedListItem', () => {
  it('updates the row in every cached list', async () => {
    const { queryClient, read } = setup()

    await patchCachedListItem(queryClient, ['things', 'list'], 'b', { status: 'INACTIVE' })

    expect(read(['things', 'list', { page: 1 }])?.items[1].status).toBe('INACTIVE')
    expect(read(['things', 'list', { search: 'b' }])?.items[0].status).toBe('INACTIVE')
    expect(read(['things', 'list', { page: 1 }])?.items[0].status).toBe('ACTIVE')
  })

  it('removes a deleted row and lowers the total', async () => {
    const { queryClient, read } = setup()

    await patchCachedListItem(queryClient, ['things', 'list'], 'a', null)

    const list = read(['things', 'list', { page: 1 }])
    expect(list?.items.map((row) => row.id)).toEqual(['b'])
    expect(list?.pagination.total).toBe(1)
    // A list that never held the row keeps its total.
    expect(read(['things', 'list', { search: 'b' }])?.pagination.total).toBe(1)
  })

  it('puts every list back exactly when the server refuses', async () => {
    const { queryClient, read } = setup()
    const before = read(['things', 'list', { page: 1 }])

    const rollback = await patchCachedListItem(queryClient, ['things', 'list'], 'a', null)
    rollback()

    expect(read(['things', 'list', { page: 1 }])).toEqual(before)
  })

  it('leaves data outside the list key alone', async () => {
    const { queryClient } = setup()

    await patchCachedListItem(queryClient, ['things', 'list'], 'b', { status: 'INACTIVE' })

    expect(queryClient.getQueryData(['things', 'detail', 'b'])).toEqual({ id: 'b', status: 'ACTIVE' })
  })
})
