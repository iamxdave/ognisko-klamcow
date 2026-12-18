let ac: AudioContext | null = null
let master: GainNode | null = null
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
  o.connect(g).connect(master)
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
  src.connect(f).connect(g).connect(master)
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
  src.connect(f).connect(gain).connect(master)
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

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (on) startAmbience()
  else stopAmbience()
}

/** Przeglądarki wymagają gestu użytkownika przed włączeniem dźwięku. */
export function unlockAudio() {
  if (enabled) startAmbience()
}
