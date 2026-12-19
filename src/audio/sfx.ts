let ac: AudioContext | null = null
let master: GainNode | null = null
/** efekty i odgłosy lasu (bez muzyki) — osobna głośność */
let fx: GainNode | null = null
let fxVol = 0.8
let noiseBuf: AudioBuffer | null = null
let enabled = true
let ambienceTimer: number | undefined
let wind: { src: AudioBufferSourceNode; gain: GainNode } | null = null

function ctx(): AudioContext | null {
  if (!enabled) return null
  if (!ac) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ac = new AC()
    master = ac.createGain()
    master.gain.value = 0.55
    master.connect(ac.destination)
    fx = ac.createGain()
    fx.gain.value = fxVol
    fx.connect(master)
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ac.state === 'suspended') void ac.resume()
  return ac
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.05, slideTo?: number, delay = 0) {
  const a = ctx()
  if (!a || !master) return
  const t = a.currentTime + delay
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(fx!)
  o.start(t)
  o.stop(t + dur + 0.05)
}

function noise(dur: number, vol = 0.1, freq = 1200, type: BiquadFilterType = 'bandpass', delay = 0, slideTo?: number) {
  const a = ctx()
  if (!a || !master || !noiseBuf) return
  const t = a.currentTime + delay
  const src = a.createBufferSource()
  src.buffer = noiseBuf
  const f = a.createBiquadFilter()
  f.type = type
  f.frequency.setValueAtTime(freq, t)
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  const g = a.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(fx!)
  src.start(t, Math.random())
  src.stop(t + dur + 0.05)
}

export const sfx = {
  click: () => tone(660, 0.05, 'square', 0.03),
  turn: () => {
    tone(523, 0.08, 'square', 0.04)
    tone(784, 0.12, 'square', 0.04, undefined, 0.08)
  },
  send: () => tone(880, 0.08, 'triangle', 0.06, 1320),
  reveal: () => {
    tone(330, 0.15, 'triangle', 0.06)
    tone(494, 0.3, 'triangle', 0.06, undefined, 0.12)
  },
  impostor: () => {
    tone(110, 0.8, 'sawtooth', 0.05, 55)
    tone(116, 0.8, 'sawtooth', 0.04, 58)
    noise(0.7, 0.05, 300, 'lowpass')
  },
  vote: () => tone(392, 0.12, 'square', 0.05, 262),
  error: () => tone(140, 0.18, 'square', 0.05),
  slash: () => {
    noise(0.16, 0.3, 4000, 'highpass', 0, 900)
    tone(200, 0.22, 'sawtooth', 0.06, 40)
  },
  flare: () => {
    noise(1.2, 0.18, 200, 'lowpass', 0, 2000)
    tone(70, 1.2, 'sawtooth', 0.05, 35)
  },
  poof: () => {
    noise(0.6, 0.22, 700, 'lowpass', 0, 150)
    tone(320, 0.5, 'triangle', 0.06, 60)
  },
  /** klatka spada na ziemię */
  thud: () => {
    tone(95, 0.35, 'sine', 0.14, 38)
    noise(0.3, 0.22, 380, 'lowpass', 0, 120)
    noise(0.08, 0.1, 2200, 'bandpass', 0.02)
  },
  /** potwór szarpie pręty klatki */
  rattle: () => {
    noise(0.05, 0.09, 1700, 'bandpass')
    noise(0.05, 0.08, 1400, 'bandpass', 0.09)
    tone(180, 0.08, 'square', 0.02, 120, 0.04)
  },
  /** podmuch wiatru; tylko gdy dźwięk już działa (bez tworzenia AudioContext przed gestem gracza) */
  wind: () => {
    if (!ac) return
    const a = ctx()
    if (!a || !master || !noiseBuf) return
    const t = a.currentTime
    const src = a.createBufferSource()
    src.buffer = noiseBuf
    src.loop = true
    const f = a.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.9
    f.frequency.setValueAtTime(260, t)
    f.frequency.linearRampToValueAtTime(720, t + 1.4)
    f.frequency.linearRampToValueAtTime(300, t + 3.2)
    const g = a.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.06, t + 1.3)
    g.gain.linearRampToValueAtTime(0.0001, t + 3.2)
    src.connect(f).connect(g).connect(fx!)
    src.start(t, Math.random())
    src.stop(t + 3.3)
  },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'square', 0.045, undefined, i * 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'square', 0.045, undefined, i * 0.2)),
}

