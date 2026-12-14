import { clamp, random, TAU } from '../core/math.js'

// Reusable event buses. Each report keeps its bearing and its filtered
// early reflections while the next one plays from a different street.
export class StreetAudio {
  constructor(ctx, out, hall) {
    this.ctx = ctx
    this.cursor = 0
    const echo = ctx.createGain()
    for (const [seconds, pan, gain, hz] of [
      [0.078, -0.73, 0.232, 2740],
      [0.149, 0.84, 0.168, 1860],
      [0.309, -0.37, 0.088, 1180],
    ]) {
      const delay = ctx.createDelay(0.5),
        filter = ctx.createBiquadFilter(),
        side = ctx.createStereoPanner(),
        vol = ctx.createGain()
      delay.delayTime.value = seconds
      filter.frequency.value = hz
      side.pan.value = pan
      vol.gain.value = gain
      echo.connect(delay).connect(filter).connect(side).connect(vol).connect(out)
    }
    this.early = echo
    this.voices = Array.from({ length: 16 }, () => {
      const filter = ctx.createBiquadFilter(),
        pan = ctx.createStereoPanner(),
        tail = ctx.createGain()
      filter.connect(pan).connect(out)
      pan.connect(echo)
      pan.connect(tail).connect(hall)
      tail.gain.value = 0.53
      return { filter, pan, delay: 0 }
    })
    this.nearby = []
    this.check = 0
  }
  listen(pos, yaw, world, dt) {
    this.x = pos.x
    this.z = pos.z
    this.yaw = yaw
    this.check -= dt
    if (this.check > 0) return
    this.check = 0.38
    let buildings = 0
    for (const b of world.grid.query(pos.x - 19, pos.z - 19, pos.x + 19, pos.z + 19, this.nearby)) {
      if (b.type === 'arcade' || b.type === 'building') buildings++
    }
    this.early.gain.setTargetAtTime(0.23 + 0.77 * clamp(buildings / 11), this.ctx.currentTime, 0.18)
  }
  source(pos, distance) {
    if (!pos || this.x === undefined) return null
    const angle = Math.atan2(pos.x - this.x, this.z - pos.z) - this.yaw
    const slot = this.voices[this.cursor++ % this.voices.length]
    const t = this.ctx.currentTime
    slot.delay = Math.min(0.37, distance * 0.00278)
    slot.pan.pan.setTargetAtTime(Math.sin(angle) * 0.93, t, 0.009)
    slot.filter.frequency.setTargetAtTime(
      (Math.cos(angle) < -0.3 ? 8700 : 15800) / (1 + distance * 0.036),
      t,
      0.006,
    )
    return slot
  }
}

// Soft asymmetric exhaust pulses over the existing motor oscillators.
// The loop ends on the same phase and has no random work on the audio thread.
export function exhaustLoop(c, filter) {
  const rate = c.sampleRate,
    r = random(512),
    buffer = c.createBuffer(1, rate * 2, rate)
  const data = buffer.getChannelData(0)
  const pulses = [0.9, 0.66, 0.82, 0.73, 0.89, 0.59, 0.78, 0.7]
  let rumble = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate,
      f = t * 32 + 0.034 * Math.sin(t * TAU * 2.5),
      pulse = Math.floor(f),
      u = f - pulse
    rumble = rumble * 0.88 + r(-0.12, 0.12)
    const kick = Math.sin(u * TAU * 2.4) + 0.61 * Math.sin(u * TAU * 4.7) + rumble * 2.7
    data[i] = kick * Math.exp(-u * 4.1) * pulses[pulse % 8] * Math.min(u * 52, 1)
  }
  const src = c.createBufferSource()
  src.buffer = buffer
  src.loop = true
  const level = c.createGain()
  level.gain.value = 0.68
  src.connect(level).connect(filter)
  src.start()
  return src
}
