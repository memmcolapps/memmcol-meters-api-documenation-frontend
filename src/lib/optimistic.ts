import type { QueryClient, QueryKey } from '@tanstack/react-query'

type ListData = {
  items: Array<{ id: string }>
  pagination?: { total?: number }
}

function isListData(data: unknown): data is ListData {
  return (
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as ListData).items)
  )
}

/**
 * Change one row in every cached list under `listKey` right away, before the
 * server answers, so a status change or delete feels instant. Pass `null` as
 * the patch to remove the row. Returns a function that puts every list back
 * exactly as it was; call it if the request fails.
 */
export async function patchCachedListItem(
  queryClient: QueryClient,
  listKey: QueryKey,
  id: string,
  patch: Record<string, unknown> | null,
) {
  // Stop in-flight list fetches so a stale response can't overwrite the change.
  await queryClient.cancelQueries({ queryKey: listKey })
  const snapshots = queryClient.getQueriesData<unknown>({ queryKey: listKey })

  queryClient.setQueriesData({ queryKey: listKey }, (data: unknown) => {
    if (!isListData(data)) return data
    if (!data.items.some((item) => item.id === id)) return data

    if (patch === null) {
      return {
        ...data,
        items: data.items.filter((item) => item.id !== id),
        pagination:
          data.pagination && typeof data.pagination.total === 'number'
            ? { ...data.pagination, total: Math.max(0, data.pagination.total - 1) }
            : data.pagination,
      }
    }

    return {
      ...data,
      items: data.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }
  })

  return () => {
    for (const [key, data] of snapshots) queryClient.setQueryData(key, data)
  }
}