function startAmbience() {
  const a = ctx()
  if (!a || !master || !noiseBuf || ambienceTimer !== undefined) return
  ambienceTimer = window.setInterval(() => {
    if (Math.random() < 0.38) noise(0.015 + Math.random() * 0.03, 0.03 + Math.random() * 0.06, 1500 + Math.random() * 3500)
  }, 90)
  const src = a.createBufferSource()
  src.buffer = noiseBuf
  src.loop = true
  const f = a.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 380
  const gain = a.createGain()
  gain.gain.value = 0.025
  const lfo = a.createOscillator()
  const lfoGain = a.createGain()
  lfo.frequency.value = 0.08
  lfoGain.gain.value = 0.018
  lfo.connect(lfoGain).connect(gain.gain)
  src.connect(f).connect(gain).connect(fx!)
  src.start()
  lfo.start()
  wind = { src, gain }
}

function stopAmbience() {
  if (ambienceTimer !== undefined) window.clearInterval(ambienceTimer)
  ambienceTimer = undefined
  if (wind) {
    try {
      wind.src.stop()
    } catch {
      /* już zatrzymane */
    }
    wind = null
  }
}

// ---------- muzyka: spokojna, mroczna melodia przy ognisku (generowana na żywo) ----------
let musicOn = false
let musicVol = 0.5
let musicGain: GainNode | null = null
let musicTimer: number | undefined
let nextAt = 0
let step = 0

// a-moll: Am – F – C – E (akordy jako półtony od A2 = 110 Hz)
const CHORDS = [
  [0, 3, 7],
  [-4, 0, 3],
  [3, 7, 10],
  [-5, -1, 2],
]
const MELODY = [12, 15, 19, 17, 15, 12, 10, 12, 8, 12, 15, 12, 10, 7, 10, 14]
const hz = (semi: number) => 110 * 2 ** (semi / 12)

function musicNote(freq: number, at: number, dur: number, type: OscillatorType, vol: number) {
  if (!ac || !musicGain) return
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, at)
  g.gain.linearRampToValueAtTime(vol, at + Math.min(0.4, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(musicGain)
  o.start(at)
  o.stop(at + dur + 0.05)
}

function scheduleMusic() {
  if (!ac || !musicGain) return
  const beat = 0.75
  while (nextAt < ac.currentTime + 1.5) {
    const bar = Math.floor(step / 8) % CHORDS.length
    const chord = CHORDS[bar]
    if (step % 8 === 0) {
      for (const n of chord) musicNote(hz(n), nextAt, beat * 8.2, 'sine', 0.05)
      musicNote(hz(chord[0] - 12), nextAt, beat * 8, 'triangle', 0.07)
    }
    // delikatne arpeggio jak szarpana gitara
    musicNote(hz(chord[step % 3] + 12), nextAt, beat * 1.8, 'triangle', 0.035)
    if (step % 2 === 0 && Math.random() < 0.7) {
      const m = MELODY[(step / 2 + bar * 2) % MELODY.length]
      musicNote(hz(m + 12), nextAt + 0.02, beat * 2.5, 'sine', 0.03)
    }
    nextAt += beat
    step++
  }
}

function startMusic() {
  const a = ctx()
  if (!a || !master || musicTimer !== undefined) return
  musicGain = a.createGain()
  musicGain.gain.value = musicVol * 0.9
  musicGain.connect(master)
  nextAt = a.currentTime + 0.1
  musicTimer = window.setInterval(scheduleMusic, 250)
  scheduleMusic()
}

function stopMusic() {
  if (musicTimer !== undefined) window.clearInterval(musicTimer)
  musicTimer = undefined
  if (musicGain && ac) {
    const g = musicGain
    g.gain.setTargetAtTime(0, ac.currentTime, 0.3)
    setTimeout(() => g.disconnect(), 1500)
  }
  musicGain = null
}

export function setMusic(on: boolean, volume: number) {
  musicVol = volume
  musicOn = on
  if (musicGain && ac) musicGain.gain.setTargetAtTime(volume * 0.9, ac.currentTime, 0.1)
  if (on && enabled && ac) startMusic()
  else if (!on || !enabled) stopMusic()
}

export function setSfxVolume(volume: number) {
  fxVol = volume
  if (fx && ac) fx.gain.setTargetAtTime(volume, ac.currentTime, 0.05)
}

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (on) {
    startAmbience()
    if (musicOn) startMusic()
  } else {
    stopAmbience()
    stopMusic()
  }
}

/** Przeglądarki wymagają gestu użytkownika przed włączeniem dźwięku. */
export function unlockAudio() {
  if (!enabled) return
  startAmbience()
  if (musicOn) startMusic()
}
