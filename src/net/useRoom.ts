import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action } from '../game/types'
import { loadSkin } from '../game/storage'
import type { ClientMsg, RoomView, ServerMsg } from './protocol'

export const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL ??
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'ws://localhost:8787' : '')

export type NetStatus = 'connecting' | 'open' | 'reconnecting' | 'closed'

const CLIENT_KEY = 'ognisko-klamcow:client'

export function getClientId(): string {
  let id = localStorage.getItem(CLIENT_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(CLIENT_KEY, id)
  }
  return id
}

export function useRoom(code: string, name: string) {
  const [view, setView] = useState<RoomView | null>(null)
  const [status, setStatus] = useState<NetStatus>('connecting')
  const [error, setError] = useState<{ message: string; fatal: boolean } | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const nameRef = useRef(name)

  useEffect(() => {
    let stopped = false
    let retry = 0
    let timer: number | undefined
    let ping: number | undefined

    const connect = () => {
      setStatus(retry ? 'reconnecting' : 'connecting')
      const ws = new WebSocket(`${SERVER_URL}/room/${code}`)
      wsRef.current = ws
      ws.onopen = () => {
        retry = 0
        setStatus('open')
        const hello: ClientMsg = { t: 'hello', clientId: getClientId(), name: nameRef.current, skin: loadSkin() }
        ws.send(JSON.stringify(hello))
        ping = window.setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 25000)
      }
      ws.onmessage = (e) => {
        if (e.data === 'pong') return
        let msg: ServerMsg
        try {
          msg = JSON.parse(e.data)
        } catch {
          return
        }
        if (msg.t === 'state') {
          const { t: _t, ...rest } = msg
          setView(rest)
        } else if (msg.t === 'error') {
          setError({ message: msg.message, fatal: !!msg.fatal })
          if (msg.fatal) {
            stopped = true
            setStatus('closed')
          }
        }
      }
      ws.onclose = () => {
        window.clearInterval(ping)
        if (stopped) return
        setStatus('reconnecting')
        timer = window.setTimeout(connect, Math.min(8000, 400 * 2 ** retry++))
      }
    }

    // telefon wrócił z tła — połącz od razu
    const wake = () => {
      const rs = wsRef.current?.readyState ?? WebSocket.CLOSED
      if (document.visibilityState === 'visible' && rs > WebSocket.OPEN && !stopped) {
        window.clearTimeout(timer)
        window.clearInterval(ping)
        const old = wsRef.current
        if (old) {
          old.onclose = null
          old.close()
        }
        retry = 0
        connect()
      }
    }
    document.addEventListener('visibilitychange', wake)
    connect()
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', wake)
      window.clearTimeout(timer)
      window.clearInterval(ping)
      wsRef.current?.close()
    }
  }, [code])

  const act = useCallback((action: Action) => {
    const ws = wsRef.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'action', action } satisfies ClientMsg))
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return { view, status, error, act, clearError }
}
