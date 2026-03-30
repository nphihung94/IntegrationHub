import { useEffect, useRef, useState } from 'react'
import { logService } from '@/services/log-service'
import type { ExecutionLog } from '@/types/api-types'

const BASE_URL = (import.meta.env.VITE_API_URL as string) ?? ''
const MAX_RETRIES = 10

export function useSSELogStream(enabled: boolean) {
  const [logs, setLogs] = useState<ExecutionLog[]>([])
  const [connected, setConnected] = useState(false)
  const esRef = useRef<EventSource | null>(null)
  const retryRef = useRef(0)
  const cancelRef = useRef(false)

  useEffect(() => {
    if (!enabled) return
    cancelRef.current = false

    async function connect() {
      if (cancelRef.current) return
      try {
        const { ticket } = await logService.getStreamTicket()
        if (cancelRef.current) return
        const es = new EventSource(`${BASE_URL}/api/v1/logs/stream?ticket=${ticket}`)
        esRef.current = es
        setConnected(true)
        retryRef.current = 0
        es.addEventListener('execution_log', (e) => {
          try {
            const log = JSON.parse(e.data) as ExecutionLog
            setLogs((prev) => [log, ...prev].slice(0, 200))
          } catch { /* ignore parse errors */ }
        })
        es.onerror = () => {
          es.close()
          setConnected(false)
          if (!cancelRef.current && retryRef.current < MAX_RETRIES) {
            const delay = Math.min(1000 * 2 ** retryRef.current, 30000)
            retryRef.current++
            setTimeout(connect, delay)
          }
        }
      } catch {
        if (!cancelRef.current && retryRef.current < MAX_RETRIES) {
          retryRef.current++
          setTimeout(connect, 2000)
        }
      }
    }

    connect()
    return () => {
      cancelRef.current = true
      esRef.current?.close()
      setConnected(false)
    }
  }, [enabled])

  return { logs, connected }
}
