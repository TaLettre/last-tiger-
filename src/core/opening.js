import { clamp, random, v3 } from './math.js'

export const openingDuration = 9.5
const fade = (t, a, b) => {
  const x = clamp((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const closeAt = 5.36
const bearing = v3()

// The tableau uses the live street and the actual wave-one actors. Only their
// presentation changes. No shell, physics, damage or AI clocks run in a shot.
export class Opening {
  constructor(game) {
    this.game = game
    const r = random(1945)
    this.ash = Array.from({ length: 570 }, () => ({
      x: r(-11, 11), y: r(0, 12), z: r(18, 66), size: r(0.024, 0.095), speed: r(0.52, 1.14),
    }))
    this.dust = Array.from({ length: 32 }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * r(1.1, 3.2), y: r(0.21, 1.14), z: r(-3, 2.5), size: r(2.1, 4.7), phase: r(),
    }))
  }
  start() {
    const { units, player } = this.game
    this.actors = units.filter((u) => !u.player).map((u) => ({ u, mark: u.pos.clone() }))
    this.restPitch = player.gunPitch
    this.update(0, 0)
  }
  update(t, before) {
    const { audio, player: u } = this.game
    if (before < 0.24 && t >= 0.24) audio.distantRoll()
    if (before < closeAt && t >= closeAt) audio.hatchLock()
    const closing = clamp((t - 4.74) / (closeAt - 4.74))
    u.model.hatch.rotation.x = 1.29 * (1 - closing ** 2)
    u.gunPitch = this.restPitch - 0.062 * (1 - fade(t, 4.29, 5.93)) +
      0.054 * fade(t, 4.89, 5.93) * (1 - fade(t, 5.93, 7.28))
    u.rev = fade(t, 5.16, 5.88) * (1 - fade(t, 6.27, 7.45))
    u.suspension = (0.004 + 0.006 * u.rev) * Math.sin(t * 29) * (1 - fade(t, 6.7, 7.46))
    u.pose(0)
    const enter = fade(t, 7.37, 9.06)
    for (const { u: tank, mark } of this.actors) {
      tank.model.root.visible = t >= 7.36
      if (!tank.model.root.visible) continue
      const travel = (enter - 1) * 4.8
      tank.pos.set(mark.x + Math.sin(tank.yaw) * travel, mark.y, mark.z - Math.cos(tank.yaw) * travel)
      tank.model.roll(travel, 0)
      tank.pose(0)
    }
  }
  // Horizontal field of view is converted by the shared director for the
  // current letterbox. The last move stays on the clear side of the wires.
  shot(t, look) {
    const { display, player, fx } = this.game,
      cam = display.camera,
      p = player.pos
    const snow = 1 - fade(t, 5, 7.62)
    if (snow > 0) {
      for (const a of this.ash) {
        const x = a.x + t * 0.51 + 0.37 * Math.sin(a.z + t * 1.6)
        const y = (a.y + 12 - t * a.speed) % 12
        fx.haze.put(x, y, a.z, 2, a.size, a.size * 1.48, a.z + t, 1.76, 1.61, 1.48, snow * 0.88)
      }
    }
    if (t < 3.5) {
      // Skim past the burned tram and follow the broken tracks to the square.
      const s = t / 3.5
      cam.position.set(2.59 - 5.19 * fade(s, 0, 0.92), 5.29 - 4.03 * fade(s, 0, 0.94), 13.8 + 29.9 * s)
      look.set(0.3 - Math.sin(s * Math.PI) * 2.7, 1.08 + 1.01 * s, 32 + 23 * s)
      return 76 - 17 * s
    }
    const orbit = clamp((t - 3.5) / 4),
      a = 0.738 + 2.11 * (0.38 * orbit + 0.62 * fade(orbit, 0, 1)),
      radius = 9.4 - 3.41 * fade(orbit, 0, 0.56) + 2.09 * fade(orbit, 0.78, 1)
    cam.position.set(p.x - radius * Math.sin(a), 1.13 + 3.62 * fade(orbit, 0.07, 1), p.z - radius * Math.cos(a))
    look.copy(p).setY(1.91 + 0.4 * Math.sin(orbit * Math.PI))
    look.z -= 1.13 - 0.88 * orbit
    const angle = 68 + 7 * Math.sin(orbit * Math.PI) + 11 * (1 - fade(orbit, 0.08, 0.4))
    if (t < 7.5) return angle

    // Rack the framing over the rear deck toward the advancing silhouettes.
    // Camera-only dust never enters the combat visibility grid or persists on skip.
    const focus = fade(t, 7.5, 8.24)
    cam.position.x += focus * 1.1
    cam.position.y += focus * 0.74
    const lead = this.actors[0].u
    look.sub(cam.position).normalize()
    bearing.copy(lead.pos).setY(1.58).sub(cam.position).normalize()
    look.lerp(bearing, focus).add(cam.position)
    const opacity = fade(t, 7.5, 7.89) * (1 - fade(t, 8.44, 9.42))
    for (const { u } of this.actors) {
      for (const a of this.dust) {
        const age = (a.phase + (t - 7.5) * 0.74) % 1
        const x = a.x * (0.9 + age * 0.5), size = a.size * (1 + age)
        fx.haze.put(u.pos.x + x, a.y + 1.3 * age, u.pos.z + a.z - 3 * age, 0, size, size,
          a.phase * 6 + age, 0.52, 0.41, 0.32, opacity * 0.69 * Math.sin(age * Math.PI))
      }
    }
    return angle - 45 * focus
  }
  light(t) {
    const { display, player } = this.game
    const light = display.lights[4]
    if (t < 3.5) {
      light.position.set(3.97, 4.1, 22)
      light.color.setRGB(1, 0.32, 0.082)
      light.intensity = 67 + 14 * Math.sin(t * 21)
    } else {
      light.position.copy(player.pos).setY(4.3)
      light.position.x -= 3.65
      light.position.z += 1.6
      light.color.setRGB(1, 0.63, 0.31)
      light.intensity = (34 + Math.sin(t * 16) * 4) * (1 - fade(t, 6.7, 8.2))
    }
  }
  clear() {
    if (!this.actors) return
    for (const { u, mark } of this.actors) {
      u.pos.copy(mark)
      u.model.root.visible = true
      u.model.roll(0, 0)
      u.pose(0)
    }
    this.actors = null
    const u = this.game.player
    u.rev = u.suspension = u.smokeTick = u.model.hatch.rotation.x = 0
    u.gunPitch = this.restPitch
    u.pose(0)
  }
}
