import { sfx } from '../audio/sfx'
import { EYES, FIRE, H, W, deadSpriteFor, ghostSprite, layout, makeCanvas, spriteFor } from './sprites'

export type SceneMode = 'idle' | 'kill' | 'caught'

export interface SceneProps {
  players: { id: string; color: number }[]
  turnId: string | null
  impostorId: string | null
  mode: SceneMode
  instant: boolean
  hoverId: string | null
  markedId: string | null
  onEnd?: () => void
}

interface Particle {
  kind: 'flame' | 'spark' | 'smoke' | 'blood' | 'poof'
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  red?: boolean
  color?: string
}

interface Actor {
  id: string
  color: number
  i: number
  hx: number
  hy: number
  x: number
  y: number
  bob: number
  dead: boolean
  deadFor: number
  hidden: boolean
  monster: boolean
  fear: boolean
  cheer: boolean
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function drawPine(g: CanvasRenderingContext2D, cx: number, base: number, h: number, col: string, edge?: string) {
  const trunkH = Math.max(2, Math.round(h * 0.12))
  g.fillStyle = col
  g.fillRect(cx - 1, base - trunkH, 2, trunkH)
  const fh = h - trunkH
  const top = base - h
  const tiers = h > 45 ? 4 : 3
  const tierH = fh / tiers
  const maxW = h * 0.28
  for (let yy = 0; yy < fh; yy++) {
    const tierPos = (yy % tierH) / tierH
    const grow = (yy + 1) / fh
    const hw = Math.max(0.5, grow * maxW * (0.45 + 0.55 * tierPos))
    const x0 = Math.round(cx - hw)
    const w = Math.round(hw * 2) + 1
    g.fillStyle = col
    g.fillRect(x0, top + yy, w, 1)
    if (edge && tierPos > 0.35) {
      g.fillStyle = edge
      g.fillRect(x0 + w - 1, top + yy, 1, 1)
    }
  }
}

const HORIZON = 82

function buildBackground(): { bg: HTMLCanvasElement; trees: HTMLCanvasElement } {
  const c = makeCanvas(W, H)
  const g = c.getContext('2d')!
  const trees = makeCanvas(W, H)
  const tg = trees.getContext('2d')!
  const r = rng(1337)

  const sky = ['#03040a', '#050814', '#080d1f', '#0c142b', '#121d3a']
  for (let y = 0; y < HORIZON; y++) {
    const f = (y / HORIZON) * (sky.length - 1)
    const i = Math.floor(f)
    const fr = f - i
    for (let x = 0; x < W; x++) {
      g.fillStyle = bayer(x, y) < fr ? sky[Math.min(i + 1, sky.length - 1)] : sky[i]
      g.fillRect(x, y, 1, 1)
    }
  }

  for (let k = 0; k < 90; k++) {
    const x = Math.floor(r() * W)
    const y = Math.floor(r() * 64)
    const v = r()
    g.fillStyle = v < 0.15 ? '#eef2ff' : v < 0.5 ? '#8f9cc8' : '#46507a'
    g.fillRect(x, y, 1, 1)
  }

  // księżyc
  const mx = 262
  const my = 24
  const R = 11
  const craters: [number, number, number][] = [
    [-3, -2, 2.2],
    [3, 3, 1.6],
    [-1, 5, 1.3],
    [4, -4, 1.1],
    [-5, 3, 1],
  ]
  for (let y = -R - 8; y <= R + 8; y++) {
    for (let x = -R - 8; x <= R + 8; x++) {
      const d = Math.hypot(x, y)
      const px = mx + x
      const py = my + y
      if (d <= R) {
        const lit = Math.hypot(x - 3, y + 2) < R + 2
        let col = lit ? '#ece5c8' : '#b4ad8f'
        if (craters.some(([cx, cy, cr]) => Math.hypot(x - cx, y - cy) <= cr)) col = lit ? '#cfc6a3' : '#9c9579'
        g.fillStyle = col
        g.fillRect(px, py, 1, 1)
      } else if (d <= R + 8 && bayer(px, py) < (1 - (d - R) / 8) * 0.55) {
        g.fillStyle = '#1d2a4c'
        g.fillRect(px, py, 1, 1)
      }
    }
  }

  // odległe wzgórza
  g.fillStyle = '#0a1121'
  for (let x = 0; x < W; x++) {
    const h = 10 + Math.sin(x / 37) * 4 + Math.sin(x / 13 + 1) * 2
    g.fillRect(x, HORIZON - 12 - Math.round(h), 1, Math.round(h) + 12)
  }

  for (let x = -6; x < W + 6; x += 4 + Math.floor(r() * 5)) {
    drawPine(tg, x, HORIZON - 2 + Math.floor(r() * 3), 16 + Math.floor(r() * 18), '#0b1526')
  }
  for (let x = -8; x < W + 8; x += 7 + Math.floor(r() * 8)) {
    drawPine(tg, x, HORIZON + 4 + Math.floor(r() * 4), 26 + Math.floor(r() * 32), '#07100d', '#0f2219')
  }

  // ziemia
  for (let y = HORIZON; y < H; y++) {
    const f = (y - HORIZON) / (H - HORIZON)
    for (let x = 0; x < W; x++) {
      g.fillStyle = bayer(x, y) < f ? '#0f1f14' : '#0a150e'
      g.fillRect(x, y, 1, 1)
    }
  }
  for (let k = 0; k < 520; k++) {
    const x = Math.floor(r() * W)
    const y = HORIZON + 2 + Math.floor(r() * (H - HORIZON))
    g.fillStyle = r() < 0.6 ? '#173321' : '#050b07'
    g.fillRect(x, y, 1, r() < 0.4 ? 2 : 1)
  }

  // polana
  const crx = 142
  const cry = 50
  for (let y = FIRE.y - cry; y < FIRE.y + cry + 10; y++) {
    for (let x = FIRE.x - crx; x < FIRE.x + crx; x++) {
      const e = ((x - FIRE.x) / crx) ** 2 + ((y - FIRE.y - 6) / cry) ** 2
      if (e < 1 && (e < 0.72 || bayer(x, y) < (1 - e) / 0.28)) {
        g.fillStyle = r() < 0.06 ? '#2c261b' : '#1c1811'
        g.fillRect(x, y, 1, 1)
      }
    }
  }

  // kamienie wokół ogniska
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    const x = Math.round(FIRE.x + Math.cos(a) * 13) - 1
    const y = Math.round(FIRE.y + 1 + Math.sin(a) * 4.5)
    g.fillStyle = '#3b3b42'
    g.fillRect(x, y, 3, 2)
    g.fillStyle = '#5e5e68'
    g.fillRect(x, y, 2, 1)
  }
  // popiół i polana
  g.fillStyle = '#2a2523'
  g.fillRect(FIRE.x - 8, FIRE.y - 1, 16, 3)
  g.fillStyle = '#4a2f1c'
  g.fillRect(FIRE.x - 9, FIRE.y - 1, 18, 2)
  g.fillStyle = '#2b1a10'
  g.fillRect(FIRE.x - 9, FIRE.y - 1, 1, 2)
  g.fillRect(FIRE.x + 8, FIRE.y - 1, 1, 2)
  for (let i = 0; i < 12; i++) {
    g.fillStyle = '#5a3a22'
    g.fillRect(FIRE.x - 6 + i, FIRE.y + 1 - Math.floor(i / 4), 2, 1)
  }
  return { bg: c, trees }
}

