import type { GameState } from '../game/types'
import { ChatLog } from './Clues'
import { Avatar, Plate } from './ui'
import { isHost, nameOf, type Ctrl } from './ctrl'

export function reasonText(s: GameState): string {
  const o = s.outcome
  if (!o) return ''
  const name = (id: string | null) => s.players.find((p) => p.id === id)?.name ?? '?'
  const imp = name(s.impostorId)
  switch (o.reason) {
    case 'impostorCaught':
      return `Zdemaskowaliście impostora — to był(a) ${imp}.`
    case 'lastChanceWrong':
      return o.guess
        ? `Impostor (${imp}) został złapany i nie trafił hasła — strzelał: „${o.guess}”.`
        : `Impostor (${imp}) został złapany i poddał się bez walki.`
    case 'lastChanceRight':
      return `Impostor (${imp}) został złapany, ale w ostatniej chwili odgadł hasło: „${o.guess}”!`
    case 'innocentVoted':
      return `Wygnaliście niewinną osobę: ${name(o.eliminatedId)}. Impostorem był(a) ${imp}.`
    case 'tie':
      return `Remis w głosowaniu. Impostor (${imp}) wymknął się w ciemność…`
    case 'guessRight':
      return `Impostor (${imp}) ujawnił się i odgadł hasło: „${o.guess}”.`
    case 'guessWrong':
      return `Impostor (${imp}) ujawnił się, ale strzelił „${o.guess}” — pudło!`
  }
}

export function EndingPanel({ s, onSkip }: { s: GameState; onSkip: () => void }) {
  const killing = s.outcome?.winner === 'impostor'
  return (
    <div className="side-stack">
      <Plate tone={killing ? 'blood' : 'lamp'}>
        <div className={`ending-title ${killing ? 'blood' : 'lamp'}`}>{killing ? 'Ognisko przygasa…' : 'Impostor zdemaskowany!'}</div>
        <p>{reasonText(s)}</p>
        <button className="btn ghost wide" onClick={onSkip}>
          Pomiń ▶▶
        </button>
      </Plate>
    </div>
  )
}

export function ResultsPanel({ c, onNext }: { c: Ctrl; onNext: () => void }) {
  const { s, act, net } = c
  const o = s.outcome!
  const crew = o.winner === 'crew'
  const byId = new Map(s.players.map((p) => [p.id, p]))
  const tally = new Map<string, string[]>()
  for (const [voter, target] of Object.entries(s.votes)) {
    if (voter === '__group') continue
    tally.set(target, [...(tally.get(target) ?? []), voter])
  }
  const ranking = [...s.players].sort((a, b) => b.score - a.score)

  return (
    <div className="side-stack">
      <Plate tone={crew ? 'lamp' : 'blood'}>
        <div className={`win-title ${crew ? 'lamp' : 'blood'}`}>{crew ? 'WYGRYWA OGNISKO' : 'WYGRYWA IMPOSTOR'}</div>
        <p>{reasonText(s)}</p>
        <div className="answer">
          <div className="muted small">Hasło</div>
          <div className="role-word">{s.card?.word}</div>
          <div className="muted small">{s.card?.category}</div>
        </div>
        {tally.size > 0 && (
          <ul className="votelist">
            {[...tally.entries()]
              .sort((a, b) => b[1].length - a[1].length)
              .map(([target, voters]) => {
                const p = byId.get(target)
                return (
                  <li key={target} className={target === s.impostorId ? 'imp' : ''}>
                    {p && <Avatar color={p.color} size={16} />} <b>{p?.name}</b> ← {voters.map((v) => byId.get(v)?.name).join(', ')}
                  </li>
                )
              })}
          </ul>
        )}
        {isHost(c) ? (
          <div className="row wrap">
            <button className="btn big" onClick={onNext}>
              Kolejna gra ▶
            </button>
            <button className="btn ghost" onClick={() => act({ type: 'toLobby' })}>
              Gracze i zasady
            </button>
          </div>
        ) : (
          <p className="muted small">Czekamy, aż {nameOf(c, net?.hostId)} rozpocznie kolejną grę…</p>
        )}
      </Plate>

      <Plate>
        <h2 className="h2">Punkty</h2>
        <ol className="ranking">
          {ranking.map((p) => (
            <li key={p.id}>
              <Avatar color={p.color} size={16} /> <span className="grow">{p.name}</span>
              {p.id === s.impostorId && <span className="tagmini">impostor</span>}
              <b>{p.score}</b>
            </li>
          ))}
        </ol>
        <p className="muted small">Wygrana ogniska: +1 dla każdego. Wygrana impostora: +2 (+3 za odgadnięcie hasła).</p>
      </Plate>

      <Plate>
        <h2 className="h2">Podpowiedzi</h2>
        <ChatLog s={s} />
      </Plate>
    </div>
  )
}
