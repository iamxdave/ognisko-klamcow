import { sfx } from '../audio/sfx'
import {
  ANCHOR_X,
  CANVAS_H,
  CANVAS_W,
  eyePixels,
  FIRE,
  H,
  LANTERN,
  MONSTER_EYES,
  MONSTER_H,
  MONSTER_W,
  W,
  deadSpriteFor,
  ghostSprite,
  layout,
  makeCanvas,
  monsterSprite,
  propFor,
  lookOf,
  spriteFor,
} from './sprites'
import { HATS } from '../game/look'

export type SceneMode = 'idle' | 'kill' | 'caught'

export interface SceneProps {
  players: { id: string; color: number }[]
  turnId: string | null
  impostorId: string | null
  mode: SceneMode
  instant: boolean
  hoverId: string | null
  /** czy postacie można teraz wskazać kliknięciem (głosowanie) */
  pickable?: boolean
  markedId: string | null
  onEnd?: () => void
}

interface Particle {
  kind: 'flame' | 'spark' | 'smoke' | 'blood' | 'poof' | 'leaf'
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
  /** 0..1 — jak bardzo przemiana w potwora już się dokonała */
  grow: number
  fear: boolean
  cheer: boolean
  breathe: boolean
  alpha: number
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

/** Cień drzew z przodu po lewej: odcień lasu w tle w ciemności, przyciemniony. */
const TREE_SHADOW = '#03050a'

/**
 * Sosna bez pnia: same piętra igliwia, od czubka aż do podstawy. `shadow` (tylko drzewa z przodu)
 * kładzie cień na stronie odwróconej od ogniska; drzewa w tle go nie mają.
 */
function drawPine(g: CanvasRenderingContext2D, cx: number, base: number, h: number, col: string, edge?: string, shadow?: string) {
  const dark = shadow ?? null
  const fh = h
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
    if (dark && w >= 3) {
      // cień bez ostrej granicy: od strony ognia go nie ma, w stronę lewej krawędzi gęstnieje do pełnego
      // pełny cień zajmuje większą część drzewa, a przejście do koloru drzewa jest krótkie (ale bez linii)
      g.fillStyle = dark
      for (let i = 0; i < w; i++) {
        const t = Math.min(1, (0.8 - i / (w - 1)) / 0.3)
        if (t <= 0) break
        g.globalAlpha = t * t * (3 - 2 * t)
        g.fillRect(x0 + i, top + yy, 1, 1)
      }
      g.globalAlpha = 1
    }
    if (edge && tierPos > 0.35) {
      g.fillStyle = edge
      g.fillRect(x0 + w - 1, top + yy, 1, 1)
    }
  }
}

const HORIZON = 82
/** Dwa pasma gór za lasem: dalsze jaśniejsze (mgła powietrzna), stoki od strony księżyca lekko rozjaśnione. */
function ridge(x: number, k: number): number {
  const tri = (v: number) => Math.abs(((v % 2) + 2) % 2 - 1)
  return k === 0
    ? 13 + tri(x / 47 + 0.3) * 15 + tri(x / 19 + 0.8) * 5 + tri(x / 7.3) * 2
    : 9 + tri(x / 31 + 1.1) * 11 + tri(x / 13 + 0.2) * 5 + tri(x / 5.1) * 1.5
}
function mountains(g: CanvasRenderingContext2D, x0: number, x1: number) {
  for (const k of [0, 1])
    for (let x = x0; x < x1; x++) {
      const h = Math.round(ridge(x, k))
      const lit = ridge(x + 1, k) < ridge(x - 1, k)
      const snow = k === 0 ? h * 0.34 + Math.sin(x * 1.7) * 1.5 + Math.sin(x * 0.6) * 1.5 : 0
      for (let i = 0; i < h; i++) {
        const y = HORIZON - 8 - h + i
        const near = i / h
        g.fillStyle = k === 0 ? (lit ? (i < snow ? '#31477a' : '#22355f') : i < snow * 0.6 ? '#22355f' : '#192950') : lit && near < 0.5 ? '#182849' : '#121e3c'
        g.fillRect(x, y, 1, 1)
      }
      g.fillStyle = k === 0 ? '#121e3c' : '#0e1830'
      g.fillRect(x, HORIZON - 8, 1, 8)
    }
}
const MOON = { x: 262, y: 24, r: 11 }

/**
 * Tło i las przy horyzoncie. Przy poszerzonej scenie (left, top > 0) płótna są większe, a rysunek
 * przesunięty, więc współrzędne sceny się nie zmieniają: poszerzenie leży na ujemnych x i y.
 */
function buildBackground(left = 0, top = 0): { bg: HTMLCanvasElement; trees: HTMLCanvasElement } {
  const c = makeCanvas(W + left, H + top)
  const g = c.getContext('2d')!
  const trees = makeCanvas(W + left, H + top)
  const tg = trees.getContext('2d')!
  g.translate(left, top)
  tg.translate(left, top)
  const r = rng(1337)

  const sky = ['#04060f', '#070c1c', '#0c142e', '#132145', '#1d3260']
  for (let y = 0; y < HORIZON; y++) {
    const f = (y / HORIZON) * (sky.length - 1)
    const i = Math.floor(f)
    const fr = f - i
    for (let x = 0; x < W; x++) {
      g.fillStyle = bayer(x, y) < fr ? sky[Math.min(i + 1, sky.length - 1)] : sky[i]
      g.fillRect(x, y, 1, 1)
    }
  }

  // delikatna Droga Mleczna: rzadki pas pyłu po skosie nieba
  for (let y = 0; y < 62; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.abs(y - (6 + x * 0.16)) / 12
      if (d < 1 && r() < (1 - d) * 0.09) {
        g.fillStyle = r() < 0.3 ? '#2a3358' : '#1c2444'
        g.fillRect(x, y, 1, 1)
      }
    }
  for (let k = 0; k < 110; k++) {
    const x = Math.floor(r() * W)
    const y = Math.floor(r() * 64)
    if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 9) continue
    const v = r()
    g.fillStyle = v < 0.06 ? '#ffe9c4' : v < 0.12 ? '#cfe0ff' : v < 0.2 ? '#eef2ff' : v < 0.5 ? '#8f9cc8' : '#46507a'
    g.fillRect(x, y, 1, 1)
  }

  // księżyc
  const mx = MOON.x
  const my = MOON.y
  const R = MOON.r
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

  mountains(g, 0, W)
  // odległe wzgórza
  g.fillStyle = '#0b1428'
  for (let x = 0; x < W; x++) {
    const h = 10 + Math.sin(x / 37) * 4 + Math.sin(x / 13 + 1) * 2
    g.fillRect(x, HORIZON - 12 - Math.round(h), 1, Math.round(h) + 12)
  }

  for (let x = -6; x < W + 6; x += 4 + Math.floor(r() * 5)) {
    drawPine(tg, x, HORIZON - 2 + Math.floor(r() * 3), 16 + Math.floor(r() * 18), '#0b1526')
  }
  for (let x = -8; x < W + 8; x += 7 + Math.floor(r() * 8)) {
    // przy lewej i prawej krawędzi las przechodzi w ciemniejszy
    const edge = Math.abs(x - W / 2) / (W / 2) > 0.55
    // najwyższa sosna po lewej (wylosowana przy x=39) stoi przesunięta w lewo, za sąsiednią
    const tx = x === 39 ? 29 : x
    // drzewa w tle po lewej od ogniska są jednolite (bez jasnej krawędzi), po prawej zostają jak były
    const hi = tx < FIRE.x ? undefined : edge ? '#0a1812' : '#0f2219'
    drawPine(tg, tx, HORIZON + 4 + Math.floor(r() * 4), 26 + Math.floor(r() * 32), edge ? '#050c09' : '#07100d', hi)
  }
  // po lewej w oddali brakowało wyższego drzewa (po prawej las wychodzi tu wyżej)
  drawPine(tg, 50, HORIZON + 9, 36, '#050c09')
  // ciemna sosna za lewymi świeczkami — w warstwie lasu, więc mgła przechodzi przed nią
  drawPine(tg, 38, HORIZON, 28, '#040a07')
  drawPine(tg, 21, HORIZON + 10, 52, '#050c09')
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
        const n = Math.sin(x / 9 + Math.sin(y / 5) * 2) + Math.sin(y / 4.2 + x / 23)
        const tone = 1 - e + n * 0.09
        g.fillStyle = r() < 0.05 ? '#4a3c28' : bayer(x, y) < (tone - 0.35) * 1.7 ? '#33281a' : '#241d13'
        g.fillRect(x, y, 1, 1)
      }
    }
  }
  // kępki trawy na skraju polany i pojedyncze źdźbła w środku
  for (let k = 0; k < 210; k++) {
    const a = r() * Math.PI * 2
    const f = k < 150 ? 0.86 + r() * 0.2 : 0.45 + r() * 0.35
    const x = Math.round(FIRE.x + Math.cos(a) * crx * f)
    const y = Math.round(FIRE.y + 6 + Math.sin(a) * cry * f)
    if (y < HORIZON + 6 || y > H - 3) continue
    const toFire = x < FIRE.x ? 1 : -1
    g.fillStyle = '#1b3a22'
    g.fillRect(x, y - 1, 1, 2)
    g.fillRect(x - toFire, y, 1, 1)
    g.fillStyle = '#3c5f30'
    g.fillRect(x + toFire, y - (r() < 0.5 ? 2 : 1), 1, 2)
  }
  // kłody do siedzenia po obu stronach ognia: tu nigdy nie stoi żadna postać
  for (const [lx, ly, w, dir] of [
    [FIRE.x - 46, FIRE.y + 6, 24, 1],
    [FIRE.x + 24, FIRE.y + 4, 17, -1],
  ] as const) {
    g.fillStyle = 'rgba(0,0,0,0.45)'
    g.fillRect(lx - (dir > 0 ? 4 : 0), ly + 5, w + 4, 2)
    g.fillStyle = '#120b07'
    g.fillRect(lx, ly - 1, w, 7)
    g.fillStyle = '#4a2f1c'
    g.fillRect(lx + 1, ly, w - 2, 5)
    g.fillStyle = '#7a5232'
    g.fillRect(lx + 1, ly, w - 2, 2)
    g.fillStyle = '#a87444'
    for (let i = 2; i < w - 3; i += 1) if (r() < 0.6) g.fillRect(lx + i, ly, 1, 1)
    g.fillStyle = '#341f12'
    for (let i = 3; i < w - 3; i += 4) g.fillRect(lx + i, ly + 3, 2, 1)
    const ex = dir > 0 ? lx + w - 5 : lx
    g.fillStyle = '#120b07'
    g.fillRect(ex, ly - 1, 5, 7)
    g.fillStyle = '#c08a54'
    g.fillRect(ex + 1, ly, 3, 5)
    g.fillStyle = '#8a5c36'
    g.fillRect(ex + 2, ly + 1, 1, 3)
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
  // popiół
  g.fillStyle = '#2a2523'
  g.fillRect(FIRE.x - 9, FIRE.y - 1, 18, 3)
  g.fillStyle = '#1e1a18'
  g.fillRect(FIRE.x - 7, FIRE.y + 1, 14, 1)
  // polana ułożone w stożek: ciemny spód, jaśniejszy wierzch, jasne słoje na końcach
  const log = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n)
      const y = Math.round(y0 + ((y1 - y0) * i) / n)
      g.fillStyle = '#2b1a10'
      g.fillRect(x, y, 2, 2)
      g.fillStyle = '#5a3a22'
      g.fillRect(x, y, 2, 1)
    }
    g.fillStyle = '#a07850'
    g.fillRect(x0, y0, 2, 2)
    g.fillStyle = '#6b4a2e'
    g.fillRect(x0 + 1, y0 + 1, 1, 1)
  }
  log(FIRE.x - 10, FIRE.y, FIRE.x - 1, FIRE.y - 8)
  log(FIRE.x + 9, FIRE.y, FIRE.x, FIRE.y - 8)
  log(FIRE.x - 6, FIRE.y + 1, FIRE.x + 1, FIRE.y - 6)
  log(FIRE.x + 5, FIRE.y + 1, FIRE.x - 1, FIRE.y - 6)
  if (left || top) drawExtension(g, tg, left, top)
  return { bg: c, trees }
}