function buildForeground(): HTMLCanvasElement {
  const c = makeCanvas(W, H)
  const g = c.getContext('2d')!
  const r = rng(99)
  drawPine(g, -16, H + 14, 130, '#020403')
  drawPine(g, 8, H + 18, 160, '#030605', '#07120c')
  drawPine(g, 312, H + 18, 152, '#030605')
  drawPine(g, 338, H + 14, 124, '#020403')
  for (let k = 0; k < 26; k++) {
    const left = k % 2 === 0
    const cx = left ? r() * 60 : W - r() * 60
    const cy = H - r() * 10
    const rr = 4 + r() * 7
    g.fillStyle = r() < 0.5 ? '#030605' : '#050a07'
    for (let y = -rr; y <= rr; y++) {
      const w = Math.sqrt(rr * rr - y * y)
      g.fillRect(Math.round(cx - w), Math.round(cy + y), Math.round(w * 2), 1)
    }
  }
  return c
}

function buildFog(): HTMLCanvasElement {
  const c = makeCanvas(W, 26)
  const g = c.getContext('2d')!
  const r = rng(5)
  g.fillStyle = '#a9bdb5'
  for (let k = 0; k < 46; k++) {
    const cx = r() * W
    const cy = 6 + r() * 14
    const rx = 10 + r() * 30
    const ry = 2 + r() * 4
    for (let y = -ry; y <= ry; y++) {
      for (let x = -rx; x <= rx; x++) {
        const e = (x / rx) ** 2 + (y / ry) ** 2
        const px = Math.round(cx + x)
        const py = Math.round(cy + y)
        if (e < 1 && bayer(px, py) < (1 - e) * 0.8) g.fillRect(((px % W) + W) % W, py, 1, 1)
      }
    }
  }
  return c
}

