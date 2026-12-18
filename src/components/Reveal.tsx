import { useState } from 'react'
import type { GameState, Player } from '../game/types'
import { sfx } from '../audio/sfx'
import { Avatar, Modal } from './ui'
import { isHost, nameOf, type Ctrl } from './ctrl'

export function RoleCard({ s, player }: { s: GameState; player: Player }) {
  const card = s.card!
  if (player.id === s.impostorId) {
    return (
      <div className="role role-imp">
        <div className="role-kicker">Twoja rola</div>
        <div className="role-title blood">JESTEŚ IMPOSTOREM</div>
        <p>Nie znasz hasła. Słuchaj podpowiedzi, wtop się w tłum i spróbuj je odgadnąć.</p>
        {s.settings.hintMode !== 'none' && card.category && (
          <div className="role-hint">
            <div>
              Kategoria: <b>{card.category}</b>
            </div>
            {s.settings.hintMode === 'word' && card.hint && (
              <div>
                Skojarzenie: <b>{card.hint}</b>
              </div>
            )}
          </div>
        )}
        <p className="muted small">W każdej chwili możesz kliknąć „Zgaduję hasło” — bez limitu czasu, ale masz jedną próbę.</p>
      </div>
    )
  }
  return (
    <div className="role">
      <div className="role-kicker">Hasło</div>
      <div className="role-word">{card.word}</div>
      <div className="muted">Kategoria: {card.category}</div>
      <p className="small">Dawaj podpowiedzi tak, żeby swoi Cię rozpoznali, ale impostor nie zgadł hasła.</p>
    </div>
  )
}

/** Tryb lokalny: urządzenie przechodzi z rąk do rąk. */
export function RevealModal({ c }: { c: Ctrl }) {
  const { s, act } = c
  const player = s.players[s.revealIndex]
  if (!player) return null
  const last = s.revealIndex === s.players.length - 1
  return (
    <Modal>
      <div className="reveal">
        <div className="muted small">
          Karta {s.revealIndex + 1} z {s.players.length}
        </div>
        {!s.revealOpen ? (
          <>
            <Avatar color={player.color} size={64} />
            <p>Przekaż urządzenie graczowi</p>
            <div className="reveal-name">{player.name}</div>
            <p className="muted small">Upewnij się, że nikt inny nie patrzy na ekran.</p>
            <button
              className="btn big"
              onClick={() => {
                // ten sam dźwięk dla wszystkich, żeby nie zdradzić impostora
                sfx.reveal()
                act({ type: 'revealOpen' })
              }}
            >
              Pokaż moją rolę
            </button>
          </>
        ) : (
          <>
            <RoleCard s={s} player={player} />
            <button
              className="btn big"
              onClick={() => {
                sfx.click()
                act({ type: 'revealNext' })
              }}
            >
              {last ? 'Zapamiętane — zaczynamy! ▶' : 'Zapamiętane — ukryj i podaj dalej'}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

/** Tryb online: każdy ogląda swoją kartę u siebie. */
export function OnlineReveal({ c }: { c: Ctrl }) {
  const { s, act, net } = c
  const [open, setOpen] = useState(false)
  const me = s.players.find((p) => p.id === net?.me)
  if (!me || !net) return null
  const ready = s.ready.includes(me.id)
  const waiting = s.players.filter((p) => !s.ready.includes(p.id))
  return (
    <Modal>
      <div className="reveal">
        {!ready && !open && (
          <>
            <Avatar color={me.color} size={64} />
            <div className="reveal-name">{me.name}</div>
            <p>Karty rozdane. Zasłoń ekran i sprawdź swoją rolę.</p>
            <button
              className="btn big"
              onClick={() => {
                sfx.reveal()
                setOpen(true)
              }}
            >
              Pokaż moją kartę
            </button>
          </>
        )}
        {!ready && open && (
          <>
            <RoleCard s={s} player={me} />
            <button
              className="btn big"
              onClick={() => {
                sfx.click()
                act({ type: 'revealReady', playerId: me.id })
              }}
            >
              Zapamiętane — gotowe ✓
            </button>
          </>
        )}
        {ready && (
          <>
            <h3 className="h2">Gotowe ✓</h3>
            <p>Czekamy, aż wszyscy obejrzą karty:</p>
            <div className="waiting">
              {waiting.map((p) => (
                <span key={p.id} className={net.online.has(p.id) ? '' : 'offline'}>
                  <Avatar color={p.color} size={16} /> {p.name}
                </span>
              ))}
            </div>
            {isHost(c) && (
              <button
                className="btn ghost small"
                onClick={() => waiting.forEach((p) => act({ type: 'revealReady', playerId: p.id }))}
              >
                Nie czekaj — zaczynamy
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

export function RecallModal({ c, onClose }: { c: Ctrl; onClose: () => void }) {
  const { s, net } = c
  const meP = net ? s.players.find((p) => p.id === net.me) ?? null : null
  const [who, setWho] = useState<Player | null>(meP)
  const [open, setOpen] = useState(!!meP)
  return (
    <Modal onClose={onClose}>
      <div className="reveal">
        {!who ? (
          <>
            <h3 className="h2">Kto chce zerknąć na swoją kartę?</h3>
            <div className="pick-grid">
              {s.players.map((p) => (
                <button key={p.id} className="pick-card" onClick={() => setWho(p)}>
                  <Avatar color={p.color} size={28} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : !open ? (
          <>
            <Avatar color={who.color} size={64} />
            <div className="reveal-name">{who.name}</div>
            <p className="muted small">Tylko {nameOf(c, who.id)} patrzy na ekran.</p>
            <button className="btn big" onClick={() => setOpen(true)}>
              Pokaż
            </button>
          </>
        ) : (
          <>
            <RoleCard s={s} player={who} />
            <button className="btn big" onClick={onClose}>
              Ukryj
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