/**
 * Dalszy ciąg lasu na lewo od sceny i nieba nad nią. Rysowany w tych samych warstwach co reszta
 * (niebo i ziemia w tle, drzewa w warstwie lasu), więc przechodzi przez nie ta sama mgła
 * i to samo światło ogniska — nie ma szwu.
 */
function drawExtension(g: CanvasRenderingContext2D, tg: CanvasRenderingContext2D, left: number, top: number) {
  const r = rng(4242)
  const out = (x: number, y: number) => x < 0 || y < 0
  const sky = ['#04060f', '#070c1c', '#0c142e', '#132145', '#1d3260']
  for (let y = -top; y < H; y++)
    for (let x = -left; x < W; x++) {
      if (!out(x, y)) continue
      if (y < HORIZON) {
        const f = (Math.max(0, y) / HORIZON) * (sky.length - 1)
        const i = Math.floor(f)
        g.fillStyle = bayer(x, y) < f - i ? sky[Math.min(i + 1, sky.length - 1)] : sky[i]
      } else {
        const f = (y - HORIZON) / (H - HORIZON)
        g.fillStyle = bayer(x, y) < f ? '#0f1f14' : '#0a150e'
      }
      g.fillRect(x, y, 1, 1)
    }
  // Droga Mleczna i gwiazdy
  for (let y = -top; y < 62; y++)
    for (let x = -left; x < W; x++) {
      if (!out(x, y)) continue
      const d = Math.abs(y - (6 + x * 0.16)) / 12
      if (d < 1 && r() < (1 - d) * 0.09) {
        g.fillStyle = r() < 0.3 ? '#2a3358' : '#1c2444'
        g.fillRect(x, y, 1, 1)
      }
    }
  const area = left * (64 + top) + W * top
  for (let k = 0; k < Math.round(area * 0.0054); k++) {
    const x = Math.floor(r() * (W + left)) - left
    const y = Math.floor(r() * (64 + top)) - top
    if (!out(x, y)) continue
    const v = r()
    g.fillStyle = v < 0.06 ? '#ffe9c4' : v < 0.12 ? '#cfe0ff' : v < 0.2 ? '#eef2ff' : v < 0.5 ? '#8f9cc8' : '#46507a'
    g.fillRect(x, y, 1, 1)
  }
  for (let k = 0; k < Math.round(left * (H - HORIZON) * 0.006); k++) {
    const x = -1 - Math.floor(r() * left)
    const y = HORIZON + 2 + Math.floor(r() * (H - HORIZON))
    g.fillStyle = r() < 0.6 ? '#173321' : '#050b07'
    g.fillRect(x, y, 1, r() < 0.4 ? 2 : 1)
  }
  mountains(g, -left, 0)
  // wzgórza
  g.fillStyle = '#0b1428'
  for (let x = -left; x < 0; x++) {
    const h = 10 + Math.sin(x / 37) * 4 + Math.sin(x / 13 + 1) * 2
    g.fillRect(x, HORIZON - 12 - Math.round(h), 1, Math.round(h) + 12)
  }
  // las: te same kolory co w scenie; im dalej od ogniska, tym ciemniej (robi to wspólne światło).
  // W głębi lasu nie ma światła ogniska, więc drzewa nie mają jasnej krawędzi ani cienia: są jednego koloru.
  tg.save()
  tg.beginPath()
  tg.rect(-left, -top, left, H + top)
  tg.clip()
  for (let x = -left - 6; x < 2; x += 4 + Math.floor(r() * 5)) drawPine(tg, x, HORIZON - 2 + Math.floor(r() * 3), 16 + Math.floor(r() * 18), '#0b1526')
  for (let x = -left - 8; x < 2; x += 7 + Math.floor(r() * 8))
    drawPine(tg, x, HORIZON + 4 + Math.floor(r() * 4), 26 + Math.floor(r() * 32), '#050c09')
  const BACK = '#071009'
  const FRONT = '#040906'
  for (let x = -left - 6; x < 2; x += 4 + Math.floor(r() * 6))
    drawPine(tg, x, HORIZON + 12 + Math.floor(r() * 10), 30 + Math.floor(r() * 26) + (r() < 0.18 ? 14 : 0), BACK)
  for (let x = -left; x < 0; x++) {
    const yTop = 116 + Math.round(Math.sin(x / 9) * 3 + Math.sin(x / 4.3) * 2)
    tg.fillStyle = FRONT
    tg.fillRect(x, yTop, 1, H - yTop)
  }
  for (let x = -left - 4; x < -2; x += 8 + Math.floor(r() * 9)) drawPine(tg, x, 108 + Math.floor(r() * 18), 48 + Math.floor(r() * 28), FRONT)
  for (let x = -left + 6; x < -10; x += 26 + Math.floor(r() * 18)) drawPine(tg, x, H + 16, 110 + Math.floor(r() * 40), '#030605')
  tg.restore()
}

/**
 * Ciemność na poszerzeniu sceny (stała: tak daleko od ogniska jego migotanie już nic nie zmienia).
 * Ten sam wzór co maska sceny, więc na granicy nie ma skoku; dalej w lewo las schodzi prawie do czerni.
 */
