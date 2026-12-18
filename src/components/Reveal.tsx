import { useState, type Dispatch } from 'react'
import type { Action, GameState, Player } from '../game/types'
import { sfx } from '../audio/sfx'
import { Avatar, Modal } from './ui'

export function RoleCard({ s, player }: { s: GameState; player: Player }) {
  const card = s.card!
  if (player.id === s.impostorId) {
    return (
      <div className="role role-imp">
        <div className="role-kicker">Twoja rola</div>
        <div className="role-title blood">JESTEŚ IMPOSTOREM</div>
        <p>Nie znasz hasła. Słuchaj podpowiedzi, wtop się w tłum i spróbuj je odgadnąć.</p>
        {s.settings.hintMode !== 'none' && (
          <div className="role-hint">
            <div>
              Kategoria: <b>{card.category}</b>
            </div>
            {s.settings.hintMode === 'word' && (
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

export function RevealModal({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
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
                dispatch({ type: 'revealOpen' })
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
                dispatch({ type: 'revealNext' })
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

export function RecallModal({ s, onClose }: { s: GameState; onClose: () => void }) {
  const [who, setWho] = useState<Player | null>(null)
  const [open, setOpen] = useState(false)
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
            <p className="muted small">Tylko {who.name} patrzy na ekran.</p>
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
