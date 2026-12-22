import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ForestRenderer, type SceneMode } from './renderer'
import { COLORS, FIRE, H, W, layout, lookOf, skinOf } from './sprites'
import type { Look } from '../game/look'
import { L } from '../i18n'
import { Icon } from '../components/Pixel'

export interface StagePlayer {
  id: string
  name: string
  color: number
  look?: Look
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
  /** lobby: kliknięcie postaci lub jej imienia otwiera edytor wyglądu (online tylko swojej) */
  onEdit?: (id: string) => void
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
  const dpr = window.devicePixelRatio || 1
  k = Math.max(1, Math.min(Math.round(k * dpr), Math.floor((h * dpr) / H))) / dpr
  return { k, left: Math.max(0, Math.ceil(w / k - W)), top: Math.max(0, Math.ceil(h / k - H)) }
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

/**
 * Dymek nad postacią. Szuka miejsca, w którym najmniej zasłania sąsiadów i ich imiona: przesuwa się w bok
 * (ogonek zostaje przy mówiącym), a gdy nad głową jest za ciasno, staje obok postaci albo pod jej imieniem.
 */
function Bubble({
  idx,
  players,
  pos,
  className = '',
  children,
}: {
  idx: number
  players: StagePlayer[]
  pos: { x: number; y: number }[]
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const me = pos[idx]
  const above = me.y - 25 - (lookOf(skinOf(players[idx])).hat ? 3 : 0)
  const [at, setAt] = useState<{ dx: number; y: number; side: '' | 'below' | 'left' | 'right' }>({ dx: 0, y: above, side: '' })
  useLayoutEffect(() => {
    const el = ref.current!
    const place = () => {
      const box = el.offsetParent as HTMLElement | null
      if (!box?.clientWidth) return
      // wszystko w pikselach sceny
      const u = W / box.clientWidth
      const half = (el.offsetWidth * u) / 2 + 2
      const h = el.offsetHeight * u + 1
      const tags = [...(el.parentElement?.querySelectorAll<HTMLElement>('.tag') ?? [])].map((t) => ({
        half: (t.offsetWidth * u) / 2,
        h: t.offsetHeight * u,
      }))
      const area = (a: number, b: number, c: number, d: number, l: number, t: number, r: number, m: number) =>
        Math.max(0, Math.min(b, r) - Math.max(a, l)) * Math.max(0, Math.min(d, m) - Math.max(c, t))
      const under = me.y + 6 + (tags[idx]?.h ?? 0)
      const reach = Math.max(0, half - 7)
      // `y` to dolna krawędź dymku, a dla „below” górna
      const spots: (typeof at & { cost: number })[] = [
        { dx: half + 9, y: me.y - 5, side: 'right', cost: 6 },
        { dx: -half - 9, y: me.y - 5, side: 'left', cost: 6 },
      ]
      for (let d = 0; d <= reach; d += 2)
        for (const dx of d ? [d, -d] : [0]) {
          spots.push({ dx, y: above, side: '', cost: d * 0.05 })
          spots.push({ dx, y: under, side: 'below', cost: d * 0.05 + 12 })
        }
      let best = spots[0]
      let bestCost = Infinity
      for (const spot of spots) {
        const l = me.x + spot.dx - half
        const r = me.x + spot.dx + half
        const t = spot.side === 'below' ? spot.y : spot.y - h
        const b = t + h
        let cost = spot.cost + Math.max(0, 2 - l, r - W + 2) * 40 + Math.max(0, b - H + 2) * 60
        // ognisko zasłaniamy tylko z konieczności
        cost += 0.5 * area(l, r, t, b, FIRE.x - 10, FIRE.y - 24, FIRE.x + 10, FIRE.y + 4)
        pos.forEach((p, i) => {
          if (i === idx) return
          cost += 3 * area(l, r, t, b, p.x - 10, p.y - 21, p.x + 10, p.y + 2)
          const tag = tags[i]
          if (tag) cost += area(l, r, t, b, p.x - tag.half, p.y + 2, p.x + tag.half, p.y + 2 + tag.h)
        })
        if (cost < bestCost) {
          bestCost = cost
          best = spot
        }
      }
      setAt((old) => (old.dx === best.dx && old.y === best.y && old.side === best.side ? old : best))
    }
    place()
    // dymek, scena i tabliczki zmieniają rozmiar m.in. po doczytaniu czcionki
    const ro = new ResizeObserver(place)
    ro.observe(el)
    if (el.offsetParent) ro.observe(el.offsetParent)
    el.parentElement?.querySelectorAll('.tag').forEach((t) => ro.observe(t))
    return () => ro.disconnect()
  }, [me.x, me.y, above, idx, players.length, children])
  return (
    <div
      ref={ref}
      className={`bubble ${className} ${at.side}`}
      style={{ left: pct(me.x + at.dx, W), top: pct(at.y, H), '--tail': `${(-at.dx / W) * 100}cqw` } as CSSProperties}
    >
      {children}
    </div>
  )
}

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
  onEdit,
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
  const canEdit = (id: string) => !!onEdit && (!meId || id === meId)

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
      players: players.map((p) => ({ id: p.id, color: skinOf(p) })),
      turnId,
      impostorId,
      mode,
      instant,
      hoverId: pickable || peek || interactive || (hoverId && canEdit(hoverId)) ? hoverId : null,
      pickable: !!pickable && hoverId !== pickExclude,
      markedId,
      onEnd,
    })
  })

  const pos = layout(players.length)
  // tabliczka z imieniem czeka, aż nowy gracz dojdzie z lasu; ci, którzy byli od początku, mają ją od razu
  const known = useRef<Set<string> | null>(null)
  const fresh = useRef(new Set<string>())
  if (!known.current) known.current = new Set(players.map((p) => p.id))
  for (const p of players)
    if (!known.current.has(p.id)) {
      known.current.add(p.id)
      fresh.current.add(p.id)
    }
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
            className={`tag${p.id === turnId ? ' turn' : ''}${p.id === markedId ? ' marked' : ''}${p.id === meId ? ' me' : ''}${fresh.current.has(p.id) ? ' fresh' : ''}`}
            style={{ left: pct(pos[i].x, W), top: pct(pos[i].y + 2, H) }}
          >
            {canEdit(p.id) ? (
              <button className="tag-edit" onClick={() => onEdit!(p.id)} aria-label={L(`Zmień wygląd: ${p.name}`, `Change look: ${p.name}`)}>
                <i style={{ background: COLORS[p.color % COLORS.length].base }} />
                {p.name}
                <Icon n="brush" s={2} />
                {p.id === meId && <span className="tag-hint">{L('zmień wygląd', 'change look')}</span>}
              </button>
            ) : (
              <>
                <i style={{ background: COLORS[p.color % COLORS.length].base }} />
                {p.name}
              </>
            )}
          </div>
        ))}
      {mode === 'idle' &&
        (pickable || peek || interactive || onEdit) &&
        players.map((p, i) => (
          <button
            key={p.id}
            className={`pick${(pickable && p.id !== pickExclude) || canEdit(p.id) ? ' can' : ''}`}
            tabIndex={onEdit ? -1 : undefined}
            aria-label={pickable && p.id !== pickExclude ? L(`Wskaż: ${p.name}`, `Point at: ${p.name}`) : p.name}
            style={{ left: pct(pos[i].x, W), top: pct(pos[i].y + 1, H) }}
            onMouseEnter={() => setHoverId(p.id)}
            onMouseLeave={() => setHoverId((h) => (h === p.id ? null : h))}
            onFocus={() => setHoverId(p.id)}
            onBlur={() => setHoverId(null)}
            onClick={() => (onEdit ? canEdit(p.id) && onEdit(p.id) : pickable && p.id !== pickExclude ? onPick?.(p.id) : setHoverId(p.id))}
          />
        ))}
      {showPeek && (
        <Bubble key={`peek${hoverId}`} idx={peekIdx} players={players} pos={pos} className="peek">
          <span className="peek-who">{L(`${players[peekIdx].name} mówi:`, `${players[peekIdx].name} said:`)}</span> {peek![hoverId!]}
        </Bubble>
      )}
      {bubble && bubbleIdx >= 0 && mode === 'idle' && !showPeek && (
        <Bubble key={bubble.key} idx={bubbleIdx} players={players} pos={pos}>
          {bubble.text}
        </Bubble>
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
