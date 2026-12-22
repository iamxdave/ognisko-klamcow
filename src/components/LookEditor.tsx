import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Player } from '../game/types'
import { EYE_STYLES, HATS, ITEMS, type Look, type Skin } from '../game/look'
import { CANVAS_H, CANVAS_W, COLORS, fullUrl, lookOf, packLook, skinOf } from '../scene/sprites'
import { sfx } from '../audio/sfx'
import { L } from '../i18n'
import { Icon } from './Pixel'
import { Avatar } from './ui'

const HAT_PL = ['Bez czapki', 'Czapka', 'Mikołajowa', 'Kapelusz', 'Wianek', 'Uszka', 'Grzybek', 'Sowa', 'Czołówka', 'Korona', 'Listek', 'Kwiatek']
const ITEM_PL = ['Nic', 'Szalik', 'Latarenka', 'Kubek', 'Pianka', 'Plecak', 'Koszyk', 'Gitara', 'Kijek', 'Koc']
const EYE_PL = ['Zwykłe', 'Wesołe', 'Senne', 'Zdziwione', 'Chytre', 'Oczko']
const EN: Record<string, string> = { 'Bez czapki': 'No hat', Czapka: 'Beanie', Mikołajowa: 'Santa hat', Kapelusz: 'Hat', Wianek: 'Wreath', Uszka: 'Ears', Grzybek: 'Mushroom', Sowa: 'Owl', Czołówka: 'Headlamp', Korona: 'Crown', Listek: 'Leaf', Kwiatek: 'Flower', Nic: 'Nothing', Szalik: 'Scarf', Latarenka: 'Lantern', Kubek: 'Mug', Pianka: 'Marshmallow', Plecak: 'Backpack', Koszyk: 'Basket', Gitara: 'Guitar', Kijek: 'Stick', Koc: 'Blanket', Zwykłe: 'Normal', Wesołe: 'Happy', Senne: 'Sleepy', Zdziwione: 'Surprised', Chytre: 'Sly', Oczko: 'Wink' }
const T2 = (s: string) => L(s, EN[s] ?? s)

