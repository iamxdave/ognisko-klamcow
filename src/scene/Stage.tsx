import { useEffect, useRef, useState } from 'react'
import { ForestRenderer, type SceneMode } from './renderer'
import { H, W, layout } from './sprites'

export interface StagePlayer {
  id: string
  name: string
  color: number
}

interface Props {
  players: StagePlayer[]
  turnId: string | null
  impostorId: string | null
  mode: SceneMode
  instant: boolean
  markedId?: string | null
  bubble?: { playerId: string; text: string; key: number } | null
  pickable?: boolean
  onPick?: (id: string) => void
  onEnd?: () => void
  crt?: boolean
  meId?: string | null
  hideTags?: boolean
  /** podpowiedź gracza w tej rundzie — pokazywana po najechaniu */
  peek?: Record<string, string>
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function Stage({ players, turnId, impostorId, mode, instant, markedId = null, bubble, pickable, onPick, onEnd, crt, meId, hideTags, peek }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<ForestRenderer | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)

  useEffect(() => {
    const r = new ForestRenderer(canvasRef.current!)
    rendererRef.current = r
    r.start()
    return () => r.stop()
  }, [])

  useEffect(() => {
    rendererRef.current?.setProps({
      players: players.map((p) => ({ id: p.id, color: p.color })),
      turnId,
      impostorId,
      mode,
      instant,
      hoverId: pickable || peek ? hoverId : null,
      markedId,
      onEnd,
    })
  })

  const pos = layout(players.length)
  const showTags = mode === 'idle' && !hideTags
  const peekIdx = hoverId ? players.findIndex((p) => p.id === hoverId) : -1
  const bubbleIdx = bubble ? players.findIndex((p) => p.id === bubble.playerId) : -1


  return (
    <div className={`stage${crt ? ' crt' : ''}`}>
      <div className="stage-inner">
        <canvas ref={canvasRef} className="stage-canvas" aria-label="Polana z ogniskiem i graczami" />
        <div className="stage-overlay">
          {showTags &&
            players.map((p, i) => (
              <div
                key={p.id}
                className={`tag${p.id === turnId ? ' turn' : ''}${p.id === markedId ? ' marked' : ''}${p.id === meId ? ' me' : ''}`}
                style={{ left: pct(pos[i].x, W), top: pct(pos[i].y + 2, H) }}
              >
                {p.name}
              </div>
            ))}
          {mode === 'idle' &&
            (pickable || peek) &&
            players.map((p, i) => (
              <button
                key={p.id}
                className={`pick${pickable ? ' can' : ''}`}
                aria-label={`Wskaż: ${p.name}`}
                style={{ left: pct(pos[i].x, W), top: pct(pos[i].y + 1, H) }}
                onMouseEnter={() => setHoverId(p.id)}
                onMouseLeave={() => setHoverId((h) => (h === p.id ? null : h))}
                onFocus={() => setHoverId(p.id)}
                onBlur={() => setHoverId(null)}
                onClick={() => (pickable ? onPick?.(p.id) : setHoverId(p.id))}
              />
            ))}
          {peek && hoverId && peekIdx >= 0 && mode === 'idle' && (
            <div
              className="bubble peek"
              style={{ left: `clamp(14%, ${pct(pos[peekIdx].x, W)}, 86%)`, top: pct(pos[peekIdx].y - 25, H) }}
            >
              <b>{players[peekIdx].name}:</b> {peek[hoverId] ?? 'jeszcze nic'}
            </div>
          )}
          {bubble && bubbleIdx >= 0 && mode === 'idle' && !(peek && hoverId) && (
            <div
              key={bubble.key}
              className="bubble"
              style={{
                left: `clamp(14%, ${pct(pos[bubbleIdx].x, W)}, 86%)`,
                top: pct(pos[bubbleIdx].y - 25, H),
              }}
            >
              {bubble.text}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
