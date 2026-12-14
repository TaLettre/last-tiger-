import { clamp, rand } from '../core/math.js'
import { StreetAudio, exhaustLoop } from './streets.js'

export class Soundscape {
  constructor() {
    this.enabled = true
    this.clank = this.distant = this.pop = 0
    this.idling = false
  }
  unlock() {
    if (!this.enabled) return
    if (!this.ctx) this.init()
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  init() {
    const c = (this.ctx = new AudioContext())
    this.out = c.createGain()
    this.level = c.createGain()
    this.level.gain.value = 0.62
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 11
    limiter.ratio.value = 5.7
    limiter.attack.value = 0.003
    limiter.release.value = 0.247
    this.out.connect(limiter).connect(this.level).connect(c.destination)
    const noise = (this.white = c.createBuffer(1, c.sampleRate * 3, c.sampleRate))
    const samples = noise.getChannelData(0)
    for (let j = 0; j < samples.length; j++) samples[j] = rand(-1, 1)
    const impulse = c.createBuffer(2, Math.floor(c.sampleRate * 2.36), c.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const a = impulse.getChannelData(channel)
      for (let i = 0; i < a.length; i++) {
        const t = i / c.sampleRate
        a[i] = rand(-1, 1) * Math.exp(-2.79 * t) * Math.min(1, t * 35)
      }
      for (const time of [0.113, 0.233, 0.297, 0.438])
        a[Math.round((time + channel * 0.017) * c.sampleRate)] += 4
    }
    const hall = (this.reverb = c.createConvolver())
    hall.buffer = impulse
    const air = c.createBiquadFilter()
    air.frequency.value = 2839
    const wet = c.createGain()
    wet.gain.value = 0.76
    hall.connect(air).connect(wet).connect(this.out)
    this.streets = new StreetAudio(c, this.out, hall)
    const motor = (this.engine = c.createGain())
    motor.gain.value = 0.03
    const filter = (this.filter = c.createBiquadFilter())
    filter.frequency.value = 122
    filter.Q.value = 2
    filter.connect(motor).connect(this.out)
    this.exhaust = exhaustLoop(c, filter)
    this.cylinders = []
    for (const [shape, f, detune] of [
      ['sawtooth', 31, -7],
      ['sawtooth', 62, 8],
      ['triangle', 46, 4],
      ['sine', 93, -3],
    ]) {
      const osc = c.createOscillator()
      osc.type = shape
      osc.frequency.value = f
      osc.detune.value = detune
      osc.connect(filter)
      osc.start()
      this.cylinders.push({ osc, f })
    }
    const lfo = c.createOscillator(),
      depth = c.createGain()
    lfo.frequency.value = 8.7
    depth.gain.value = 18
    lfo.connect(depth).connect(filter.frequency)
    lfo.start()
    const rumble = c.createBufferSource()
    rumble.buffer = noise
    rumble.loop = true
    rumble.connect(filter)
    rumble.start()
    const fire = c.createBufferSource()
    fire.buffer = noise
    fire.loop = true
    const lp = c.createBiquadFilter()
    lp.frequency.value = 495
    this.bed = c.createGain()
    this.bed.gain.value = 0.082
    fire.connect(lp).connect(this.bed).connect(this.out)
    fire.start()
  }
  mute(on) {
    this.enabled = !on
    this.unlock()
    if (this.ctx) this.level.gain.setTargetAtTime(on ? 0 : 0.62, this.ctx.currentTime, 0.03)
  }
  pause(on) {
    this.idling = on
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.136 : 1, this.ctx.currentTime, 0.064)
  }
  // All envelopes are scheduled on the audio clock, including delayed metal sounds.
  sound(shape, f0, f1, duration, gain, delay = 0, room = false, q = 0.76) {
    const c = this.ctx
    if (!c || !this.enabled) return
    const t = c.currentTime + delay + (this.voice?.delay ?? 0),
      env = c.createGain()
    let src, pitch
    if (shape === 'noise' || shape === 'band') {
      src = c.createBufferSource()
      src.buffer = this.white
      const bp = c.createBiquadFilter()
      bp.type = shape === 'noise' ? 'lowpass' : 'bandpass'
      bp.Q.value = q
      src.connect(bp).connect(env)
      pitch = bp.frequency
      src.start(t, rand(0, 0.39))
    } else {
      src = c.createOscillator()
      src.type = shape
      src.connect(env)
      pitch = src.frequency
      src.start(t)
    }
    pitch.setValueAtTime(f0, t)
    pitch.exponentialRampToValueAtTime(f1, t + duration * 0.747)
    env.gain.setValueAtTime(0.00001, t)
    env.gain.exponentialRampToValueAtTime(Math.max(0.00012, gain), t + 0.004)
    env.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    env.connect(this.cueBus ?? this.voice?.filter ?? this.out)
    if (room && !this.voice && !this.cueBus) env.connect(this.reverb)
    src.stop(t + duration + 0.02)
  }
  cannon(own, d, pos) {
    this.voice = this.streets?.source(pos, d)
    const g = own ? 1 : 0.689 / (1 + d * 0.022)
    this.sound('band', rand(4800, 6200), 313, 0.108, g * 0.93, 0, false, 1.17)
    this.sound('noise', 116, 48, 1.89, g * 1.34, 0.071, true, 0.96)
    this.sound('sine', 129, 23, 0.94, 1.47 * g, 0, true)
    this.sound('noise', 5374, 66, 1.53, g * 2.36, 0, true)
    this.sound('noise', 411, 54, 2.17, g * 1.9, 0.046, true)
    this.sound('band', 761, 137, 0.854, g * 1.17, 0.242, true)
    this.sound('triangle', 59, 27, 1.46, g * 0.44, 0.31)
    if (own) {
      this.sound('band', 348, 93, 0.416, 0.51, 0.11)
      this.sound('band', 2412, 559, 0.164, 0.34, 0.18)
      for (let i = 0; i < 3; i++) {
        const offset = [0.6, 0.739, 0.811][i]
        this.sound('sine', 1337, 1241, 0.36, 0.074 / (i + 1), offset, true)
        this.sound('sine', 2693, 2690, 0.281, 0.034 / (i + 1), offset)
        this.sound('band', 3401, 781, 0.123, 0.337 / (i + 1), offset)
      }
    }
    this.voice = null
  }
  breech() {
    this.sound('band', 392, 1433, 0.448, 0.473)
    this.sound('noise', 1370, 148, 0.346, 0.84, 0.222)
    this.sound('triangle', 194, 91, 0.309, 0.25, 0.221)
    this.sound('band', 3218, 1146, 0.18, 0.55, 0.314)
  }
  repairCue(cue) {
    if (!this.ctx || !this.enabled) return
    // A dry interior channel can silence the next few teeth of the ratchet
    // immediately, independently of the engine and street reflections.
    if (!this.tools) {
      this.tools = { filter: this.ctx.createGain() }
      this.tools.filter.connect(this.out)
    }
    this.voice = this.tools
    if (cue === 'ratchet') {
      for (const t of [0, 0.047, 0.087, 0.121, 0.219]) {
        this.sound('band', rand(3400, 4100), 920, 0.074, 0.49, t, false, 2.1)
        this.sound('triangle', 875, 343, 0.068, 0.083, t + 0.009)
      }
      this.sound('noise', 924, 291, 0.21, 0.32, 0.22)
    } else if (cue === 'hammer') {
      this.sound('noise', 2270, 145, 0.22, 0.72)
      this.sound('triangle', 213, 84, 0.32, 0.29)
      this.sound('sine', 681, 610, 0.48, 0.085)
    } else {
      for (let i = 0; i < 6; i++) {
        const t = i * 0.068
        this.sound('band', rand(4700, 6300), 2130, 0.35, rand(0.16, 0.31), t)
        this.sound('noise', 7383, 689, 0.055, rand(0.12, 0.29), t + rand(0.004, 0.04))
      }
    }
    this.voice = null
  }
  repairDone() {
    this.sound('sine', 1564, 1548, 0.59, 0.144)
    this.sound('sine', 3091, 3022, 0.31, 0.044)
    this.sound('band', 2534, 180, 0.22, 0.63, 0.104)
    this.sound('triangle', 315, 104, 0.24, 0.26, 0.113)
  }
  stopRepair(hit) {
    if (this.tools) {
      this.tools.filter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.006)
      this.tools = null
    }
    if (!hit) return
    this.sound('band', 3954, 528, 0.58, 0.72, 0.04, false, 5)
    for (const t of [0.19, 0.313, 0.383]) {
      this.sound('sine', rand(1440, 1850), 689, 0.29, 0.17, t)
      this.sound('noise', 5410, 528, 0.19, 0.48, t)
    }
  }
  // A separate submix lets a skip cancel even scheduled trailer sounds.
  beginFilm() {
    if (!this.ctx) return
    const bus = (this.cueBus = this.ctx.createGain())
    bus.connect(this.out)
    bus.connect(this.reverb)
    this.dieselTick = 0
  }
  endFilm() {
    if (!this.cueBus) return
    this.cueBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.012)
    this.cueBus = null
    this.dieselTick = 0
  }
  distantRoll() {
    for (const t of [0, 0.39, 1.28]) {
      this.sound('noise', 339, 47, 2.43, 1.34 / (1 + t), t)
      this.sound('sine', 71, 28, 1.85, 0.37 / (1 + t), t + 0.055)
      this.sound('band', 627, 117, 2.77, 0.54 / (1 + t), t + 0.22)
    }
  }
  hatchLock() {
    this.sound('band', 1810, 231, 0.25, 0.79)
    this.sound('triangle', 232, 82, 0.37, 0.39)
    this.sound('sine', 998, 922, 0.47, 0.11)
    this.sound('noise', 3522, 471, 0.174, 0.62, 0.127)
    this.sound('triangle', 713, 243, 0.136, 0.14, 0.135)
  }
  radio() {
    for (const t of [0, 0.072, 0.15, 0.318]) {
      this.sound('band', 2290, 930, 0.32, 0.34, t)
      this.sound('noise', 5150, 370, 0.19, 0.108, t + 0.027)
    }
    this.sound('sine', 511, 338, 2.53, 0.052, 0.21)
    this.sound('sine', 522, 344, 2.53, 0.21 * 0.19, 0.24)
    this.sound('band', 1739, 569, 1.66, 0.59, 0.39, false, 15)
    this.sound('triangle', 1160, 288, 2.17, 0.076, 0.396)
  }
  diesel(dt, intensity, gear = false) {
    this.dieselTick -= dt
    if (this.dieselTick > 0 || intensity <= 0) return
    this.dieselTick = 0.145
    const f = rand(41, 46) + intensity * 9
    this.sound('triangle', f * 2, f, 1.14, 0.179 * intensity)
    this.sound('noise', 176, 64, 0.91, 0.602 * intensity)
    this.sound('sine', f, f * 0.72, 0.82, 0.175 * intensity, 0.069)
    this.sound('band', 391, 86, 0.24, 0.416 * intensity, 0.033)
    if (gear) {
      this.sound('band', rand(630, 820), 261, 0.43, 0.282, 0, false, 9)
      this.sound('triangle', rand(183, 202), 154, 0.31, 0.052, 0.027)
    }
  }
  lockOn() {
    for (const t of [0, 0.405, 0.797]) {
      this.sound('sine', 531, 494, 0.375, 0.084, t)
      this.sound('sine', 1062, 988, 0.277, 0.031, t)
    }
  }
  heavyReady() {
    this.sound('band', 396, 134, 0.431, 0.611)
    this.sound('noise', 1692, 137, 0.231, 0.361, 0.112)
  }
  heavyReload(pos, distance, stage) {
    this.voice = this.streets?.source(pos, distance)
    const gain = 1 / (1 + 0.017 * distance)
    if (stage === 0) {
      this.sound('band', 649, 154, 0.58, 1.3 * gain)
      this.sound('triangle', 147, 68, 0.61, 0.55 * gain, 0.064)
      this.sound('sine', 826, 729, 0.92, 0.18 * gain, 0.091)
    } else {
      const pitch = stage === 1 ? 0.82 : 1.16
      this.sound('band', 254, 1194 * pitch, 1.32, 0.72 * gain)
      for (const t of [0.13, 0.32, 0.48])
        this.sound('band', 1182 * pitch, 343, 0.26, 0.58 * gain, t)
      this.sound('noise', 1721, 126, 0.51, 1.18 * gain, 0.62)
      this.sound('triangle', 174 * pitch, 83, 0.49, 0.39 * gain, 0.66)
    }
    this.voice = null
  }
  hammer(pos, d, secondary = false) {
    this.voice = this.streets?.source(pos, d)
    const g = (secondary ? 1.65 : 1.22) / (1 + d * 0.009)
    this.sound('noise', 3393, 59, 1.79, 2.22 * g, 0, true)
    this.sound('sine', 83, 24, 2.19, 1.54 * g, 0.012, true)
    this.sound('noise', 205, 26, 2.56, 3.26 * g, 0.083, true)
    for (const t of [0.197, 0.441, 0.886, 1.287]) {
      this.sound('triangle', 67, 27, 1.44, (0.424 * g) / (1 + 2 * t), t, true)
      this.sound('band', 444, 81, 2.08, (1.38 * g) / (1 + 2 * t), t, true)
    }
    if (!secondary)
      for (const t of [0.66, 1.26, 1.59]) {
        this.sound('band', 1013, 186, 0.515, 0.614 * g, t)
        this.sound('noise', 411, 91, 0.449, 0.901 * g, t + 0.114)
      }
    this.voice = null
  }
  machine() {
    this.sound('noise', 4148, 74, 0.298, 0.714, 0, true)
    this.sound('triangle', 133, 44, 0.197, 0.293)
    this.sound('band', 2500, 512, 0.11, 0.316, 0.044)
  }
  impact(d, g = 1, pos) {
    this.voice = this.streets?.source(pos, d)
    const vol = g / (1 + d * 0.041)
    this.sound('noise', 1216, 86, 0.769, 1.61 * vol, 0, true)
    this.sound('sine', 147, 37, 0.74, 0.871 * vol)
    this.sound('band', 2783, 284, 0.326, 0.783 * vol)
    this.voice = null
  }
  crunch(d) {
    this.sound('band', 606, 156, 0.71, 1.15 / (1 + d * 0.035), 0, true)
    for (let i = 0; i < 6; i++)
      this.sound(
        'noise',
        rand(762, 5100),
        421,
        rand(0.12, 0.27),
        0.262 / (1 + d * 0.025),
        rand(0.014, 0.25),
      )
  }
  collapse(type, d, large, pos) {
    if (!this.ctx || !this.enabled || d > 128) return
    const now = this.ctx.currentTime
    // Rate limit simultaneous reports from a single blast.
    if (!large && now < this.nextCrack) return
    this.nextCrack = now + 0.049
    this.voice = this.streets.source(pos, d)
    const gain = 1 / (1 + 0.044 * d)
    if (['lamp', 'hedgehog', 'sign', 'wire', 'balcony', 'pole'].includes(type)) {
      this.sound('band', 3180, 191, 0.77, 0.92 * gain, 0, true, 4)
      this.sound('triangle', 612, 87, 0.83, 0.28 * gain, 0.05)
      this.sound('sine', 1235, 919, 1.26, 0.22 * gain, 0.12, true)
    } else if (['fence', 'crate', 'kiosk', 'bag', 'tree'].includes(type)) this.crunch(d)
    else {
      this.sound('noise', 346, 48, large ? 2.34 : 1.13, (large ? 2.87 : 1.2) * gain, 0, true)
      this.sound('band', 630, 94, 1.5, 1.07 * gain, 0.143, true)
      for (let i = 0; i < (large ? 10 : 4); i++)
        this.sound(
          'band',
          rand(650, 1990),
          rand(142, 315),
          rand(0.11, 0.33),
          gain * rand(0.22, 0.62),
          0.09 + rand(0, large ? 1.59 : 0.57),
        )
    }
    if (['hut', 'shop', 'lamp', 'kiosk', 'balcony', 'arcade', 'facade'].includes(type)) {
      this.sound('band', 6744, 3291, 0.47, 0.57 * gain, 0, true)
      for (let i = 0; i < 7; i++)
        this.sound(
          'sine',
          rand(3200, 7300),
          rand(1600, 4700),
          rand(0.09, 0.39),
          0.059 * gain,
          rand(0.02, 0.32),
        )
      if (large) {
        this.sound('noise', rand(510, 892), 73, 1.964, 1.39 * gain, 0.35, true)
        for (let k = 0; k < 4; k++) {
          const t = 0.26 + k * 0.189 + rand(0, 0.12)
          this.sound('band', rand(416, 821), 76, 0.471, 0.69 * gain, t)
          this.sound('noise', rand(1703, 5011), 449, 0.271, 0.31 * gain, t + 0.071)
        }
      }
    }
    this.voice = null
  }
  building(b, d) {
    if (!this.ctx || !this.enabled || d > 175) return
    this.voice = this.streets.source(b, d)
    const gain = 1 / (1 + 0.032 * d)
    for (const t of [0.28, 0.78, 1.31, 1.72]) {
      this.sound('noise', rand(318, 620), 58, 2.05, gain * 1.48, t, true)
      this.sound('band', rand(1207, 1760), 179, 1.03, gain * 0.52, t + 0.13, true)
      this.sound('sine', rand(63, 91), 27, 0.75, gain * 0.34, t + 0.08)
    }
    this.voice = null
  }
  whiz() {
    this.sound('band', 1647, 214, 0.447, 0.396, 0, false, 7.42)
    this.sound('sine', 840, 160, 0.363, 0.034)
  }
  ping(d) {
    const vol = 1 / (1 + d * 0.036)
    this.sound('sine', 2957, 753, 1.46, 0.241 * vol, 0, true)
    this.sound('triangle', 1852, 516, 1.04, 0.164 * vol, 0.056, true)
    this.sound('noise', 4205, 260, 0.32, 0.74 * vol)
  }
  click() {
    this.sound('band', 1709, 663, 0.095, 0.449)
    this.sound('triangle', 313, 118, 0.14, 0.103, 0.018)
  }
  update(dt, speed, steer, throttle, fireDistance, rev = 0) {
    if (!this.ctx || !this.enabled || this.idling) return
    const rpm = clamp(rev + Math.abs(speed) / 11 + 0.141 * Math.abs(steer) + 0.272 * Math.abs(throttle))
    const time = this.ctx.currentTime
    this.exhaust.playbackRate.setTargetAtTime(0.913 + rpm * 1.56, time, 0.134)
    for (const { osc, f } of this.cylinders)
      osc.frequency.setTargetAtTime(f * (1 + rpm * 1.54), time, 0.136)
    this.filter.frequency.setTargetAtTime(134 + rpm * 255, time, 0.061)
    this.filter.Q.setTargetAtTime(1.33 + rpm * 2.4, time, 0.096)
    this.engine.gain.setTargetAtTime(0.052 + rpm * 0.052, time, 0.085)
    this.bed.gain.setTargetAtTime(0.032 + 0.172 / (1 + fireDistance * 0.272), time, 0.44)
    this.clank -= dt * (Math.abs(speed) + Math.abs(steer) * 2.6)
    this.distant -= dt
    this.pop -= dt
    if (this.clank <= 0 && rpm > 0.025) {
      this.clank = rand(0.451, 0.678)
      this.sound('band', rand(510, 1092), 159, 0.205, 0.209)
      this.sound('triangle', rand(370, 534), 139, 0.12, 0.046, 0.023)
      this.sound('band', rand(1410, 2780), 341, 0.146, 0.12 * rpm, 0.041)
      this.sound('noise', rand(294, 591), 92, 0.21, 0.29 * rpm, 0.058)
    }
    if (this.distant <= 0 && !this.cueBus) {
      this.distant = rand(6.1, 13.48)
      this.sound('noise', 236, 58, 2.39, 0.373, 0, true)
      this.sound('sine', 51, 27, 1.87, 0.126, 0.039, true)
    }
    if (this.pop <= 0) {
      this.pop = rand(0.13, 0.65)
      this.sound('band', rand(1086, 5134), 413, 0.123, rand(0.018, 0.092) / (1 + fireDistance * 0.091))
    }
  }
}
