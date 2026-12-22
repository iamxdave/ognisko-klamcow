import { useEffect, useRef } from 'react'
import { MONSTER_EYES, MONSTER_H, MONSTER_W, monsterSprite } from '../scene/sprites'

const GRAD = {
  fire: ['#fff3c4', '#ffe08a', '#ffc94f', '#ffae35', '#f98a26', '#e8692e'],
  blood: ['#ffd9d2', '#ff9a8f', '#ff6b6b', '#e8434c', '#c22a33', '#8f1a22'],
}
/** Napis rysowany w pikselach sceny: gradient jak w ogniu, ciemny kontur i gruba krawędź u dołu. */
export function PixelTitle({ lines, tone = 'fire', label }: { lines: { t: string; s: number }[]; tone?: 'fire' | 'blood'; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let off = false
    Promise.all(lines.map((l) => document.fonts.load(`${l.s}px "Jersey 10"`, l.t))).then(() => {
      if (off || !ref.current) return
      const c = ref.current
      const m = document.createElement('canvas').getContext('2d')!
      const sp = (n: number) => (n <= 20 ? '3px' : '2px')
      const ws = lines.map((l) => ((m.font = `${l.s}px "Jersey 10"`), (m.letterSpacing = sp(l.s)), Math.ceil(m.measureText(l.t).width)))
      const W = Math.max(...ws) + 12
      const hs = lines.map((l) => Math.round(l.s * 0.86))
      const H = hs.reduce((a, b) => a + b, 0) + 10
      const src = document.createElement('canvas')
      src.width = W
      src.height = H
      const g = src.getContext('2d', { willReadFrequently: true })!
      g.fillStyle = '#fff'
      let y = 3
      const rows: [number, number][] = []
      lines.forEach((l, i) => {
        g.font = `${l.s}px "Jersey 10"`
        g.letterSpacing = sp(l.s)
        g.textBaseline = 'alphabetic'
        const base = y + Math.round(l.s * 0.74)
        g.fillText(l.t, Math.round((W - ws[i]) / 2), base)
        rows.push([base - Math.round(l.s * 0.56), base])
        y += hs[i]
      })
      const d = g.getImageData(0, 0, W, H).data
      const on = (x: number, yy: number) => x >= 0 && yy >= 0 && x < W && yy < H && d[(yy * W + x) * 4 + 3] > 120
      c.width = W
      c.height = H
      c.style.width = `calc(var(--k, 3) * ${W}px)`
      c.style.height = `calc(var(--k, 3) * ${H}px)`
      const o = c.getContext('2d')!
      const pal = GRAD[tone]
      const px = (x: number, yy: number, col: string) => ((o.fillStyle = col), o.fillRect(x, yy, 1, 1))
      for (let yy = 0; yy < H; yy++)
        for (let x = 0; x < W; x++) {
          if (on(x, yy)) continue
          let near = false
          for (let a = -1; a <= 1; a++) for (let b = -3; b <= 1; b++) if (on(x + a, yy + b)) near = true
          if (near) px(x, yy, '#0b0604')
        }
      for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) if (!on(x, yy) && (on(x, yy - 1) || on(x, yy - 2))) px(x, yy, tone === 'fire' ? '#7a2c12' : '#4d0b12')
      const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
      for (let yy = 0; yy < H; yy++) {
        const [t, b] = rows.find(([, bb]) => yy <= bb + 3) ?? rows[rows.length - 1]
        const f = Math.max(0, Math.min(1, (yy - t) / (b - t))) * (pal.length - 1)
        for (let x = 0; x < W; x++) {
          if (!on(x, yy)) continue
          const i = Math.min(pal.length - 1, Math.floor(f + (B[(yy & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.25))
          px(x, yy, !on(x, yy - 1) && f < 3 ? '#fffbe6' : pal[Math.max(0, i)])
        }
      }
    })
    return () => {
      off = true
    }
  }, [label])
  return <canvas ref={ref} className="pixel-title" role="img" aria-label={label} />
}

const ICONS: Record<string, string[]> = {
  brush: ['....##.', '...#.##', '..#.#.#', '.#.#.#.', '#.#.#..', '##.#...', '####...'],
  dice: ['#######', '#.###.#', '#######', '###.###', '#######', '#.###.#', '#######'],
  turn: ['.####..', '#....#.', '#......', '#...#..', '#....#.', '.#####.', '.....#.'],
  play: ['#....', '##...', '###..', '####.', '#####', '####.', '###..', '##...', '#....'],
  skip: ['#...#...', '###.###.', '########', '###.###.', '#...#...'],
  check: ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'],
  close: ['#.....#', '##...##', '.##.##.', '..###..', '.##.##.', '##...##', '#.....#'],
  up: ['..#..', '.###.', '#####'],
  down: ['#####', '.###.', '..#..'],
  sound: ['...#...#.', '..##.#..#', '####..#.#', '####..#.#', '..##.#..#', '...#...#.'],
  mute: ['...#.....', '..##.#.#.', '####..#..', '####..#..', '..##.#.#.', '...#.....'],
  dagger: ['......##', '.....###', '....###.', '#..###..', '.###....', '..##....', '.#.##...', '#...#...'],
  eye: ['..#####..', '.##...##.', '##.###.##', '##.###.##', '.##...##.', '..#####..'],
  flame: ['....#....', '...##....', '...###...', '..####.#.', '.#####.#.', '.########', '####.####', '###...###', '.##...##.', '..#####..'],
}
export function Icon({ n, s = 2 }: { n: string; s?: number }) {
  const r = ICONS[n]
  const w = r[0].length
  const d = r.map((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')
  return (
    <svg className={`pxi pxi-${n}`} width={w * s} height={r.length * s} viewBox={`0 0 ${w} ${r.length}`} shapeRendering="crispEdges" aria-hidden>
      <path d={d} fill="currentColor" />
    </svg>
  )
}
const GLYPH: Record<string, string> = { '▶▶': 'skip', '▶': 'play', '✓': 'check', '✕': 'close', '▲': 'up', '▼': 'down', '▾': 'down', '🔊': 'sound', '🔇': 'mute', '🗡': 'dagger', '👁': 'eye' }
/** Zamienia znaki i emoji w tekście na ikony w pikselach. */
export function T({ children }: { children: string }) {
  return (
    <>
      {children.split(/(▶▶|▶|✓|✕|▲|▼|▾|🔊|🔇|🗡|👁)/u).map((p, i) => (GLYPH[p] ? <Icon key={i} n={GLYPH[p]} /> : p))}
    </>
  )
}
let murl = ''
export function MonsterPic({ s = 4 }: { s?: number }) {
  if (!murl) {
    const c = document.createElement('canvas')
    c.width = MONSTER_W
    c.height = MONSTER_H
    const g = c.getContext('2d')!
    g.drawImage(monsterSprite(), 0, 0)
    g.fillStyle = '#ff3b3b'
    for (const [x, y] of MONSTER_EYES) g.fillRect(x, y, 1, 1)
    murl = c.toDataURL()
  }
  return <img className="avatar" src={murl} width={MONSTER_W * s} height={MONSTER_H * s} alt="" />
}