/** Kafelek z wycinkiem postaci: głowa (czapki, oczy) albo cała sylwetka (przedmioty). */
function Tile({ n, crop, on, name, onClick }: { n: number; crop: 'head' | 'face' | 'full'; on: boolean; name: string; onClick: () => void }) {
  const z = crop === 'full' ? 2 : crop === 'head' ? 3 : 4
  const [x, y, w, h] = crop === 'full' ? [0, 0, CANVAS_W, CANVAS_H] : crop === 'head' ? [3, 1, 16, 14] : [6, 8, 10, 7]
  return (
    <button className={`look-tile ${crop}${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on} title={T2(name)}>
      <span className="look-crop" style={{ width: w * z, height: h * z }}>
        <img src={fullUrl(n)} width={CANVAS_W * z} height={CANVAS_H * z} style={{ marginLeft: -x * z, marginTop: -y * z }} alt="" />
      </span>
    </button>
  )
}

export function LookEditor({
  player,
  players,
  onChange,
  onClose,
  onSwitch,
}: {
  player: Player
  players: Player[]
  onChange: (skin: Skin) => void
  onClose: () => void
  /** jedno urządzenie: przełączanie, czyją postać zmieniamy */
  onSwitch?: (id: string) => void
}) {
  // online odpowiedź serwera przychodzi z opóźnieniem: wybór widać od razu, a kolejne kliknięcia liczą się od niego
  const [draft, setDraft] = useState<Skin | null>(null)
  const saved = skinOf(player)
  const shown = draft ? skinOf(draft) : saved
  useEffect(() => {
    if (!draft) return
    // kasujemy tylko ten wybór, którego dotyczy odpowiedź — w międzyczasie mogło paść kolejne kliknięcie
    const drop = () => setDraft((d) => (d === draft ? null : d))
    if (skinOf(draft) === saved) return drop()
    // serwer odmówił (np. ktoś właśnie zajął kolor) — wracamy do tego, co jest zapisane
    const t = setTimeout(drop, 2500)
    return () => clearTimeout(t)
  }, [draft, saved])
  const look = lookOf(shown)
  const [back, setBack] = useState(false)
  const [pop, setPop] = useState(0)
  const taken = new Map(players.filter((p) => p.id !== player.id).map((p) => [p.color, p.name]))
  const set = (patch: Partial<Look & { color: number }>) => {
    sfx.click()
    setPop((k) => k + 1)
    const { color, ...rest } = { ...look, ...patch }
    const next = { color, look: rest }
    setDraft(next)
    onChange(next)
  }
  const root = useRef(document.querySelector('.app'))
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  const rnd = (k: number) => Math.floor(Math.random() * k)
  const random = () => {
    const free = COLORS.map((_, i) => i).filter((i) => !taken.has(i))
    set({ color: free[rnd(free.length)], hat: rnd(HATS.length), item: rnd(ITEMS.length), eyes: rnd(EYE_STYLES.length) })
  }
  const label = (t: string, v: string) => (
    <div className="look-label">
      <span>{t}</span>
      <em>{v}</em>
    </div>
  )
  return createPortal(
    <div className="modal-back look-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal look" role="dialog" aria-modal="true" aria-label={L('Wygląd postaci', 'Character look')}>
        <button className="look-x" onClick={onClose} aria-label={L('Zamknij', 'Close')} title={L('Zamknij', 'Close')}>
          <Icon n="close" s={3} />
        </button>
        {onSwitch && players.length > 1 && (
          <div className="look-who">
            {players.map((p) => (
              <button key={p.id} className={p.id === player.id ? 'on' : ''} aria-pressed={p.id === player.id} onClick={() => onSwitch(p.id)}>
                <Avatar skin={p} size={20} /> {p.name}
              </button>
            ))}
          </div>
        )}
        <div className="look-left">
          <div className="look-stage">
            <div className="look-glow" />
            <img key={pop} className="look-fig" src={fullUrl(shown, back ? 'back' : 'front')} width={CANVAS_W * 9} height={CANVAS_H * 9} alt="" />
            <div className="look-shadow" />
          </div>
          <div className="look-name">{player.name}</div>
          <div className="look-tools">
            <button className="btn ghost small" onClick={() => setBack((b) => !b)}>
              <Icon n="turn" /> {L('Obróć', 'Turn')}
            </button>
            <button className="btn ghost small" onClick={random}>
              <Icon n="dice" /> {L('Losuj', 'Random')}
            </button>
          </div>
          <p className="look-note">{L('Zmiany zapisują się od razu.', 'Changes are saved right away.')}</p>
        </div>
        <div className="look-right">
          <h2 className="h2">{L('Wygląd postaci', 'Character look')}</h2>
          {label(L('Kolor', 'Colour'), COLORS[look.color].name)}
          <div className="look-colors">
            {COLORS.map((c, i) => (
              <button key={i} className={`look-color${i === look.color ? ' on' : ''}`} style={{ background: c.base }} disabled={taken.has(i)} title={taken.has(i) ? L(`Zajęty: ${taken.get(i)}`, `Taken: ${taken.get(i)}`) : c.name} onClick={() => set({ color: i })}>
                {taken.has(i) && <Icon n="close" s={2} />}
              </button>
            ))}
          </div>
          {label(L('Na głowę', 'Headwear'), T2(HAT_PL[look.hat]))}
          <div className="look-grid">
            {HATS.map((_, i) => (
              <Tile key={i} crop="head" n={packLook({ ...look, hat: i, item: 0 })} on={i === look.hat} name={HAT_PL[i]} onClick={() => set({ hat: i })} />
            ))}
          </div>
          {label(L('Przedmiot', 'Item'), T2(ITEM_PL[look.item]))}
          <div className="look-grid items">
            {ITEMS.map((_, i) => (
              <Tile key={i} crop="full" n={packLook({ ...look, hat: 0, item: i })} on={i === look.item} name={ITEM_PL[i]} onClick={() => set({ item: i })} />
            ))}
          </div>
          {label(L('Oczy', 'Eyes'), T2(EYE_PL[look.eyes]))}
          <div className="look-grid eyes">
            {EYE_STYLES.map((_, i) => (
              <Tile key={i} crop="face" n={packLook({ ...look, hat: 0, item: 0, eyes: i })} on={i === look.eyes} name={EYE_PL[i]} onClick={() => set({ eyes: i })} />
            ))}
          </div>
          <button className="btn big look-ok" onClick={onClose}>
            {L('Gotowe', 'Done')} <Icon n="check" s={3} />
          </button>
        </div>
      </div>
    </div>,
    root.current ?? document.body,
  )
}
