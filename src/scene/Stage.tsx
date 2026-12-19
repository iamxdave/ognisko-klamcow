import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ForestRenderer, type SceneMode } from './renderer'
import { H, W, layout } from './sprites'
import { L } from '../i18n'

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
  /** tej postaci nie można wskazać (np. głosujący nie głosuje na siebie) */
  pickExclude?: string | null
  /** w trakcie gry: najechana postać odwraca się do gracza */
  interactive?: boolean
  onPick?: (id: string) => void
  onEnd?: () => void
  crt?: boolean
  meId?: string | null
  hideTags?: boolean
  /** podpowiedź gracza w tej rundzie — pokazywana po najechaniu */
  peek?: Record<string, string>
  /**
   * Szeroki układ: scena wypełnia cały ekran, polana stoi w prawym dolnym rogu, a z lewej i u góry
   * jest dorysowany las i niebo. `reserve` to szerokość (px) zostawiona po lewej na tabliczki.
   */
  wide?: { reserve: number }
}

/** Szeroki układ (scena na cały ekran) tylko na dość szerokich, poziomych ekranach. */
const WIDE_QUERY = '(min-width: 960px) and (min-aspect-ratio: 5/4)'
export function useWide(): boolean {
  const [wide, setWide] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(WIDE_QUERY).matches)
  useEffect(() => {
    const m = matchMedia(WIDE_QUERY)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

/**
 * Skala interfejsu w szerokim układzie: tabliczki i pasek rosną razem z rozdzielczością
 * (1 przy ok. 1440×810, mniej na małych ekranach, na dużych najwyżej 1,3).
 */
export function uiScaleFor(w: number, h: number): number {
  return Math.min(1.3, Math.max(0.85, Math.min(w / 1440, h / 810)))
}
export function useUiScale(): number {
  const [f, setF] = useState(() => (typeof window === 'undefined' ? 1 : uiScaleFor(innerWidth, innerHeight)))
  useEffect(() => {
    const on = () => setF(uiScaleFor(innerWidth, innerHeight))
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return Math.round(f * 100) / 100
}

interface Fit {
  /** px ekranu na piksel sceny */
  k: number
  left: number
  top: number
}

/** Ile lasu (left) i nieba (top) dorysować, żeby scena przykryła pudełko, a polana zmieściła się obok tabliczek. */
function fitScene(w: number, h: number, reserve: number): Fit {
  // polana zaczyna się tuż za kolumną z tabliczkami (dorysowanego lasu po lewej jest tylko tyle, ile zajmuje
  // kolumna); u góry zostaje przynajmniej pas nieba pod górny pasek
  let k = Math.min(h / (H + 24), (w - reserve) / W)
  k = Math.max(k, w / (W + 420), h / (H + 320), 0.5)
  return { k, left: Math.max(0, Math.ceil(w / k - W)), top: Math.max(0, Math.ceil(h / k - H)) }
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function Stage({
  players,
  turnId,
  impostorId,
  mode,
  instant,
  markedId = null,
  bubble,
  pickable,
  pickExclude = null,
  interactive,
  onPick,
  onEnd,
  crt,
  meId,
  hideTags,
  peek,
  wide,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<ForestRenderer | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [fit, setFit] = useState<Fit | null>(null)
  const reserve = wide?.reserve ?? 0

  // szeroki układ: mierzymy pudełko i liczymy, ile lasu i nieba dorysować
  useLayoutEffect(() => {
    if (!wide) return
    const box = boxRef.current!
    let timer = 0
    const measure = () => {
      const f = fitScene(box.clientWidth, box.clientHeight, reserve)
      setFit((old) => (old && old.left === f.left && old.top === f.top && Math.abs(old.k - f.k) < 0.001 ? old : f))
    }
    measure()
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = window.setTimeout(measure, 120)
    })
    ro.observe(box)
    return () => {
      ro.disconnect()
      clearTimeout(timer)
    }
  }, [!!wide, reserve])

  // wymiary w CSS dla tabliczek i tytułu: skala, szerokość dorysowanego lasu i wysokość nieba (px)
  useLayoutEffect(() => {
    const app = boxRef.current?.closest<HTMLElement>('.app')
    if (!app || !fit) return
    app.style.setProperty('--k', String(fit.k))
    app.style.setProperty('--xl', `${fit.left * fit.k}px`)
    app.style.setProperty('--xt', `${fit.top * fit.k}px`)
  }, [fit])

  const extKey = wide ? (fit ? `${fit.left},${fit.top}` : null) : 'plain'
  useEffect(() => {
    if (extKey === null) return
    const r = new ForestRenderer(canvasRef.current!, wide && fit ? { left: fit.left, top: fit.top } : undefined)
    rendererRef.current = r
    r.start()
    return () => {
      r.stop()
      if (rendererRef.current === r) rendererRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extKey])

  useEffect(() => {
    rendererRef.current?.setProps({
      players: players.map((p) => ({ id: p.id, color: p.color })),
      turnId,
      impostorId,
      mode,
      instant,
      hoverId: pickable || peek || interactive ? hoverId : null,
      pickable: !!pickable && hoverId !== pickExclude,
      markedId,
      onEnd,
    })
  })

  const pos = layout(players.length)
  const showTags = mode === 'idle' && !hideTags
  const peekIdx = hoverId ? players.findIndex((p) => p.id === hoverId) : -1
  const bubbleIdx = bubble ? players.findIndex((p) => p.id === bubble.playerId) : -1
  // tylko gracze, którzy już dali podpowiedź, mają co pokazać
  const showPeek = !!peek && !!hoverId && peekIdx >= 0 && mode === 'idle' && !!peek[hoverId]


  const overlay = (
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
        (pickable || peek || interactive) &&
        players.map((p, i) => (
          <button
            key={p.id}
            className={`pick${pickable && p.id !== pickExclude ? ' can' : ''}`}
            aria-label={pickable && p.id !== pickExclude ? L(`Wskaż: ${p.name}`, `Point at: ${p.name}`) : p.name}
            style={{ left: pct(pos[i].x, W), top: pct(pos[i].y + 1, H) }}
            onMouseEnter={() => setHoverId(p.id)}
            onMouseLeave={() => setHoverId((h) => (h === p.id ? null : h))}
            onFocus={() => setHoverId(p.id)}
            onBlur={() => setHoverId(null)}
            onClick={() => (pickable && p.id !== pickExclude ? onPick?.(p.id) : setHoverId(p.id))}
          />
        ))}
      {showPeek && (
        <div
          className="bubble peek"
          style={{ left: `clamp(14%, ${pct(pos[peekIdx].x, W)}, 86%)`, top: pct(pos[peekIdx].y - 25, H) }}
        >
          <span className="peek-who">{L(`${players[peekIdx].name} mówi:`, `${players[peekIdx].name} said:`)}</span> {peek![hoverId!]}
        </div>
      )}
      {bubble && bubbleIdx >= 0 && mode === 'idle' && !showPeek && (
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
  )

  if (wide) {
    const k = fit?.k ?? 1
    return (
      <div ref={boxRef} className={`xstage${crt ? ' crt' : ''}`}>
        <canvas
          ref={canvasRef}
          className="xcanvas"
          style={fit ? { width: (W + fit.left) * k, height: (H + fit.top) * k } : { visibility: 'hidden' }}
          aria-label={L('Polana z ogniskiem i graczami', 'A clearing with a campfire and players')}
        />
        {fit && (
          <div className="xpos" style={{ width: W * k, height: H * k }}>
            <div className="stage-inner">{overlay}</div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`stage${crt ? ' crt' : ''}`}>
      <div className="stage-inner">
        <canvas ref={canvasRef} className="stage-canvas" aria-label={L('Polana z ogniskiem i graczami', 'A clearing with a campfire and players')} />
        {overlay}
      </div>
    </div>
  )
}
