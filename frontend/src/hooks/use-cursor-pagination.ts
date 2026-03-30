import { useState, useCallback } from 'react'

export function useCursorPagination<T>(
  fetchFn: (cursor?: string) => Promise<{ items: T[]; next_cursor: string | null }>
) {
  const [items, setItems] = useState<T[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)

  const loadInitial = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchFn(undefined)
      setItems(res.items)
      setCursor(res.next_cursor)
      setHasMore(res.next_cursor !== null)
    } finally { setLoading(false) }
  }, [fetchFn])

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || !cursor) return
    setLoading(true)
    try {
      const res = await fetchFn(cursor)
      setItems((prev) => [...prev, ...res.items])
      setCursor(res.next_cursor)
      setHasMore(res.next_cursor !== null)
    } finally { setLoading(false) }
  }, [fetchFn, cursor, hasMore, loading])

  return { items, hasMore, loading, loadInitial, loadMore }
}
