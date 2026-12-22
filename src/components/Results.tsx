import { T } from './Pixel'
import type { GameState } from '../game/types'
import { ChatLog } from './Clues'
import { Avatar, Plate } from './ui'
import { isHost, nameOf, type Ctrl } from './ctrl'
import { L } from '../i18n'

export function reasonText(s: GameState): string {
  const o = s.outcome
  if (!o) return ''
  const name = (id: string | null) => s.players.find((p) => p.id === id)?.name ?? '?'
  const imp = name(s.impostorId)
  switch (o.reason) {
    case 'impostorCaught':
      return L(`Zdemaskowaliście impostora — to był(a) ${imp}.`, `You unmasked the impostor — it was ${imp}.`)
    case 'lastChanceWrong':
      return o.guess
        ? L(
            `Impostor (${imp}) został złapany i nie trafił hasła — strzelał: „${o.guess}”.`,
            `The impostor (${imp}) was caught and missed the word — they guessed “${o.guess}”.`,
          )
        : L(`Impostor (${imp}) został złapany i poddał się bez walki.`, `The impostor (${imp}) was caught and gave up without a fight.`)
    case 'lastChanceRight':
      return L(
        `Impostor (${imp}) został złapany, ale w ostatniej chwili odgadł hasło: „${o.guess}”!`,
        `The impostor (${imp}) was caught, but guessed the word at the last moment: “${o.guess}”!`,
      )
    case 'innocentVoted':
      return L(
        `Wygnaliście niewinną osobę: ${name(o.eliminatedId)}. Impostorem był(a) ${imp}.`,
        `You banished an innocent person: ${name(o.eliminatedId)}. The impostor was ${imp}.`,
      )
    case 'tie':
      return L(`Remis w głosowaniu. Impostor (${imp}) wymknął się w ciemność…`, `A tied vote. The impostor (${imp}) slipped away into the dark…`)
    case 'guessRight':
      return L(`Impostor (${imp}) ujawnił się i odgadł hasło: „${o.guess}”.`, `The impostor (${imp}) revealed themselves and guessed the word: “${o.guess}”.`)
    case 'guessWrong':
      return L(`Impostor (${imp}) ujawnił się, ale strzelił „${o.guess}” — pudło!`, `The impostor (${imp}) revealed themselves but guessed “${o.guess}” — wrong!`)
  }
}

export function EndingPanel({ s, onSkip }: { s: GameState; onSkip: () => void }) {
  const killing = s.outcome?.winner === 'impostor'
  return (
    <div className="side-stack">
      <Plate tone={killing ? 'blood' : 'lamp'}>
        <div className={`ending-title ${killing ? 'blood' : 'lamp'}`}>{killing ? L('Ognisko przygasa…', 'The fire is dying down…') : L('Impostor zdemaskowany!', 'Impostor unmasked!')}</div>
        <p>{reasonText(s)}</p>
        <button className="btn ghost wide" onClick={onSkip}>
          <T>{L('Pomiń ▶▶', 'Skip ▶▶')}</T>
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
        <div className={`win-title ${crew ? 'lamp' : 'blood'}`}>{crew ? L('WYGRYWA OGNISKO', 'THE CAMPFIRE WINS') : L('WYGRYWA IMPOSTOR', 'THE IMPOSTOR WINS')}</div>
        <p>{reasonText(s)}</p>
        <div className="answer">
          <div className="muted small">{L('Hasło', 'Secret word')}</div>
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
                    {p && <Avatar skin={p} size={20} />} <b>{p?.name}</b>
                    <span className="voters">
                      <small>{L('głosowali:', 'voted by:')}</small>
                      {voters.map((v) => {
                        // głosujący mógł już wyjść z pokoju
                        const voter = byId.get(v)
                        return voter && <Avatar key={v} skin={voter} size={20} />
                      })}
                      <em>{voters.length}</em>
                    </span>
                  </li>
                )
              })}
          </ul>
        )}
        {isHost(c) ? (
          <div className="stack-btns">
            <button className="btn big" onClick={onNext}>
              <T>{L('Kolejna gra ▶', 'Next game ▶')}</T>
            </button>
            <button className="btn ghost" onClick={() => act({ type: 'toLobby' })}>
              {L('Gracze i zasady', 'Players & rules')}
            </button>
          </div>
        ) : (
          <p className="muted small">
            {L(`Czekamy, aż ${nameOf(c, net?.hostId)} rozpocznie kolejną grę…`, `Waiting for ${nameOf(c, net?.hostId)} to start the next game…`)}
          </p>
        )}
      </Plate>

      <Plate>
        <h2 className="h2">{L('Punkty', 'Points')}</h2>
        <ol className="ranking">
          {ranking.map((p) => (
            <li key={p.id}>
              <Avatar skin={p} size={20} /> <span className="grow">{p.name}</span>
              {p.id === s.impostorId && <span className="tagmini">impostor</span>}
              <b>{p.score}</b>
            </li>
          ))}
        </ol>
        <p className="muted small">
          {L(
            'Wygrana ogniska: +1 dla każdego. Wygrana impostora: +2 (+3 za odgadnięcie hasła).',
            'Campfire win: +1 each. Impostor win: +2 (+3 for guessing the word).',
          )}
        </p>
      </Plate>

      <Plate>
        <h2 className="h2">{L('Podpowiedzi', 'Clues')}</h2>
        <ChatLog s={s} />
      </Plate>
    </div>
  )
}