function buildCloud(): HTMLCanvasElement {
  const c = makeCanvas(60, 14)
  const g = c.getContext('2d')!
  const r = rng(21)
  for (let k = 0; k < 9; k++) {
    const cx = 8 + r() * 44
    const cy = 5 + r() * 5
    const rx = 6 + r() * 10
    const ry = 2 + r() * 3
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) {
        const e = (x / rx) ** 2 + (y / ry) ** 2
        const px = Math.round(cx + x)
        const py = Math.round(cy + y)
        if (e < 1 && bayer(px, py) < (1 - e) * 1.4) {
          g.fillStyle = y < -ry / 3 ? '#2a3456' : '#161d33'
          g.fillRect(px, py, 1, 1)
        }
      }
  }
  return c
}

function buildMask(radius: number): HTMLCanvasElement {
  const c = makeCanvas(W, H)
  const g = c.getContext('2d')!
  const img = g.createImageData(W, H)
  const d = img.data
  const cx = FIRE.x
  const cy = FIRE.y - 4
  const LEVELS = 6
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - cx
      const dy = (y - cy) * 1.55
      const dist = Math.sqrt(dx * dx + dy * dy) / radius
      let a = Math.min(1, Math.max(0, (dist - 0.38) / 1.3))
      const vx = (x - W / 2) / (W / 2)
      const vy = (y - H / 2) / (H / 2)
      a = Math.min(1, a + Math.max(0, Math.sqrt(vx * vx * 0.8 + vy * vy) - 0.82) * 0.9)
      if (y < HORIZON) a = Math.min(a, 0.22 + Math.max(0, (y - 48) / 34) * 0.6)
      const b = bayer(x, y)
      const q = Math.min(LEVELS, Math.floor(a * LEVELS + b)) / LEVELS
      const i = (y * W + x) * 4
      if (q === 0 && dist < 0.6) {
        d[i] = 255
        d[i + 1] = 150
        d[i + 2] = 60
        d[i + 3] = b < 0.5 ? 30 : 16
      } else {
        d[i] = 4
        d[i + 1] = 6
        d[i + 2] = 14
        d[i + 3] = Math.round(q * 0.82 * 255)
      }
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

const FLAME = ['#fff6c2', '#ffd34d', '#ff8a1f', '#d9381e', '#3a2424']
const FLAME_RED = ['#ffe3ea', '#ff4d6d', '#c9184a', '#6a0a2a', '#22060f']

export class ForestRenderer {
  private g: CanvasRenderingContext2D
  private background = buildBackground()
  private bg = this.background.bg
  private trees = this.background.trees
  private fg = buildForeground()
  private fog = buildFog()
  private masks = new Map<number, HTMLCanvasElement>()
  private parts: Particle[] = []
  private slashes: { x: number; y: number; t: number }[] = []
  private flies = Array.from({ length: 18 }, () => ({
    bx: 20 + Math.random() * 280,
    by: 70 + Math.random() * 100,
    ph: Math.random() * 10,
    sp: 0.6 + Math.random() * 0.8,
  }))
  private props: SceneProps = {
    players: [],
    turnId: null,
    impostorId: null,
    mode: 'idle',
    instant: false,
    hoverId: null,
    markedId: null,
  }
  private modeStart = 0
  private fired = new Set<string>()
  private silent = false
  private ended = false
  private shake = 0
  private raf = 0
  private last = 0
  private now = 0
  private star: { x: number; y: number; vx: number; vy: number; life: number } | null = null
  private twinkles = Array.from({ length: 24 }, () => ({ x: Math.floor(Math.random() * W), y: Math.floor(Math.random() * 60), ph: Math.random() * 9 }))
  private cloud = buildCloud()

  private drawSky(now: number, dt: number) {
    const g = this.g
    for (const t of this.twinkles) {
      const b = Math.sin(now / 500 + t.ph * 7)
      if (b < 0.6) continue
      g.fillStyle = `rgba(235,240,255,${(b - 0.85) * 2.2})`
      g.fillRect(t.x, t.y, 1, 1)
      if (b > 0.95) {
        g.fillRect(t.x - 1, t.y, 3, 1)
        g.fillRect(t.x, t.y - 1, 1, 3)
      }
    }
    if (!this.star && Math.random() < 0.004 * dt)
      this.star = { x: 20 + Math.random() * 220, y: 4 + Math.random() * 20, vx: 2 + Math.random() * 1.5, vy: 0.8 + Math.random() * 0.6, life: 0 }
    const s = this.star
    if (s) {
      s.life += dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(255,250,220,${(1 - i / 9) * Math.max(0, 1 - s.life / 40)})`
        g.fillRect(Math.round(s.x - s.vx * i * 0.6), Math.round(s.y - s.vy * i * 0.6), 1, 1)
      }
      if (s.life > 40 || s.y > 70) this.star = null
    }
    const cx = ((now / 260) % (W + 120)) - 60
    g.globalAlpha = 0.75
    g.drawImage(this.cloud, Math.round(cx), 14)
    g.drawImage(this.cloud, Math.round(((now / 420 + 170) % (W + 120)) - 60), 26)
    g.globalAlpha = 1
  }

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = W
    canvas.height = H
    this.g = canvas.getContext('2d')!
    this.g.imageSmoothingEnabled = false
  }

  setProps(p: SceneProps) {
    const prev = this.props
    const now = performance.now()
    const modeChanged = p.mode !== prev.mode || p.impostorId !== prev.impostorId
    if (modeChanged) {
      this.modeStart = now
      this.fired.clear()
      this.silent = false
      this.ended = false
      this.slashes = []
      this.parts = this.parts.filter((q) => q.kind === 'flame' || q.kind === 'spark' || q.kind === 'smoke')
    }
    if (p.instant && p.mode !== 'idle' && (modeChanged || !prev.instant)) {
      this.modeStart = now - 600000
      this.silent = true
      this.ended = true
    }
    this.props = p
  }

  start() {
    this.last = performance.now()
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop)
      this.draw(t)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    cancelAnimationFrame(this.raf)
  }

  private once(key: string, fn: () => void) {
    if (this.fired.has(key)) return
    this.fired.add(key)
    if (!this.silent) fn()
  }

  private mask(radius: number) {
    const key = Math.max(12, Math.round(radius / 2) * 2)
    let m = this.masks.get(key)
    if (!m) {
      m = buildMask(key)
      this.masks.set(key, m)
    }
    return m
  }

  private burst(x: number, y: number, colors: string[], count: number, kind: 'blood' | 'poof') {
    for (let k = 0; k < count; k++) {
      this.parts.push({
        kind,
        x,
        y,
        vx: (Math.random() - 0.5) * (kind === 'poof' ? 2.2 : 2.6),
        vy: -Math.random() * (kind === 'poof' ? 1.6 : 2.2),
        life: 0,
        max: 30 + Math.random() * 30,
        color: colors[k % colors.length],
      })
    }
  }

  private kill(t: number, A: Actor[], impIdx: number) {
    const imp = A[impIdx]
    const n = A.length
    const T0 = 1500
    const STEP = 760
    const DASH = 240
    imp.monster = t > 500
    if (t > 500) this.once('laugh', sfx.impostor)
    let fire = t < T0 ? 1 - 0.45 * (t / T0) : 0.55
    let red = false
    let px = imp.hx
    let py = imp.hy
    for (let k = 0; k < n - 1; k++) {
      const v = A[(impIdx + 1 + k) % n]
      const start = T0 + k * STEP
      const hit = start + DASH
      const side = { x: v.hx + (v.hx < FIRE.x ? 10 : -10), y: v.hy + 1 }
      if (t >= start) {
        const f = Math.min(1, (t - start) / DASH)
        const e = f * f
        imp.x = px + (side.x - px) * e
        imp.y = py + (side.y - py) * e
        if (f < 1 && !this.silent) {
          this.parts.push({ kind: 'poof', x: imp.x, y: imp.y - 9, vx: 0, vy: 0, life: 0, max: 14, color: '#4a0c18' })
        }
        px = side.x
        py = side.y
      }
      if (t >= hit) {
        v.dead = true
        v.deadFor = t - hit
        this.once(`hit${k}`, () => {
          this.shake = 6
          this.slashes.push({ x: v.hx, y: v.hy - 9, t: this.now })
          this.burst(v.hx, v.hy - 8, ['#b3141f', '#7d0e15', '#e0303a'], 24, 'blood')
          sfx.slash()
        })
      } else if (t > 400) {
        v.fear = true
        v.x = v.hx + (Math.random() < 0.25 ? (Math.random() < 0.5 ? -1 : 1) : 0)
      }
    }
    const endStart = T0 + (n - 1) * STEP
    if (t >= endStart) {
      const f = Math.min(1, (t - endStart) / 800)
      imp.x = px + (FIRE.x - px) * f
      imp.y = py + (FIRE.y + 26 - py) * f
      red = true
      fire = 0.55 + Math.min(1, Math.max(0, (t - endStart - 500) / 700)) * 0.75
      if (t > endStart + 500)
        this.once('flare', () => {
          this.shake = 5
          sfx.flare()
        })
    }
    if (t > endStart + 2600 && !this.ended) {
      this.ended = true
      this.props.onEnd?.()
    }
    return { fire, red, flies: Math.max(0, 1 - t / 1200) }
  }

  private caught(t: number, A: Actor[], impIdx: number) {
    const imp = A[impIdx]
    const BURST = 2000
    imp.monster = t > 500
    if (t > 500) this.once('reveal', sfx.impostor)
    for (const a of A) {
      if (a === imp) continue
      const f = Math.min(1, Math.max(0, (t - 900) / 900)) * 0.28
      a.x = a.hx + (imp.hx - a.hx) * f
      a.y = a.hy + (imp.hy - a.hy) * f
      if (t > BURST + 300) a.cheer = true
    }
    if (t < BURST) {
      if (t > 1100) imp.x = imp.hx + (Math.random() - 0.5) * 2
    } else {
      imp.hidden = true
      this.once('burst', () => {
        sfx.poof()
        this.shake = 5
        this.burst(imp.hx, imp.hy - 9, ['#7a2fb8', '#b04ad6', '#3a1550', '#e3a6ff', '#ff2a2a'], 50, 'poof')
      })
    }
    const fire = t >= BURST ? 1 + Math.min(1, (t - BURST) / 500) * 0.35 : 1
    if (t > BURST + 1800 && !this.ended) {
      this.ended = true
      this.props.onEnd?.()
    }
    return { fire, red: false, flies: 1 }
  }

  private updateParticles(dt: number, intensity: number, red: boolean) {
    const spawn = Math.floor(2.8 * intensity * dt + Math.random())
    const spread = 10 * Math.min(1.4, intensity)
    for (let k = 0; k < spawn; k++) {
      this.parts.push({
        kind: 'flame',
        x: FIRE.x + (Math.random() - 0.5) * spread,
        y: FIRE.y - 1,
        vx: (Math.random() - 0.5) * 0.15,
        vy: -(0.3 + Math.random() * 0.45) * Math.min(1.6, 0.6 + intensity * 0.5),
        life: 0,
        max: 14 + Math.random() * 22 * intensity,
        red,
      })
    }
    if (Math.random() < 0.07 * intensity * dt) {
      this.parts.push({
        kind: 'spark',
        x: FIRE.x + (Math.random() - 0.5) * 8,
        y: FIRE.y - 6,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -(0.6 + Math.random() * 0.7),
        life: 0,
        max: 50 + Math.random() * 50,
        red,
      })
    }
    if (Math.random() < 0.09 * dt) {
      this.parts.push({
        kind: 'smoke',
        x: FIRE.x + (Math.random() - 0.5) * 6,
        y: FIRE.y - 10 - 12 * intensity,
        vx: 0.05 + Math.random() * 0.1,
        vy: -0.25,
        life: 0,
        max: 90,
      })
    }
    for (const p of this.parts) {
      p.life += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'flame') {
        p.x += Math.sin((p.life + p.y) * 0.5) * 0.12 * dt
        p.x += (FIRE.x - p.x) * 0.035 * dt
      } else if (p.kind === 'spark') {
        p.x += Math.sin(p.life * 0.2) * 0.2 * dt
      } else if (p.kind === 'blood') {
        p.vy += 0.09 * dt
      } else if (p.kind === 'poof') {
        p.vx *= 0.95
        p.vy *= 0.95
        p.vy -= 0.01 * dt
      }
    }
    this.parts = this.parts.filter((p) => p.life < p.max)
  }

  private drawParticles(intensity: number, red: boolean) {
    const g = this.g
    // żar
    g.fillStyle = intensity > 0.6 ? (red ? '#ff4d6d' : '#ffcf5a') : '#8a2510'
    g.fillRect(FIRE.x - 4, FIRE.y - 3, 8, 3)
    for (let k = 0; k < 5; k++) {
      if (Math.random() < 0.5) {
        g.fillStyle = red ? '#ff2a55' : '#ff6a2a'
        g.fillRect(FIRE.x - 8 + Math.floor(Math.random() * 16), FIRE.y - 1 + Math.floor(Math.random() * 2), 1, 1)
      }
    }
    for (const p of this.parts) {
      const f = p.life / p.max
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      if (p.kind === 'flame') {
        const pal = p.red ? FLAME_RED : FLAME
        const idx = f < 0.2 ? 0 : f < 0.45 ? 1 : f < 0.7 ? 2 : f < 0.88 ? 3 : 4
        g.globalAlpha = idx === 4 ? 0.5 : 1
        g.fillStyle = pal[idx]
        const s = f < 0.5 ? 2 : 1
        g.fillRect(x, y, s, s)
      } else if (p.kind === 'spark') {
        g.globalAlpha = 1 - f
        g.fillStyle = p.red ? '#ff4d6d' : '#ffb347'
        g.fillRect(x, y, 1, 1)
      } else if (p.kind === 'smoke') {
        g.globalAlpha = 0.22 * (1 - f)
        g.fillStyle = '#39404a'
        g.fillRect(x, y, 2, 2)
      } else {
        g.globalAlpha = p.kind === 'poof' ? 1 - f : 1
        g.fillStyle = p.color ?? '#fff'
        g.fillRect(x, y, p.kind === 'poof' ? 2 : 1, p.kind === 'poof' ? 2 : 1)
      }
    }
    g.globalAlpha = 1
  }

  private ring(x: number, y: number, color: string, now: number) {
    const g = this.g
    g.fillStyle = color
    const steps = 26
    for (let k = 0; k < steps; k++) {
      if ((k + Math.floor(now / 120)) % 3 === 0) continue
      const a = (k / steps) * Math.PI * 2
      g.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y + Math.sin(a) * 3.2), 1, 1)
    }
  }

  private draw(now: number) {
    this.now = now
    const dt = Math.min(3, (now - this.last) / 16.667)
    this.last = now
    const P = this.props
    const t = now - this.modeStart
    const g = this.g
    const pos = layout(P.players.length)
    const actors: Actor[] = P.players.map((p, i) => ({
      id: p.id,
      color: p.color,
      i,
      hx: pos[i].x,
      hy: pos[i].y,
      x: pos[i].x,
      y: pos[i].y,
      bob: 0,
      dead: false,
      deadFor: 0,
      hidden: false,
      monster: false,
      fear: false,
      cheer: false,
    }))

    let fire = 1
    let red = false
    let flies = 1
    const impIdx = actors.findIndex((a) => a.id === P.impostorId)
    if (impIdx >= 0 && P.mode === 'kill') ({ fire, red, flies } = this.kill(t, actors, impIdx))
    else if (impIdx >= 0 && P.mode === 'caught') ({ fire, red, flies } = this.caught(t, actors, impIdx))

    for (const a of actors) {
      if (a.dead || a.fear) continue
      if (a.cheer) a.bob = Math.sin(now / 110 + a.i * 2) > 0 ? -3 : 0
      else if (a.id === P.turnId && P.mode === 'idle') a.bob = Math.sin(now / 140) > 0 ? -2 : 0
      else a.bob = Math.sin(now / 380 + a.i * 1.7) > 0.55 ? -1 : 0
    }

    const flick = Math.sin(now / 90) * 1.2 + Math.sin(now / 37) * 0.8 + (Math.random() - 0.5) * 1.2
    const radius = Math.max(14, 92 * fire + flick * 2.5)
    this.shake = Math.max(0, this.shake - 0.4 * dt)
    const sx = this.shake ? Math.round((Math.random() - 0.5) * this.shake) : 0
    const sy = this.shake ? Math.round((Math.random() - 0.5) * this.shake) : 0

    g.setTransform(1, 0, 0, 1, sx, sy)
    g.fillStyle = '#000'
    g.fillRect(-8, -8, W + 16, H + 16)
    g.drawImage(this.bg, 0, 0)
    this.drawSky(now, dt)
    g.drawImage(this.trees, 0, 0)

    // krew pod ciałami
    for (const a of actors) {
      if (!a.dead) continue
      const w = Math.min(16, 4 + a.deadFor / 50)
      g.fillStyle = '#4a0a10'
      g.fillRect(Math.round(a.hx - w / 2), Math.round(a.hy), Math.round(w), 2)
      g.fillRect(Math.round(a.hx - w / 2 + 2), Math.round(a.hy - 1), Math.max(0, Math.round(w - 4)), 1)
    }

    const sorted = [...actors].sort((a, b) => a.y - b.y)
    for (const a of sorted) {
      if (a.hidden) continue
      if (a.dead) g.drawImage(deadSpriteFor(a.color), Math.round(a.hx - 9), Math.round(a.hy - 11))
      else g.drawImage(a.monster ? spriteFor('monster') : spriteFor(a.color), Math.round(a.x - 6), Math.round(a.y - 18 + a.bob))
    }

    g.drawImage(this.fg, 0, 0)
    g.drawImage(this.mask(radius), 0, 0)

    this.updateParticles(dt, fire, red)
    this.drawParticles(fire, red)

    // znaczniki
    for (const a of actors) {
      if (a.hidden || a.dead) continue
      if (a.id === P.markedId) this.ring(a.x, a.y, '#ff3b3b', now)
      else if (a.id === P.hoverId) this.ring(a.x, a.y, '#ff8a6a', now)
      else if (a.id === P.turnId && P.mode === 'idle') this.ring(a.x, a.y, '#f2b84b', now)
    }

    // oczy
    for (const a of actors) {
      if (a.dead || a.hidden) continue
      for (const [ex, ey] of EYES) {
        const px = Math.round(a.x - 6 + ex)
        const py = Math.round(a.y - 18 + a.bob + ey)
        if (a.monster) {
          g.fillStyle = 'rgba(255,40,40,0.35)'
          g.fillRect(px - 1, py - 1, 3, 3)
          g.fillStyle = '#ff3b3b'
        } else {
          const blink = Math.sin(now / 1900 + a.i * 3.1) > 0.985
          if (blink) continue
          g.fillStyle = 'rgba(225,238,255,0.9)'
        }
        g.fillRect(px, py, 1, 1)
      }
    }

    // świetliki
    for (const f of this.flies) {
      const b = (Math.sin((now / 400) * f.sp + f.ph * 3) + 1) / 2
      if (b < 0.3 || flies <= 0) continue
      const x = Math.round(f.bx + Math.sin((now / 1300) * f.sp + f.ph) * 10)
      const y = Math.round(f.by + Math.cos((now / 900) * f.sp + f.ph) * 6)
      const al = b * flies
      g.fillStyle = `rgba(200,240,110,${al * 0.22})`
      g.fillRect(x - 1, y - 1, 3, 3)
      g.fillStyle = `rgba(230,255,150,${al})`
      g.fillRect(x, y, 1, 1)
    }

    // cięcia
    this.slashes = this.slashes.filter((s) => now - s.t < 260)
    for (const s of this.slashes) {
      const age = now - s.t
      const len = Math.min(15, Math.floor((age / 110) * 15))
      for (let i = 0; i < len; i++) {
        g.fillStyle = age < 140 ? '#ffffff' : '#ff5050'
        g.fillRect(s.x - 7 + i, s.y - 6 + Math.round((i * 12) / 14), 1, 1)
        g.fillStyle = '#ff2a2a'
        g.fillRect(s.x - 6 + i, s.y - 6 + Math.round((i * 12) / 14), 1, 1)
      }
    }

    // duchy
    const ghost = ghostSprite()
    for (const a of actors) {
      if (!a.dead || a.deadFor > 2600) continue
      g.globalAlpha = (1 - a.deadFor / 2600) * 0.85
      g.drawImage(ghost, Math.round(a.hx - 3 + Math.sin(a.deadFor / 200) * 2), Math.round(a.hy - 16 - a.deadFor / 45))
    }
    g.globalAlpha = 1

    // strzałka tury
    const cur = actors.find((a) => a.id === P.turnId)
    if (cur && P.mode === 'idle') {
      const ax = Math.round(cur.x)
      const ay = Math.round(cur.y - 27 + (Math.sin(now / 180) > 0 ? 0 : 1))
      g.fillStyle = '#000'
      for (let r = 0; r < 4; r++) g.fillRect(ax - (3 - r) - 1, ay + r - 1, (3 - r) * 2 + 3, 3)
      g.fillStyle = '#f2b84b'
      for (let r = 0; r < 4; r++) g.fillRect(ax - (3 - r), ay + r, (3 - r) * 2 + 1, 1)
      g.fillStyle = '#ffe2a0'
      g.fillRect(ax - 2, ay, 2, 1)
    }

    // mgła
    g.globalAlpha = 0.11
    const off = Math.floor(now / 90) % W
    g.drawImage(this.fog, -off, HORIZON - 10)
    g.drawImage(this.fog, W - off, HORIZON - 10)
    g.globalAlpha = 0.06
    const off2 = Math.floor(now / 150) % W
    g.drawImage(this.fog, off2, H - 30)
    g.drawImage(this.fog, off2 - W, H - 30)
    g.globalAlpha = 1
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
}