function buildExtensionShade(left: number, top: number): HTMLCanvasElement {
  const CW = W + left
  const CH = H + top
  const c = makeCanvas(CW, CH)
  const g = c.getContext('2d')!
  const img = g.createImageData(CW, CH)
  const d = img.data
  for (let Y = 0; Y < CH; Y++)
    for (let X = 0; X < CW; X++) {
      const x = X - left
      const y = Y - top
      if (x >= 0 && y >= 0) continue
      const a = maskAlpha(x, y, 92)
      const q = Math.min(6, Math.floor(a * 6 + bayer(x, y))) / 6
      // poniżej nieba las dalej od ogniska ciemnieje aż do prawie czerni
      const t = Math.min(1, Math.max(0, -x / (left * 0.85)))
      const deep = t * t * (3 - 2 * t) * Math.min(1, Math.max(0, (y - 30) / 40))
      const k = q * (0.76 + 0.22 * deep)
      const i = (Y * CW + X) * 4
      d[i] = 4
      d[i + 1] = 6
      d[i + 2] = 14
      // drobny dithering przezroczystości: przy płynnie zmieniającej się alfie zaokrąglenia ciemnego koloru
      // układały się w pionowe pasy (lekko zielone na jaśniejszych monitorach)
      const n = (((X * 73856093) ^ (Y * 19349663)) >>> 0) % 1000 / 1000 - 0.5
      d[i + 3] = Math.max(0, Math.min(255, Math.round(k * 255 + n * 20)))
    }
  g.putImageData(img, 0, 0)
  return c
}

function buildForeground(left = 0, top = 0): HTMLCanvasElement {
  const c = makeCanvas(W + left, H + top)
  const g = c.getContext('2d')!
  g.translate(left, top)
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

/**
 * Las wzdłuż ramek: kępa 3 drzew z każdej strony, w tym samym stylu co las przy horyzoncie,
 * tylko ciemniejsza, lekko wystająca zza krawędzi. Rysowany na samym wierzchu, nad mgłą.
 * Dół zostaje bez zmian.
 */
function buildEdgeForest(left = 0, top = 0): HTMLCanvasElement {
  const c = makeCanvas(W + left, H + top)
  const g = c.getContext('2d')!
  g.translate(left, top)
  const BACK = '#071009'
  const FRONT = '#040906'
  const EDGE = '#0c1a12'
  // drawPine rozjaśnia prawą krawędź, czyli tę od strony polany dla drzew po lewej
  const cluster = (gg: CanvasRenderingContext2D, trees: [number, number, number, boolean][], shadow?: string) => {
    for (const [cx, base, h, front] of trees) drawPine(gg, cx, base, h, front ? FRONT : BACK, EDGE, shadow)
  }
  // obie strony mają taką samą kępę; lewa stoi kilka pikseli niżej, żeby nie były lustrzanym odbiciem
  const CLUSTER: [number, number, number, boolean][] = [
    [13, 86, 40, false],
    [-2, 104, 64, true],
    [9, 112, 46, true],
  ]
  // po lewej jeszcze jedna sosna, schowana za najjaśniejszą sosną kępy: wystaje tylko jej czubek
  // (niżej jest szersza od tamtej, więc rysujemy tylko górę)
  // lewa kępa na osobnym płótnie: z cieniem, a u góry przyciemniona do odcienia lasu w tle, żeby się nie wyróżniała
  const L = makeCanvas(W + left, H + top)
  const lg = L.getContext('2d')!
  lg.translate(left, top)
  lg.save()
  lg.beginPath()
  lg.rect(0, 0, 40, 60)
  lg.clip()
  drawPine(lg, 7, 90, 40, '#030805', '#060d08', TREE_SHADOW)
  lg.restore()
  cluster(
    lg,
    CLUSTER.map(([cx, base, h, f]) => [cx - 1, base + 10, h, f]),
    TREE_SHADOW,
  )
  lg.globalCompositeOperation = 'source-atop'
  const fade = lg.createLinearGradient(0, 46, 0, 128)
  fade.addColorStop(0, 'rgba(5,8,13,0.85)')
  fade.addColorStop(1, 'rgba(5,8,13,0.2)')
  lg.fillStyle = fade
  lg.fillRect(-left, -top, W + left, H + top)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(L, 0, 0)
  g.restore()
  // prawe drzewa: rysowane jak lewe, potem odbite w poziomie
  const tmp = makeCanvas(W, H)
  cluster(tmp.getContext('2d')!, CLUSTER)
  g.save()
  g.translate(W, 0)
  g.scale(-1, 1)
  g.drawImage(tmp, 0, 0)
  g.restore()
  return c
}

/** Miękka mgła: smugi z płynnym zanikiem (bez szachownicy), zapętlone w poziomie. */
function buildFog(): HTMLCanvasElement {
  const FH = 30
  const c = makeCanvas(W, FH)
  const g = c.getContext('2d')!
  const img = g.createImageData(W, FH)
  const a = new Float32Array(W * FH)
  const r = rng(5)
  for (let k = 0; k < 34; k++) {
    const cx = r() * W
    const cy = 8 + r() * 14
    const rx = 18 + r() * 36
    const ry = 3 + r() * 4
    const str = 0.5 + r() * 0.5
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y < 0 || y >= FH) continue
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
        if (e >= 1) continue
        const i = y * W + (((x % W) + W) % W)
        a[i] = Math.min(1, a[i] + (1 - e) ** 2 * str)
      }
    }
  }
  for (let i = 0; i < a.length; i++) {
    img.data[i * 4] = 169
    img.data[i * 4 + 1] = 189
    img.data[i * 4 + 2] = 181
    // kilka poziomów jasności, żeby pasowało do pikseli, ale bez kropek
    img.data[i * 4 + 3] = Math.round(Math.round(a[i] * 6) / 6 * 255)
  }
  g.putImageData(img, 0, 0)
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

