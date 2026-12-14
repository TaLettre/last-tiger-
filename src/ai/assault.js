import { Navigation } from './navigation.js'
import { clamp, rand, v3, wrap } from '../core/math.js'
import { hitRecord, trace } from '../world/collision.js'
import { bossReloadTime } from '../entities/tank.js'

import { entry } from './formation.js'

const waves = [
  [
    [-0.54, 12, 0],
    [-50, 52, -1],
  ],
  [
    [-6, -51, 0],
    [49, 54, 1],
    [-52, 1, -1],
    [5, 99, 0],
  ],
  [
    [-4, -22, 0, 1],
    [51, -49, 1, 1],
    [-54, 51, -1],
    [51, 95, 1],
    [-7, 100, 0],
  ],
]
export const waveNames = ['前哨巡逻队', '南北夹击', '最后攻势', '近卫重型突破群']
const eye = v3(),
  target = v3(),
  ray = v3(),
  test = hitRecord(),
  lowTest = hitRecord(),
  low = v3()
const reloadBeats = [0.78, 6.1, 13.45]
export class Assault {
  constructor(game) {
    this.game = game
    this.nav = new Navigation(game.world)
  }
  coverLost(b) {
    const { world, units, player } = this.game
    for (const u of units) {
      if (!u.ai || u.dead || u.player || u.boss) continue
      const ai = u.ai,
        x = b.x - u.pos.x,
        z = b.z - u.pos.z
      const d = Math.hypot(x, z)
      if (d > 13 || b.base > 3.28 || ai.escape > 0) continue
      const facing = (player.pos.x - u.pos.x) * x + (player.pos.z - u.pos.z) * z
      if (ai.cover !== b && (d > 8.5 || facing <= 0)) continue
      ai.escape = 2.16
      ai.aim = u.warning = ai.navTimer = ai.hold = 0
      ai.cover = null
      world.veils.add(eye.copy(u.pos).setY(1.75), 5.84, 5.24, true)
    }
  }
  spawn(wave, street) {
    const game = this.game,
      p = game.player.pos
    if (wave === 4) {
      const yaw = street.dir > 0 ? Math.PI : 0
      for (const [slot, lane] of street.lanes.entries()) {
        const u = (lane.unit = game.spawn(
          slot ? 't34' : 'is2',
          lane.x,
          street.z + street.dir * lane.to,
          yaw,
        ))
        if (u.boss) game.boss = u
        this.assign(u, slot ? Math.sign(lane.x - street.x) : 0, slot)
      }
      const { x, z } = entry(
        game,
        this.nav,
        -Math.sin(game.player.yaw) * 65,
        55 + Math.cos(game.player.yaw) * 65,
        1,
      )
      this.assign(game.spawn('t34', x, z, Math.atan2(p.x - x, z - p.z)), 1, 3)
      return
    }
    let i = 0
    for (const [sx, sz, wing, elite] of waves[wave - 1]) {
      const intro = wave === 1 && Math.hypot(p.x, p.z - 55) < 4
      const { x, z } = intro ? { x: sx, z: sz } : entry(game, this.nav, sx, sz, wing)
      const u = game.spawn(elite ? 'elite' : 'sherman', x, z, Math.atan2(p.x - x, z - p.z))
      this.assign(u, wing, i)
      u.reload = wave === 1 ? 6.36 + i * 1.57 : 3.91 + i * 1.39
      i++
    }
  }
  assign(u, wing, i) {
    if (u.escort && u.numberPlate)
      u.numberPlate.material = this.game.m.guardNumbers[i - 1] ?? this.game.m.insignia
    u.ai = {
      wing,
      role: u.boss ? 'heavy' : u.escort && i === 3 ? 'rear' : wing ? 'flank' : 'patrol',
      escape: 0,
      cover: null,
      rev: this.nav.version,
      slot: i,
      delay: u.boss || u.escort ? i * 0.16 : 0.86 + i * 0.84,
      navTimer: 0,
      path: [],
      node: 0,
      aim: 0,
      back: 0,
      wait: 0,
      lastX: u.pos.x,
      lastZ: u.pos.z,
      retreat: 0,
      hold: 0,
      coverCheck: 0,
    }
    if (u.boss || u.escort) u.reload = u.boss ? 2.55 : 3.78 + i * 1.12
  }
  update(u, dt) {
    const game = this.game,
      ai = u.ai,
      p = game.player.pos
    const x = p.x - u.pos.x,
      z = p.z - u.pos.z,
      d = Math.hypot(x, z)
    ai.delay -= dt
    ai.navTimer -= dt
    ai.back -= dt
    ai.retreat -= dt
    ai.coverCheck -= dt
    ai.hold -= dt
    ai.escape -= dt
    if (ai.rev !== this.nav.version) {
      ai.rev = this.nav.version
      ai.navTimer = 0
    }
    eye.copy(u.pos).setY(u.pos.y + 2.38)
    target.copy(p).setY(1.403)
    ray.subVectors(target, eye).normalize()
    trace(game.world, game.units, eye, ray, d + 3, u, test)
    const obscured = game.world.veils.between(eye, target)
    const sees = !obscured && test.target === game.player && d < (u.boss ? 165 : 135)
    let cover = test.target?.breakable ? test : null
    if (sees && d < 90) {
      low.copy(p).setY(0.49)
      trace(game.world, [], eye, ray.subVectors(low, eye).normalize(), d, null, lowTest)
      if (
        lowTest.target?.tier === 1 &&
        ['wall', 'bag', 'fence'].includes(lowTest.target.type) &&
        lowTest.distance > d - 17
      )
        cover = lowTest
    }
    ai.cover = cover && cover.distance < 13 ? cover.target : null
    const breaching = !obscured && cover && d < (u.boss ? 143 : 92) && cover.distance > (u.boss ? 0.2 : 3.2)
    ai.breaching = breaching ? cover.target : null
    // Aim independently while travelling. When sight is interrupted, keep
    // the last assigned lane and replan around the obstruction.
    const travel = d / (u.boss ? 115 : u.elite ? 123 : 103)
    target.addScaledVector(game.player.velocity, travel * (u.boss ? 0.75 : u.elite ? 0.912 : 0.613))
    target.y += travel * travel * 1.43
    if (breaching) {
      const b = cover.target
      target.copy(cover.point)
      const section = u.boss && cover.part ? cover.part : b
      target.y = section.base + Math.min(1.85, (section.h - section.base) * 0.62)
      target.y += cover.distance ** 2 * 0.000126
    }
    const lined = u.slew(target, dt)
    if (ai.delay > 0) {
      u.pose(dt)
      return
    }
    const previousReload = u.reload
    const canFire = ai.escape <= 0 && lined && (sees || breaching) && u.reload <= 0
    if (canFire) {
      if (u.boss && ai.aim === 0) game.audio.lockOn()
      ai.aim += dt
      u.warning = clamp(ai.aim / (u.boss ? 1.2 : u.elite ? 0.91 : 1.27))
      if (u.warning > 0.46) u.spotted = Math.max(u.spotted, 0.25)
      if (u.warning >= 1) {
        const spread = breaching
          ? 0.002
          : u.boss
            ? 0.007
            : u.elite
              ? 0.012
              : game.wave === 1
                ? 0.029
                : 0.021
        game.combat.shoot(u, u.boss ? 'heavy' : 'enemy', spread)
        ai.aim = u.warning = 0
        ai.retreat = u.boss ? 0 : ai.wing ? 0.61 : 1.3
      }
    } else ai.aim = u.warning = 0
    // A reloading unit can pause briefly at the edge of a solid block.
    if (
      !u.boss &&
      !u.escort &&
      !sees &&
      test.target &&
      !breaching &&
      u.reload > 2.4 &&
      ai.coverCheck <= 0
    ) {
      ai.coverCheck = 3.1
      const cell = this.nav.nearest(u.pos.x, u.pos.z)
      if (this.nav.shelter[cell] && d < 65) ai.hold = Math.min(1.3, u.reload * 0.35)
    }
    const cycling = game.boss?.ai.fired && game.boss.reload > 0
    const pressure = !!(u.escort && cycling)
    if (u.escort && pressure !== ai.pressure) {
      ai.pressure = pressure
      ai.navTimer = 0
      if (pressure) ai.retreat = 0
    }
    const flanking = ai.wing !== 0
    const stop =
      (breaching && !pressure && (u.boss || u.reload < 1.8)) ||
      (sees && d < (u.boss ? 28 : pressure ? 9 : u.escort ? 14 : flanking ? 22 : 50))
    let forward = 0,
      steer = 0
    if (u.boss && cycling) {
      // Turn the hull independently of the turret, including when sight is lost.
      const delta = wrap(Math.atan2(x, -z) - u.yaw)
      steer = clamp(delta * 1.35, -0.42, 0.42)
      if (sees && !breaching && Math.abs(delta) < 0.38)
        forward = d > 31 ? 0.37 : d < 12 ? -0.46 : 0
      ai.back = ai.wait = ai.navTimer = 0
    } else if (!canFire && (pressure || ai.retreat <= 0) && !stop && ai.hold <= 0) {
      if (ai.navTimer <= 0) {
        let tx = p.x,
          tz = p.z
        if (u.escort && d > 15) {
          // Spread around the moving player in hull space. Shorten an
          // unreachable flank to a nearby open courtyard or wall breach.
          const yaw = game.player.yaw,
            rear = ai.role === 'rear'
          const side = rear ? 0 : ai.wing * (pressure ? clamp(d * 0.34, 7, 16) : clamp(d * 0.61, 17, 39))
          const behind = pressure ? (rear ? 10 : 4) : rear ? clamp(d * 0.65, 17, 32) : ai.slot === 1 ? 9 : 18
          tx += Math.cos(yaw) * side - Math.sin(yaw) * behind
          tz += Math.sin(yaw) * side + Math.cos(yaw) * behind
          if (Math.hypot(tx - u.pos.x, tz - u.pos.z) < 8 || ai.close) {
            tx = p.x
            tz = p.z
            ai.close = true
          }
          if (d > 55) ai.close = false
        } else if (flanking && d > 27) {
          const offset = ai.wing * (sees ? 10 : 22)
          tx += Math.cos(game.player.yaw) * offset
          tz += Math.sin(game.player.yaw) * offset
          if (p.x > 176 && p.x < 202) {
            tx = ai.wing > 0 ? 211 : 166
            tz = p.z
          }
        }
        ai.path = this.nav.route(u.pos, tx, tz, game.units)
        if (flanking && (!ai.path.length || (u.escort && ai.path.length > Math.max(39, d * 1.02))))
          ai.path = this.nav.route(u.pos, p.x, p.z, game.units)
        ai.node = 0
        ai.navTimer = pressure ? rand(0.32, 0.52) : u.escort ? rand(0.58, 0.94) : rand(1.05, 1.72)
      }
      let next = ai.path[ai.node]
      while (next && Math.hypot(next.x - u.pos.x, next.z - u.pos.z) < 3.24) next = ai.path[++ai.node]
      const goal = next || p
      const desired = Math.atan2(goal.x - u.pos.x, u.pos.z - goal.z)
      const diff = wrap(desired - u.yaw)
      steer = clamp(diff * 1.94, -1, 1)
      forward = clamp(1.16 - Math.abs(diff) * 0.759, 0, 1)
      if (sees && d < 37 && !u.escort) forward *= 0.65
      if (forward > 0.31) {
        if (Math.hypot(u.pos.x - ai.lastX, u.pos.z - ai.lastZ) < 1.2) ai.wait += dt
        else {
          ai.wait = 0
          ai.lastX = u.pos.x
          ai.lastZ = u.pos.z
        }
        if (ai.wait > 1.68) {
          ai.back = 1.45
          ai.wait = 0
          ai.navTimer = 1.68
        }
      }
    } else if (!canFire && sees) {
      forward = pressure ? (d < 7 ? -0.55 : 0) : ai.retreat > 0 || d < 13 ? -0.71 : 0
      steer = clamp(wrap(Math.atan2(x, -z) - u.yaw) * 1.5, -1, 1)
    }
    if (ai.back > 0) {
      forward = -1
      steer = ai.slot % 2 ? 1 : -1
    }
    if (ai.escape > 0) {
      forward = -0.89
      steer = (ai.wing || (ai.slot % 2 ? 1 : -1)) * 0.49
    }
    u.drive(forward, steer, dt, game)
    // The shot belongs to the end of this step. Start at the full 20.0 s
    // and advance sound and HUD from the same simulation clock as the AI.
    u.pose(u.boss && previousReload === 0 && u.reload > 0 ? 0 : dt)
    if (u.boss && ai.fired && previousReload > 0) {
      for (let i = 0; i < reloadBeats.length; i++) {
        const at = bossReloadTime - reloadBeats[i]
        if (previousReload > at && u.reload <= at) game.audio.heavyReload(u.pos, d, i)
      }
      if (u.reload === 0) game.audio.heavyReady()
    }
  }
}