/** Jak bardzo ciemność zakrywa dany punkt sceny (0 = jasno, 1 = całkiem ciemno). */
function maskAlpha(x: number, y: number, radius: number): number {
  const dx = x - FIRE.x
  const dy = (y - (FIRE.y - 4)) * 1.55
  const dist = Math.sqrt(dx * dx + dy * dy) / radius
  let a = Math.min(1, Math.max(0, (dist - 0.5) / 1.3))
  const vx = (x - W / 2) / (W / 2)
  const vy = (y - H / 2) / (H / 2)
  a = Math.min(1, a + Math.max(0, Math.sqrt(vx * vx * 0.8 + vy * vy) - 0.82) * 0.9)
  if (y < HORIZON) {
    // linia lasu przy krawędziach ciemnieje razem z polaną pod nią (niebo i księżyc bez zmian)
    const ex = Math.abs(x - W / 2) / (W / 2)
    const edge = Math.max(0, ex - 0.45) * 1.4 * Math.min(1, Math.max(0, (y - 42) / 24))
    a = Math.min(a, 0.22 + Math.max(0, (y - 48) / 34) * 0.6 + edge)
  }
  return a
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
      const dist = Math.sqrt((x - cx) ** 2 + ((y - cy) * 1.55) ** 2) / radius
      const a = maskAlpha(x, y, radius)
      const b = bayer(x, y)
      const q = Math.min(LEVELS, Math.floor(a * LEVELS + b)) / LEVELS
      const i = (y * W + x) * 4
      if (q === 0 && dist < 0.6) {
        const w = 1 - dist / 0.6
        const lv = Math.floor(w * 4 + b)
        d[i] = 255
        d[i + 1] = 138 + lv * 9
        d[i + 2] = 48 + lv * 6
        d[i + 3] = [8, 26, 44, 60, 72][lv]
      } else {
        d[i] = 4
        d[i + 1] = 6
        d[i + 2] = 14
        d[i + 3] = Math.round(q * 0.76 * 255)
      }
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

/** kilka świeczek w tylnych rogach polany, pod linią lasu: tu nie stoi żadna postać przy 3–12 graczach */
const CANDLES: [number, number][] = [
  [43, 97],
  [46, 94],
  // prawa: na polanie między postaciami z prawej strony (przy 6 graczach między górną a dolną)
  [271, 124],
  // i dwie z tyłu po prawej, na lewo od tej środkowej
  [262, 95],
  [265, 92],
  // i jedna niżej po lewej, częściowo za dużą sosną z przodu (odpowiednik tej środkowej po prawej)
  [30, 127],
]

const FLAME = ['#fff6c2', '#ffd34d', '#ff8a1f', '#d9381e', '#3a2424']
const FLAME_RED = ['#ffe3ea', '#ff4d6d', '#c9184a', '#6a0a2a', '#22060f']

/** Poszerzenie sceny (w pikselach sceny): las na lewo od polany i niebo nad nią, pod interfejs. */
export interface SceneExtension {
  left: number
  top: number
}

export class ForestRenderer {
  private g: CanvasRenderingContext2D
  private ext: SceneExtension
  private bg: HTMLCanvasElement
  private trees: HTMLCanvasElement
  private extShade: HTMLCanvasElement | null
  private fogTmp: HTMLCanvasElement
  private fogSil: HTMLCanvasElement
  private fg: HTMLCanvasElement
  private edge: HTMLCanvasElement
  /** pomocnicze płótno: kawałek mgły nakładany na świeczki z tyłu polany */
  private veil = makeCanvas(40, 30)
  private patch = makeCanvas(24, 20)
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
  private hoverAt = 0
  private fired = new Set<string>()
  private silent = false
  private ended = false
  private shake = 0
  private raf = 0
  private last = 0
  private now = 0
  /** klatka przy złapaniu impostora (ustawiana w każdej klatce animacji) */
  private cage: { x: number; y: number } | null = null
  /** wykrzykniki nad głowami, gdy impostor się ujawnia */
  private alarm = false
  private star: { x: number; y: number; vx: number; vy: number; life: number } | null = null
  private twinkles = Array.from({ length: 40 }, () => {
    let x = 0
    let y = 0
    do {
      x = Math.floor(Math.random() * W)
      y = Math.floor(Math.random() * 62)
    } while (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 9)
    const v = Math.random()
    return { x, y, ph: Math.random() * 9, sp: 380 + Math.random() * 500, tint: v < 0.15 ? '255,236,200' : v < 0.3 ? '205,222,255' : '235,240,255' }
  })
  /** podmuch wiatru: początek, następny i przesunięcie mgły */
  private gustAt = -1e9
  private nextGust = performance.now() + 12000 + Math.random() * 15000
  private windShift = 0
  /** błysk księżyca */
  private glintAt = -1e9
  private nextGlint = performance.now() + 6000 + Math.random() * 10000
  private cloud = buildCloud()

  private drawSky(now: number, dt: number) {
    const g = this.g
    for (const t of this.twinkles) {
      const b = Math.sin(now / t.sp + t.ph * 7)
      if (b < 0.55) continue
      g.fillStyle = `rgba(${t.tint},${Math.min(1, (b - 0.55) * 2.2)})`
      g.fillRect(t.x, t.y, 1, 1)
      if (b > 0.96) {
        g.fillStyle = `rgba(${t.tint},${(b - 0.96) * 14})`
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
    const span = W + this.ext.left + 120
    const cx = ((now / 260) % span) - 60 - this.ext.left
    g.globalAlpha = 0.75
    g.drawImage(this.cloud, Math.round(cx), 14)
    g.drawImage(this.cloud, Math.round(((now / 420 + 170) % span) - 60 - this.ext.left), 26)
    g.globalAlpha = 1
  }

  constructor(canvas: HTMLCanvasElement, ext: SceneExtension = { left: 0, top: 0 }) {
    this.ext = ext
    const { left, top } = ext
    canvas.width = W + left
    canvas.height = H + top
    this.g = canvas.getContext('2d')!
    this.g.imageSmoothingEnabled = false
    const back = buildBackground(left, top)
    this.bg = back.bg
    this.trees = back.trees
    this.extShade = left || top ? buildExtensionShade(left, top) : null
    this.fg = buildForeground(left, top)
    this.edge = buildEdgeForest(left, top)
    this.fogTmp = makeCanvas(W + left, H + top)
    // sylwetki drzew, przed którymi nie ma mgły: pełne po lewej, zanikające w stronę środka polany
    this.fogSil = makeCanvas(W + left, H + top)
    const sg = this.fogSil.getContext('2d')!
    sg.drawImage(this.trees, 0, 0)
    sg.drawImage(this.fg, 0, 0)
    sg.globalCompositeOperation = 'source-in'
    const ramp = sg.createLinearGradient(left + 40, 0, left + 120, 0)
    ramp.addColorStop(0, 'rgba(0,0,0,1)')
    ramp.addColorStop(1, 'rgba(0,0,0,0)')
    sg.fillStyle = ramp
    sg.fillRect(0, 0, W + left, H + top)
    // migoczące gwiazdy także na dorysowanym niebie
    const extra = Math.round(((left * (62 + top) + W * top) / (W * 62)) * 40)
    for (let k = 0; k < extra; k++) {
      let x = 0
      let y = 0
      do {
        x = Math.floor(Math.random() * (W + left)) - left
        y = Math.floor(Math.random() * (62 + top)) - top
      } while (x >= 0 && y >= 0)
      const v = Math.random()
      this.twinkles.push({ x, y, ph: Math.random() * 9, sp: 380 + Math.random() * 500, tint: v < 0.15 ? '255,236,200' : v < 0.3 ? '205,222,255' : '235,240,255' })
    }
  }

  /** Pas mgły zapętlony w poziomie, pokrywający całą (także poszerzoną) szerokość sceny. */
  /**
   * Pas mgły zapętlony w poziomie, na całą (także poszerzoną) szerokość. Po lewej mgła leży za drzewami:
   * tam, gdzie są drzewa, jest wycinana (płynnie: po prawej stronie zostaje przed nimi).
   */
  private fogBand(off: number, y: number) {
    const { left, top } = this.ext
    const t = this.fogTmp.getContext('2d')!
    t.setTransform(1, 0, 0, 1, 0, 0)
    t.globalCompositeOperation = 'source-over'
    t.clearRect(0, 0, this.fogTmp.width, this.fogTmp.height)
    t.setTransform(1, 0, 0, 1, left, top)
    for (let x = -off - W; x < W; x += W) if (x + W > -left) t.drawImage(this.fog, x, y)
    t.setTransform(1, 0, 0, 1, 0, 0)
    t.globalCompositeOperation = 'destination-out'
    t.drawImage(this.fogSil, 0, 0)
    t.globalCompositeOperation = 'source-over'
    this.g.drawImage(this.fogTmp, -left, -top)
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
    if (p.hoverId !== prev.hoverId) this.hoverAt = now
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

  /** Przemiana w potwora: chmura ciemnego dymu, wstrząs i wzrost sylwetki. */
  private morph(imp: Actor, t: number, at: number) {
    imp.monster = t > at
    imp.grow = Math.min(1, Math.max(0, (t - at) / 260))
    if (t > at)
      this.once('morph', () => {
        this.shake = 4
        this.burst(imp.x, imp.y - 10, ['#1a0e13', '#3a0410', '#5a1220', '#0b0507', '#ff2a2a'], 36, 'poof')
      })
  }

  /** Impostor wygrywa: przemiana, ognisko gaśnie, w ciemności zabija wszystkich naraz. */
  private kill(t: number, A: Actor[], impIdx: number) {
    const imp = A[impIdx]
    const DARK = 1400
    const HIT = 1800
    this.morph(imp, t, 500)
    if (t > 500) this.once('laugh', sfx.impostor)
    let fire = t < DARK ? 1 - 0.6 * Math.min(1, t / DARK) : t < HIT ? 0.1 : 0.45 + Math.min(1, (t - HIT) / 900) * 0.85
    let dark = 0
    if (t > DARK - 250 && t < HIT) dark = Math.min(1, (t - DARK + 250) / 250) * 0.93
    else if (t >= HIT) dark = Math.max(0, 0.93 - (t - HIT) / 160)
    // w ciemności przenosi się przed ognisko
    if (t >= DARK) {
      imp.x = FIRE.x
      imp.y = FIRE.y + 22
    }
    for (const v of A) {
      if (v === imp) continue
      if (t >= HIT) {
        v.dead = true
        v.deadFor = t - HIT
      } else if (t > 400) {
        v.fear = true
        v.x = v.hx + (Math.random() < 0.25 ? (Math.random() < 0.5 ? -1 : 1) : 0)
      }
    }
    if (t >= HIT)
      this.once('hit', () => {
        this.shake = 8
        for (const v of A) {
          if (v === imp) continue
          this.slashes.push({ x: v.hx, y: v.hy - 9, t: this.now })
          this.burst(v.hx, v.hy - 8, ['#b3141f', '#7d0e15', '#e0303a'], 16, 'blood')
        }
        sfx.slash()
        sfx.flare()
      })
    const flash = t >= HIT && t < HIT + 140 ? 1 - (t - HIT) / 140 : 0
    if (t > HIT + 2400 && !this.ended) {
      this.ended = true
      this.props.onEnd?.()
    }
    return { fire, red: t >= HIT, flies: Math.max(0, 1 - t / 1200), dark, flash }
  }

  /** Impostor złapany: przemiana, wszyscy wskazują go wykrzyknikiem, z góry spada klatka. */
  private caught(t: number, A: Actor[], impIdx: number) {
    const imp = A[impIdx]
    const ALARM = 700
    const DROP = 1500
    const FALL = 330
    this.morph(imp, t, 500)
    if (t > 500) this.once('reveal', sfx.impostor)
    this.alarm = t > ALARM && t < DROP + FALL + 500
    const landed = t >= DROP + FALL
    for (const a of A) {
      if (a === imp) continue
      // najpierw cofają się o krok, po złapaniu podchodzą bliżej i się cieszą
      const back = Math.min(1, Math.max(0, (t - ALARM) / 300)) * 0.07
      const near = landed ? Math.min(1, (t - DROP - FALL - 300) / 700) * 0.2 : 0
      const f = Math.max(0, near) - (landed ? 0 : back)
      a.x = a.hx + (imp.hx - a.hx) * f
      a.y = a.hy + (imp.hy - a.hy) * f
      if (t > ALARM && !landed) a.fear = true
      if (t > DROP + FALL + 300) a.cheer = true
    }
    if (t > 1000 && !landed) imp.x = imp.hx + (Math.random() - 0.5) * 2
    if (t >= DROP) {
      const f = Math.min(1, (t - DROP) / FALL)
      // klatka spada spoza kadru: przy poszerzonej scenie zaczyna nad dorysowanym niebem
      const y0 = -12 - this.ext.top
      this.cage = { x: imp.hx, y: y0 + (imp.hy + 1 - y0) * f * f }
    }
    if (landed) {
      this.once('cage', () => {
        sfx.thud()
        this.shake = 6
        this.burst(imp.hx, imp.hy, ['#5a5048', '#3a342e', '#7a6e60'], 26, 'poof')
      })
      // co jakiś czas potwór szarpie pręty
      const since = t - DROP - FALL
      const k = Math.floor(since / 900)
      if (since % 900 < 160 && k >= 1) {
        imp.x = imp.hx + (Math.random() < 0.5 ? -1 : 1)
        if (this.cage) this.cage.x = imp.hx + (Math.random() < 0.5 ? -1 : 0)
        if (k <= 4) this.once(`rattle${k}`, sfx.rattle)
      }
    }
    const fire = landed ? 1 + Math.min(1, (t - DROP - FALL) / 500) * 0.25 : 1
    if (t > DROP + FALL + 2000 && !this.ended) {
      this.ended = true
      this.props.onEnd?.()
    }
    return { fire, red: false, flies: 1, dark: 0, flash: 0 }
  }

  /**
   * Którą stroną postać stoi: na dole koła tyłem, u góry przodem; oświetlona strona peleryny
   * patrzy w ogień. Po najechaniu postać odwraca się do gracza (tyłem → przodem, przodem → w drugą stronę).
   */
  private facing(a: Actor) {
    const hovered = a.id === this.props.hoverId && this.props.mode === 'idle' && !a.monster
    const back = a.hy > FIRE.y + 6
    return { back: back && !hovered, flip: (a.hx < FIRE.x) !== (hovered && !back), hovered }
  }

  private drawCage(x: number, bottom: number) {
    const g = this.g
    const w = 26
    const h = 31
    const left = Math.round(x - w / 2)
    const top = Math.round(bottom - h)
    // lina, na której spadła klatka
    g.fillStyle = '#4a3a26'
    const sky = this.ext.top + 10
    g.fillRect(Math.round(x), -sky, 1, top + sky)
    // pręty
    for (let bx = left + 1; bx < left + w - 1; bx += 4) {
      g.fillStyle = '#1a120c'
      g.fillRect(bx, top + 2, 2, h - 4)
      g.fillStyle = bx < FIRE.x ? '#8a6440' : '#6b4a2e'
      g.fillRect(bx, top + 2, 1, h - 4)
    }
    // belki: góra i dół
    for (const [y, hh] of [
      [top, 3],
      [bottom - 2, 3],
    ] as const) {
      g.fillStyle = '#1a120c'
      g.fillRect(left - 1, y - 1, w + 2, hh + 1)
      g.fillStyle = '#5a3a22'
      g.fillRect(left, y, w, hh - 1)
      g.fillStyle = '#9a7048'
      g.fillRect(left, y, w, 1)
    }
  }

  private candle(x: number, y: number, now: number, k: number) {
    const g = this.g
    const fl = Math.sin(now / 80 + k * 3) + Math.sin(now / 29 + k * 1.3)
    const gr = g.createRadialGradient(x + 0.5, y - 3, 0, x + 0.5, y - 3, 8 + fl)
    gr.addColorStop(0, 'rgba(255,170,80,0.2)')
    gr.addColorStop(1, 'rgba(255,120,40,0)')
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = gr
    g.fillRect(x - 10, y - 13, 21, 21)
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = '#bfb49a'
    g.fillRect(x, y - 1, 1, 1)
    g.fillStyle = '#efe6cf'
    g.fillRect(x, y - 2, 1, 1)
    const up = fl > 1 ? 1 : 0
    g.fillStyle = '#ffb347'
    g.fillRect(x, y - 3 - up, 1, 1)
    g.fillStyle = fl > 0 ? '#fff6c2' : '#ffd34d'
    g.fillRect(x, y - 4 - up, 1, 1)
  }

  /** drobiazgi przy świeczkach: kamyki, grzybek, patyk, szyszka — oświetlone ich blaskiem */
  private candleNook(now: number, rightVisible: boolean, cornerVisible: boolean, lowLeftVisible: boolean) {
    const g = this.g
    const fl = Math.sin(now / 80) + Math.sin(now / 29)
    g.globalAlpha = 0.8 + fl * 0.05
    const px = (x: number, y: number, col: string, w = 1, h = 1) => {
      g.fillStyle = col
      g.fillRect(x, y, w, h)
    }
    // dwa kamyki
    px(37, 97, '#4a4036', 3, 2)
    px(37, 97, '#8a7860', 2, 1)
    px(40, 98, '#4a4036', 2, 1)
    px(40, 98, '#7a6a54')
    // grzybek
    px(34, 96, '#b9a888', 1, 2)
    px(33, 95, '#8a3a24', 3, 1)
    px(34, 94, '#a8472a')
    px(33, 95, '#d8c8a8')
    // patyk po prawej
    px(48, 98, '#4a3420', 3, 1)
    px(51, 97, '#4a3420')
    px(49, 98, '#6b4a2e')
    // przy prawej świeczce: szyszka i płaski kamyk (znikają razem z nią, gdy ktoś przed nią stoi)
    if (rightVisible) {
      const [rx, ry] = CANDLES[2]
      px(rx + 3, ry, '#5a3a22', 2, 3)
      px(rx + 3, ry, '#7a5232')
      px(rx + 4, ry + 1, '#3a2414')
      px(rx + 3, ry + 2, '#7a5232')
      px(rx - 3, ry + 1, '#4a4036', 3, 1)
      px(rx - 2, ry, '#8a7860', 2, 1)
    }
    // przy dolnej lewej świeczce: dwa płaskie kamyki
    if (lowLeftVisible) {
      const [lx, ly] = CANDLES[5]
      px(lx + 3, ly + 1, '#4a4036', 3, 1)
      px(lx + 4, ly, '#8a7860', 2, 1)
      px(lx + 7, ly + 2, '#4a4036', 2, 1)
    }
    // przy dwóch świeczkach z tyłu po prawej: mały brązowy grzybek
    if (cornerVisible) {
      const [cx, cy] = CANDLES[3]
      px(cx + 7, cy - 1, '#b9a888', 1, 2)
      px(cx + 6, cy - 2, '#6b4a2e', 3, 1)
      px(cx + 7, cy - 3, '#8a6040')
    }
    g.globalAlpha = 1
  }

  /** Nakłada kawałek pasa mgły (z miękkimi brzegami) na prostokąt sceny. */
  private fogVeil(off: number, x0: number, y0: number, w: number, h: number) {
    const v = this.veil
    const vg = v.getContext('2d')!
    vg.globalCompositeOperation = 'source-over'
    vg.clearRect(0, 0, v.width, v.height)
    vg.drawImage(this.fog, -off - x0, HORIZON - 12 - y0)
    vg.drawImage(this.fog, W - off - x0, HORIZON - 12 - y0)
    vg.globalCompositeOperation = 'destination-in'
    const gr = vg.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 2)
    gr.addColorStop(0, 'rgba(0,0,0,1)')
    gr.addColorStop(0.6, 'rgba(0,0,0,0.8)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    vg.fillStyle = gr
    vg.fillRect(0, 0, w, h)
    const g = this.g
    g.globalAlpha = 0.12
    g.drawImage(v, 0, 0, w, h, x0, y0, w, h)
    g.globalAlpha = 1
  }

  private updateParticles(dt: number, intensity: number, red: boolean, wind = 0) {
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
    // czasem polano strzeli snopem iskier
    if (intensity > 0.6 && Math.random() < 0.006 * dt) {
      const n = 4 + Math.floor(Math.random() * 4)
      for (let k = 0; k < n; k++)
        this.parts.push({
          kind: 'spark',
          x: FIRE.x + (Math.random() - 0.5) * 6,
          y: FIRE.y - 5,
          vx: (Math.random() - 0.5) * 1.2,
          vy: -(1 + Math.random() * 1.2),
          life: 0,
          max: 30 + Math.random() * 30,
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
        p.x += wind * (FIRE.y - p.y) * 0.02 * dt // płomień pochyla się na wietrze
      } else if (p.kind === 'spark') {
        p.x += Math.sin(p.life * 0.2) * 0.2 * dt + wind * 0.7 * dt
      } else if (p.kind === 'smoke') {
        p.x += wind * 0.8 * dt
      } else if (p.kind === 'leaf') {
        p.y += Math.sin(p.life * 0.15 + p.max) * 0.35 * dt
      } else if (p.kind === 'blood') {
        p.vy += 0.09 * dt
      } else if (p.kind === 'poof') {
        p.vx *= 0.95
        p.vy *= 0.95
        p.vy -= 0.01 * dt
      }
    }
    // liście i igliwie niesione podmuchem
    if (wind > 0.25 && Math.random() < wind * 0.35 * dt)
      this.parts.push({
        kind: 'leaf',
        x: -4,
        y: 70 + Math.random() * 100,
        vx: 1.6 + Math.random() * 1.6,
        vy: (Math.random() - 0.6) * 0.3,
        life: 0,
        max: 260,
        color: ['#6b5a34', '#4a5a2a', '#7a4a26', '#5a4a2a'][Math.floor(Math.random() * 4)],
      })
    this.parts = this.parts.filter((p) => p.life < p.max && p.x < W + 6)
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
        if (p.kind === 'leaf') g.fillRect(x, y, Math.sin(p.life * 0.3) > 0 ? 2 : 1, 1)
        else g.fillRect(x, y, p.kind === 'poof' ? 2 : 1, p.kind === 'poof' ? 2 : 1)
      }
    }
    g.globalAlpha = 1
  }

  private castShadow(x: number, y: number, fire: number) {
    const g = this.g
    const dx = x - FIRE.x
    const dy = (y - FIRE.y - 4) * 1.6
    const d = Math.hypot(dx, dy) || 1
    const ux = dx / d
    const uy = (dy / d) * 0.42
    const len = 26
    g.fillStyle = 'rgba(0,0,0,0.45)'
    g.fillRect(Math.round(x - 6), Math.round(y - 1), 12, 2)
    const seen = new Set<number>()
    for (let i = 0; i < len; i++) {
      const f = i / len
      const hw = 5.5 * (1 - f * 0.35)
      const cx = x + ux * i
      const cy = y + uy * i
      const px = -uy * 2.2
      const py = ux * 0.42
      const pl = Math.hypot(px, py) || 1
      for (let j = -hw; j <= hw; j += 0.5) {
        const X = Math.round(cx + (px / pl) * j)
        const Y = Math.round(cy + (py / pl) * j * 0.5)
        const key = X * 1000 + Y
        if (seen.has(key)) continue
        seen.add(key)
        if (bayer(X, Y) < f * 0.95) continue
        g.fillStyle = `rgba(4,4,8,${0.72 * Math.min(1, fire)})`
        g.fillRect(X, Y, 1, 1)
      }
    }
  }

  private rimTmp = makeCanvas(CANVAS_W, CANVAS_H)
  private rimLight(a: Actor, fire: number, red: boolean) {
    const face = this.facing(a)
    const spr = spriteFor(a.color, face.back ? 'back' : 'front', a.breathe)
    const t = this.rimTmp.getContext('2d')!
    t.setTransform(1, 0, 0, 1, 0, 0)
    t.globalCompositeOperation = 'source-over'
    t.clearRect(0, 0, CANVAS_W, CANVAS_H)
    if (face.flip) {
      t.translate(CANVAS_W, 0)
      t.scale(-1, 1)
    }
    t.globalAlpha = 0.42
    t.drawImage(spr, 0, 0)
    t.globalAlpha = 1
    t.setTransform(1, 0, 0, 1, 0, 0)
    t.globalCompositeOperation = 'source-atop'
    // światło pada od strony ognia: z boku, a na postaci z tyłu koła także od dołu
    const side = Math.max(-1, Math.min(1, (FIRE.x - a.x) / 45))
    const cx = CANVAS_W / 2 + side * 9
    const cy = face.back ? 7 : CANVAS_H - 5
    const gr = t.createRadialGradient(cx, cy, 0, cx, cy, 15)
    const c = red ? '255,90,100' : '255,178,92'
    gr.addColorStop(0, `rgba(${c},${0.75 * Math.min(1.1, fire)})`)
    gr.addColorStop(1, `rgba(${c},0)`)
    t.fillStyle = gr
    t.fillRect(0, 0, CANVAS_W, CANVAS_H)
    this.g.globalAlpha = a.alpha
    this.g.drawImage(this.rimTmp, Math.round(a.x - ANCHOR_X), Math.round(a.y - CANVAS_H + a.bob))
    this.g.globalAlpha = 1
  }

  private places = new Map<string, { x: number; y: number; from: { x: number; y: number }; at: number; dur: number; fresh: boolean }>()
  private walking = new Set<string>()
  private firstLayout = true
  /** Nowy gracz wychodzi z lasu na swoje miejsce, a reszta przesuwa się w kręgu, zamiast przeskakiwać. */
  private walk(A: Actor[], now: number) {
    this.walking.clear()
    for (const a of A) {
      let p = this.places.get(a.id)
      if (!p) {
        const ux = (a.hx - FIRE.x) / 100
        const from = { x: a.hx + ux * 70, y: a.hy + ((a.hy - FIRE.y - 4) / 34) * 22 }
        p = { x: a.hx, y: a.hy, from, at: this.firstLayout ? -1e9 : now, dur: 1500, fresh: true }
        this.places.set(a.id, p)
      } else if (p.x !== a.hx || p.y !== a.hy) {
        const t = Math.min(1, (now - p.at) / p.dur)
        p = { x: a.hx, y: a.hy, from: { x: p.from.x + (p.x - p.from.x) * t, y: p.from.y + (p.y - p.from.y) * t }, at: now, dur: 600, fresh: false }
        this.places.set(a.id, p)
      }
      const t = Math.min(1, Math.max(0, (now - p.at) / p.dur))
      if (t >= 1) continue
      this.walking.add(a.id)
      a.x = p.from.x + (p.x - p.from.x) * t
      a.y = p.from.y + (p.y - p.from.y) * t
      if (p.fresh) a.alpha = Math.min(1, t * 2.2)
    }
    const ids = new Set(A.map((a) => a.id))
    for (const id of [...this.places.keys()]) if (!ids.has(id)) this.places.delete(id)
    this.firstLayout = false
  }

  /** Rekwizyty żyją: para znad kubka, nuty z gitary, zarumieniona pianka, błysk korony. */
  private liveProps(A: Actor[], now: number) {
    const g = this.g
    const px = (x: number, y: number, c: string, w = 1, h = 1) => ((g.fillStyle = c), g.fillRect(Math.round(x), Math.round(y), w, h))
    for (const a of A) {
      if (a.dead || a.hidden || a.monster || this.walking.has(a.id)) continue
      const f = this.facing(a)
      const X = (cx: number) => Math.round(a.x - ANCHOR_X) + (f.flip ? CANVAS_W - 1 - cx : cx)
      const Y = (cy: number) => Math.round(a.y - CANVAS_H + a.bob) + cy
      const item = propFor(a.color)
      if (item === 'kubek' && !f.back)
        for (let k = 0; k < 3; k++) {
          const t = (now / 1500 + k / 3 + a.i * 0.3) % 1
          px(X(15 + Math.round(Math.sin(t * 7 + k))), Y(14 - t * 9), `rgba(225,235,245,${0.6 * (1 - t)})`)
        }
      if (item === 'gitara')
        for (let k = 0; k < 2; k++) {
          const t = (now / 2600 + k / 2 + a.i * 0.2) % 1
          const nx = X(19) + Math.round(Math.sin(t * 6) * 2)
          const ny = Y(6 - t * 13)
          const c = `rgba(255,214,120,${Math.min(1, 2.4 * (1 - t))})`
          px(nx, ny, c, 1, 4)
          px(nx - 1, ny + 3, c, 2, 1)
          px(nx + 1, ny, c, 1, 2)
        }
      if (item === 'pianka') {
        const hot = Math.sin(now / 900 + a.i) > 0
        px(X(0), Y(11), hot ? '#f0b266' : '#fff4e6', 1, 2)
      }
      if (HATS[lookOf(a.color).hat] === 'korona') {
        const t = (now / 1900 + a.i * 0.31) % 1
        if (t < 0.12) {
          px(X(11) - 1, Y(4), '#fffbe0', 3, 1)
          px(X(11), Y(3), '#fffbe0', 1, 3)
        }
      }
      if (HATS[lookOf(a.color).hat] === 'czolowka' && !f.back) {
        const gr = g.createRadialGradient(X(10) + 1, Y(8), 0, X(10) + 1, Y(8), 9)
        gr.addColorStop(0, 'rgba(255,240,190,0.4)')
        gr.addColorStop(1, 'rgba(255,240,190,0)')
        g.globalCompositeOperation = 'lighter'
        g.fillStyle = gr
        g.fillRect(X(10) - 9, Y(8) - 9, 20, 18)
        g.globalCompositeOperation = 'source-over'
      }
    }
  }

  /** Płomień jako jedna bryła z języków ognia (szum przesuwany w górę), w czterech tonach. */
  private flameBody(now: number, fire: number, red: boolean, wind: number) {
    const g = this.g
    const pal = red ? ['#ffe3ea', '#ff7d93', '#ff3558', '#a01038'] : ['#fff8d2', '#ffd75a', '#ff9524', '#dd4a1c']
    const hh = Math.round(27 * Math.min(1.35, Math.max(0.2, fire)))
    const t = now / 1000
    const noise = (x: number, y: number) =>
      Math.sin(x * 0.75 + Math.sin(y * 0.28 + t * 5.1) * 1.6 + t * 1.7) * 0.5 +
      Math.sin(x * 1.45 - y * 0.35 - t * 8.3) * 0.28 +
      Math.sin(y * 0.55 + t * 11 + x * 0.4) * 0.22
    for (let y = 0; y < hh; y++) {
      const f = y / hh
      const half = 9.5 * Math.min(1.2, fire) * Math.pow(1 - f, 0.72) * Math.min(1, 0.72 + f * 2.2)
      const sway = Math.sin(t * 3.1 + f * 3) * 1.6 * f + wind * f * f * 13
      for (let x = -12; x <= 12; x++) {
        const d = Math.abs(x - sway) / Math.max(0.6, half)
        const v = 1 - d + noise(x, y) * (0.22 + f * 0.5) - f * 0.22
        if (v < 0.06) continue
        g.fillStyle = v > 0.88 ? pal[0] : v > 0.56 ? pal[1] : v > 0.27 ? pal[2] : pal[3]
        g.fillRect(FIRE.x + x, FIRE.y - 1 - y, 1, 1)
      }
    }
  }

  private ring(x: number, y: number, color: string, now: number) {
    const g = this.g
    g.fillStyle = color
    const steps = 26
    for (let k = 0; k < steps; k++) {
      if ((k + Math.floor(now / 120)) % 3 === 0) continue
      const a = (k / steps) * Math.PI * 2
      g.fillRect(Math.round(x + Math.cos(a) * 10), Math.round(y + Math.sin(a) * 3.5), 1, 1)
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
      grow: 1,
      fear: false,
      cheer: false,
      breathe: false,
      alpha: 1,
    }))
    if (P.mode === 'idle') this.walk(actors, now)

    let fire = 1
    let red = false
    let flies = 1
    let dark = 0
    let flash = 0
    this.cage = null
    this.alarm = false
    const impIdx = actors.findIndex((a) => a.id === P.impostorId)
    if (impIdx >= 0 && P.mode === 'kill') ({ fire, red, flies, dark, flash } = this.kill(t, actors, impIdx))
    else if (impIdx >= 0 && P.mode === 'caught') ({ fire, red, flies, dark, flash } = this.caught(t, actors, impIdx))
    // (TS zawęża this.cage do null po wyzerowaniu powyżej, a ustawiają je metody animacji)
    const cage = this.cage as { x: number; y: number } | null

    for (const a of actors) {
      if (a.dead || a.fear) continue
      if (a.cheer) a.bob = Math.sin(now / 110 + a.i * 2) > 0 ? -3 : 0
      else if (a.id === P.turnId && P.mode === 'idle') a.bob = Math.sin(now / 140) > 0 ? -2 : 0
      else if (this.walking.has(a.id)) a.bob = Math.floor(now / 110) % 2 ? -2 : 0
      else a.breathe = Math.sin(now / 520 + a.i * 1.7) > 0.15
      // krótki podskok, gdy postać odwraca się po najechaniu
      if (a.id === P.hoverId && P.mode === 'idle' && now - this.hoverAt < 170) a.bob = -2
    }

    // podmuch wiatru co kilkadziesiąt sekund (tylko w spokojnej scenie)
    if (now > this.nextGust && P.mode === 'idle') {
      this.gustAt = now
      this.nextGust = now + 20000 + Math.random() * 25000
      sfx.wind()
    }
    const gu = (now - this.gustAt) / 3200
    const wind = gu >= 0 && gu < 1 ? Math.sin(Math.PI * gu) ** 2 : 0
    this.windShift += wind * 0.9 * dt
    // błysk księżyca
    if (now > this.nextGlint) {
      this.glintAt = now
      this.nextGlint = now + 12000 + Math.random() * 16000
    }

    const flick = Math.sin(now / 90) * 1.2 + Math.sin(now / 37) * 0.8 + (Math.random() - 0.5) * 1.2
    const radius = Math.max(14, 92 * fire + flick * 2.5)
    this.shake = Math.max(0, this.shake - 0.4 * dt)
    const sx = this.shake ? Math.round((Math.random() - 0.5) * this.shake) : 0
    const sy = this.shake ? Math.round((Math.random() - 0.5) * this.shake) : 0

    const { left: XL, top: XT } = this.ext
    g.setTransform(1, 0, 0, 1, sx + XL, sy + XT)
    g.fillStyle = '#000'
    g.fillRect(-XL - 8, -XT - 8, W + XL + 16, H + XT + 16)
    g.drawImage(this.bg, -XL, -XT)
    this.drawSky(now, dt)
    g.drawImage(this.trees, -XL, -XT)
    // mgła nad lasem przy horyzoncie (za postaciami)
    g.globalAlpha = 0.13
    const off = Math.floor(now / 90 + this.windShift) % W
    this.fogBand(off, HORIZON - 12)
    g.globalAlpha = 1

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
      if (a.dead) {
        g.drawImage(deadSpriteFor(a.color), Math.round(a.hx - 9), Math.round(a.hy - 13))
        continue
      }
      this.castShadow(a.x, a.y, fire)
      if (a.monster) {
        // rośnie od wysokości zwykłej postaci do pełnej formy
        const s = 0.7 + 0.3 * a.grow
        const w = Math.round(MONSTER_W * s)
        const h = Math.round(MONSTER_H * s)
        g.drawImage(monsterSprite(), Math.round(a.x - w / 2), Math.round(a.y + 1 - h + a.bob), w, h)
        if (cage && a.id === P.impostorId) this.drawCage(cage.x, cage.y)
        continue
      }
      const face = this.facing(a)
      const spr = spriteFor(a.color, face.back ? 'back' : 'front', a.breathe)
      g.globalAlpha = a.alpha
      const dx = Math.round(a.x - ANCHOR_X)
      const dy = Math.round(a.y - CANVAS_H + a.bob)
      if (face.flip) {
        g.save()
        g.translate(dx + CANVAS_W, dy)
        g.scale(-1, 1)
        g.drawImage(spr, 0, 0)
        g.restore()
      } else g.drawImage(spr, dx, dy)
      g.globalAlpha = 1
    }
    // klatka spadająca, zanim potwór się pojawi w sortowaniu (np. tuż nad nim)
    if (cage && impIdx >= 0 && !actors[impIdx].monster) this.drawCage(cage.x, cage.y)

    g.drawImage(this.fg, -XL, -XT)
    g.drawImage(this.mask(radius), 0, 0)
    if (this.extShade) g.drawImage(this.extShade, -XL, -XT)

    // księżyc czasem rozbłyska: poświata i czteroramienna iskra na jego jasnej krawędzi
    const gl = (now - this.glintAt) / 1400
    if (gl >= 0 && gl < 1) {
      const e = Math.sin(Math.PI * gl)
      const hr = MOON.r + 6 + e * 8
      const gr = g.createRadialGradient(MOON.x, MOON.y, MOON.r - 2, MOON.x, MOON.y, hr)
      gr.addColorStop(0, `rgba(255,250,225,${0.22 * e})`)
      gr.addColorStop(1, 'rgba(200,210,255,0)')
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = gr
      g.fillRect(MOON.x - hr, MOON.y - hr, hr * 2, hr * 2)
      g.globalCompositeOperation = 'source-over'
      const sx0 = MOON.x + 6
      const sy0 = MOON.y - 7
      const arm = Math.round(1 + e * 5)
      g.fillStyle = `rgba(255,252,235,${Math.min(1, e * 1.4)})`
      g.fillRect(sx0 - arm, sy0, arm * 2 + 1, 1)
      g.fillRect(sx0, sy0 - arm, 1, arm * 2 + 1)
      if (e > 0.6) {
        g.fillRect(sx0 - 1, sy0 - 1, 1, 1)
        g.fillRect(sx0 + 1, sy0 - 1, 1, 1)
        g.fillRect(sx0 - 1, sy0 + 1, 1, 1)
        g.fillRect(sx0 + 1, sy0 + 1, 1, 1)
      }
    }

    for (const a of sorted) if (!a.dead && !a.hidden && !a.monster) this.rimLight(a, fire, red)
    this.updateParticles(dt, fire, red, wind)
    this.drawParticles(fire, red)
    this.flameBody(now, fire, red, wind)
    this.liveProps(actors, now)
    // ciepła poświata wokół ogniska
    {
      const rr = Math.max(6, 46 * Math.min(1.4, fire) + flick)
      const gr = g.createRadialGradient(FIRE.x, FIRE.y - 6, 0, FIRE.x, FIRE.y - 6, rr)
      gr.addColorStop(0, red ? 'rgba(255,60,80,0.22)' : 'rgba(255,180,90,0.34)')
      gr.addColorStop(0.5, red ? 'rgba(200,30,60,0.07)' : 'rgba(255,120,40,0.1)')
      gr.addColorStop(1, 'rgba(255,100,30,0)')
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = gr
      g.fillRect(FIRE.x - rr, FIRE.y - 6 - rr, rr * 2, rr * 2)
      g.globalCompositeOperation = 'source-over'
    }

    // światło latarenek i świeczki na ziemi przebijają przez ciemność
    for (const a of actors) {
      if (a.dead || a.hidden || a.monster || propFor(a.color) !== 'latarenka') continue
      const lx = this.facing(a).flip ? CANVAS_W - LANTERN.x : LANTERN.x
      const x = a.x - ANCHOR_X + lx
      const y = a.y - CANVAS_H + LANTERN.y + a.bob
      const fl = Math.sin(now / 90 + a.i * 2) * 0.03
      const gr = g.createRadialGradient(x, y, 0, x, y, 11)
      gr.addColorStop(0, `rgba(255,190,90,${0.26 + fl})`)
      gr.addColorStop(1, 'rgba(255,140,50,0)')
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = gr
      g.fillRect(x - 11, y - 11, 22, 22)
      g.globalCompositeOperation = 'source-over'
      g.fillStyle = '#ffd34d'
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2)
      g.fillStyle = '#fff6c2'
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1)
    }
    // świeczka stoi za kimś: postać ją zasłania, więc jej (i drobiazgów obok) nie rysujemy
    const visible = CANDLES.map(
      ([x, y]) =>
        !actors.some((a) => {
          if (a.hidden) return false
          const ax = a.dead ? a.hx : a.x
          const ay = a.dead ? a.hy : a.y
          return ay >= y - 1 && ay - 18 <= y && Math.abs(ax - x) < 10
        }),
    )
    this.candleNook(now, visible[2], visible[3] && visible[4], visible[5])
    CANDLES.forEach(([x, y], k) => {
      if (!visible[k]) return
      // te z tyłu (pod linią lasu) są przytłumione mgłą; bliższe świecą pełnym blaskiem
      g.globalAlpha = y > 110 ? 1 : 0.7
      this.candle(x, y, now, k)
      g.globalAlpha = 1
    })
    // dolna lewa świeczka stoi za dużą sosną z przodu: nakładamy ją z powrotem na ich miejsce
    // ta sama ciemność co wszędzie (tylko na pikselach sosny), żeby nałożony kawałek nie odcinał się kolorem
    const pg = this.patch.getContext('2d')!
    pg.globalCompositeOperation = 'source-over'
    pg.clearRect(0, 0, 24, 20)
    pg.drawImage(this.fg, -XL - 18, -XT - 112)
    pg.globalCompositeOperation = 'source-atop'
    pg.drawImage(this.mask(radius), -18, -112)
    if (this.extShade) pg.drawImage(this.extShade, -XL - 18, -XT - 112)
    g.drawImage(this.patch, 18, 112)
    // świeczki z tyłu (pod linią lasu) stoją za mgłą: ten sam pas mgły przepływa przed nimi
    const fogOff = Math.floor(now / 90 + this.windShift) % W
    this.fogVeil(fogOff, 28, 78, 32, 22)
    this.fogVeil(fogOff, 250, 76, 32, 22)

    // zaciemnienie i błysk przy zabójstwie
    if (dark > 0) {
      g.fillStyle = `rgba(0,0,0,${dark})`
      g.fillRect(-XL - 8, -XT - 8, W + XL + 16, H + XT + 16)
    }
    if (flash > 0) {
      g.fillStyle = `rgba(255,60,50,${flash * 0.35})`
      g.fillRect(-XL - 8, -XT - 8, W + XL + 16, H + XT + 16)
    }

    // znaczniki
    for (const a of actors) {
      if (a.hidden || a.dead) continue
      if (a.id === P.markedId) this.ring(a.x, a.y, '#ff3b3b', now)
      else if (a.id === P.hoverId && P.pickable) this.ring(a.x, a.y, '#ff8a6a', now)
      else if (a.id === P.turnId && P.mode === 'idle') this.ring(a.x, a.y, '#f2b84b', now)
    }

    // oczy
    for (const a of actors) {
      if (a.dead || a.hidden) continue
      if (a.monster) {
        if (a.grow < 1) continue
        const ox = Math.round(a.x - MONSTER_W / 2)
        const oy = Math.round(a.y + 1 - MONSTER_H + a.bob)
        const pulse = 0.3 + 0.15 * Math.sin(now / 160)
        // potwór lekko przebija przez ciemność, żeby był widoczny także z dala od ogniska
        g.globalAlpha = 0.3 + pulse * 0.3
        g.drawImage(monsterSprite(), ox, oy)
        g.globalAlpha = 1
        g.fillStyle = `rgba(255,40,40,${pulse})`
        for (const [ex, ey] of MONSTER_EYES) g.fillRect(ox + ex - 1, oy + ey - 1, 3, 3)
        g.fillStyle = '#ff3b3b'
        for (const [ex, ey] of MONSTER_EYES) g.fillRect(ox + ex, oy + ey, 1, 1)
        continue
      }
      if (this.facing(a).back) continue // tyłem, oczu nie widać
      const blink = Math.sin(now / 1900 + a.i * 3.1) > 0.985
      if (blink) continue
      g.fillStyle = 'rgba(225,238,255,0.9)'
      const eflip = this.facing(a).flip
      const up = a.breathe ? 1 : 0
      if (a.alpha > 0.7) for (const [ex, ey, eh] of eyePixels(a.color, a.fear)) g.fillRect(Math.round(a.x - ANCHOR_X) + (eflip ? CANVAS_W - 1 - ex : ex), Math.round(a.y - CANVAS_H + a.bob) + ey - up, 1, eh)
    }

    // wykrzykniki: wszyscy wskazują ujawnionego impostora
    if (this.alarm)
      for (const a of actors) {
        if (a.dead || a.hidden || a.monster) continue
        const x = Math.round(a.x)
        const y = Math.round(a.y - 28 + a.bob + (Math.sin(now / 90 + a.i) > 0.6 ? -1 : 0))
        g.fillStyle = '#000'
        g.fillRect(x - 1, y - 1, 3, 7)
        g.fillStyle = '#ffe2a0'
        g.fillRect(x, y, 1, 3)
        g.fillRect(x, y + 4, 1, 1)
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
      const ay = Math.round(cur.y - (HATS[lookOf(cur.color).hat] === 'brak' ? 27 : 31) + (Math.sin(now / 180) > 0 ? 0 : 1))
      g.fillStyle = '#000'
      for (let r = 0; r < 4; r++) g.fillRect(ax - (3 - r) - 1, ay + r - 1, (3 - r) * 2 + 3, 3)
      g.fillStyle = '#f2b84b'
      for (let r = 0; r < 4; r++) g.fillRect(ax - (3 - r), ay + r, (3 - r) * 2 + 1, 1)
      g.fillStyle = '#ffe2a0'
      g.fillRect(ax - 2, ay, 2, 1)
    }

    // mgła przy ziemi, a nad nią las przy ramkach
    g.globalAlpha = 0.07 * (1 - dark)
    const off2 = Math.floor(now / 150 + this.windShift * 1.4) % W
    this.fogBand(W - off2, H - 32)
    g.globalAlpha = 1
    g.drawImage(this.edge, -XL, -XT)
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
}
