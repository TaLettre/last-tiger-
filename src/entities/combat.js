import * as T from 'three'
import { clamp, rand, random, v3 } from '../core/math.js'
import { hitRecord, trace } from '../world/collision.js'

const travel = v3(),
  start = v3(),
  tmp = v3(),
  dummy = new T.Object3D(),
  tint = new T.Color()
const forward = new T.Vector3(0, 0, 1)
const hit = hitRecord()
const capacity = 168
// Dimensionless game scores. No real ammunition, range or armour data.
export function resolveHit(unit, normal, dir, zone, y, kind, elite = false, x = 0, roll = 0.5) {
  const incidence = Math.abs(dir.dot(normal))
  const heading = unit.boss && zone === 'turret' ? (unit.gunYaw ?? unit.yaw) : unit.yaw
  const front = Math.sin(heading) * normal.x - Math.cos(heading) * normal.z
  const face =
    front > 0.59
      ? 0
      : front < -0.59
        ? 2
        : normal.x * Math.cos(unit.yaw) + normal.z * Math.sin(unit.yaw) > 0
          ? 1
          : 3
  if (unit.boss && kind === 'ap') {
    // The turret carries its own scoring regions. Rare upper-hull hits
    // take a chip off the bar without awarding a critical hit.
    const weak = face !== 0 || (zone === 'hull' ? y < 1.05 : Math.abs(x) > 0.62)
    const ricochet = incidence < 0.3 || (!weak && (zone !== 'hull' || roll >= 0.1))
    return {
      face,
      ricochet,
      damage: ricochet ? 0 : !weak ? 24 : face === 0 ? 96 : 124,
      weak: weak && !ricochet,
      cook: false,
    }
  }
  if (kind === 'heavy')
    return { face, ricochet: incidence < 0.39, damage: unit.player ? 34 : 0, cook: false }
  const ring = y > 1.79 && y < 2.081
  const flank = face !== 0 && zone !== 'turret'
  const score = kind === 'ap' ? 1.41 : elite ? 1.19 : 0.94
  const guard = unit.player ? (face === 0 ? 0.816 : face === 2 ? 0.38 : 0.56) : unit.elite ? 0.74 : 0.62
  const ricochet = kind !== 'he' && ((!ring && score * incidence < guard) || incidence < 0.34)
  let damage = kind === 'ap' ? (ring ? 137 : flank ? 119 : 85) : kind === 'he' ? 64 : elite ? 21 : 13
  if (unit.player && ring) damage += 6
  if (unit.player && flank) damage += face === 2 ? 6 : 3
  return { ricochet, damage, face, cook: flank || ring }
}

export class Combat {
  constructor(game) {
    this.game = game
    this.shots = Array.from({ length: capacity }, () => ({ alive: false, pos: v3(), vel: v3(), life: 0 }))
    this.cursor = 0
    const mat = new T.MeshBasicMaterial({ color: new T.Color(5.1, 3.9, 2.71), fog: false })
    this.lines = new T.InstancedMesh(new T.BoxGeometry(), mat, capacity)
    this.lines.frustumCulled = false
    this.lines.count = 0
    game.display.scene.add(this.lines)
  }
  reset() {
    // A separate roll stream keeps armour outcomes independent of FX
    // quality, frame rate and whether the player skipped the sequence.
    this.guardRoll = random(237)
    for (const shot of this.shots) shot.alive = false
    this.lines.count = 0
  }
  shoot(unit, kind, error = 0) {
    const g = this.game,
      p = unit.player,
      mg = kind === 'mg'
    if (unit.repairing) return
    if (mg) {
      if (unit.overheated || unit.mgTime > 0) return
      unit.mgIdle = 0
      unit.mgTime = 0.072
      unit.heat = Math.min(1, unit.heat + 0.022)
      if (unit.heat >= 1) {
        unit.overheated = true
        g.hud.notice('机枪过热', true)
      }
    } else {
      if (unit.reload > 0) return
      if (p) {
        if (!unit.ammo[unit.shell]) {
          if (unit.ammo[1 - unit.shell]) {
            unit.shell = 1 - unit.shell
            g.hud.notice('切换弹种')
          } else {
            g.hud.notice('弹药耗尽', true)
            return
          }
        }
        kind = unit.shell ? 'he' : 'ap'
        unit.ammo[unit.shell]--
        g.stats.shots++
        g.trauma = 0.87
      }
      unit.shoot()
    }
    const shot = this.shots[this.cursor++ % capacity]
    shot.owner = unit
    shot.kind = kind
    shot.life = mg ? 0.96 : 2.25
    shot.alive = true
    shot.skip = unit
    shot.bounces = 0
    shot.whizzed = false
    const speed = mg
      ? 193
      : kind === 'ap'
        ? 166
        : kind === 'he'
          ? 116
          : unit.boss
            ? 115
            : unit.elite
              ? 123
              : 103
    shot.vel.copy(unit.aim)
    if (error)
      shot.vel.add(tmp.set(rand(-error, error), rand(-error, error), rand(-error, error))).normalize()
    shot.vel.multiplyScalar(speed)
    shot.pos.copy(unit.muzzle)
    if (mg) {
      shot.pos.addScaledVector(unit.aim, -4.535)
      shot.pos.x += Math.cos(unit.gunYaw) * 0.568
      shot.pos.z += Math.sin(unit.gunYaw) * 0.568
      const range = clamp(g.range, 7, 76)
      shot.vel.x -= (Math.cos(unit.gunYaw) * 0.568 * speed) / range
      shot.vel.z -= (Math.sin(unit.gunYaw) * 0.568 * speed) / range
      g.fx.emit('flare', shot.pos.x, shot.pos.y, shot.pos.z, 0, 0, 0, 1.092, 0.073)
      g.audio.machine()
    } else if (unit.boss) {
      const d = g.player.pos.distanceTo(unit.pos)
      g.fx.muzzle(shot.pos, unit.aim, true)
      g.fx.flashAt(shot.pos, 1490)
      g.fx.sparks(shot.pos, 63, 15)
      g.audio.hammer(shot.pos, d)
      g.trauma = Math.max(g.trauma, 0.87 * clamp(1 - d / 210, 0.46, 1))
    } else {
      g.fx.muzzle(shot.pos, unit.aim, p)
      g.audio.cannon(p, p ? 0 : g.player.pos.distanceTo(unit.pos), shot.pos)
    }
    // Account for objects that extend inside the barrel's visible span.
    start.copy(unit.pivot)
    travel.subVectors(shot.pos, start)
    const length = travel.length()
    trace(g.world, g.units, start, travel.normalize(), length, unit, hit)
    if (hit.zone) {
      shot.pos.copy(hit.point)
      this.impact(shot, hit, travel)
    }
  }
  splash(shot, point, direct) {
    const g = this.game
    const fallen = g.world.demolition.blast(g, direct, shot.owner)
    if (!fallen && direct?.breakable) g.crush(direct, true, null, shot.owner)
    const nearby = g.world.grid.query(
      point.x - 11,
      point.z - 11,
      point.x + 11,
      point.z + 11,
      (this.nearby ??= []),
    )
    for (const b of nearby) {
      if (!b.breakable || !b.active) continue
      if (b.tier === 1) {
        const dist = Math.hypot(b.x - point.x, b.z - point.z, Math.max(0, point.y - b.h))
        if (dist < 10.4) g.crush(b, true, null, shot.owner)
      } else if (!fallen && b !== direct) {
        // Street impacts can still take a bay off a shop. Measure from the
        // closest intact part so a previous hole cannot absorb the blast.
        for (const a of b.parts) {
          if (!a.active) continue
          const gap = Math.hypot(
            Math.max(0, Math.abs(a.x - point.x) - a.hx),
            Math.max(0, Math.abs(a.z - point.z) - a.hz),
            Math.max(0, a.base - point.y, point.y - a.h),
          )
          if (gap > 4.1) continue
          g.crush(b, true, null, shot.owner)
          break
        }
      }
    }
    let registered = false
    for (const u of g.units) {
      if (u.dead || u === shot.owner) continue
      const d = Math.hypot(point.x - u.pos.x, point.z - u.pos.z, point.y - 1.32)
      if (d > 12.5) continue
      tmp.copy(u.pos).setY(1.5).sub(point).normalize()
      const block = trace(g.world, [], point, tmp, d, null, (this.splashTest ??= hitRecord()))
      if (block.target && block.target.tier !== 1 && block.distance > 0.1) continue
      if (!registered) {
        g.stats.hits++
        registered = true
      }
      g.damage(u, Math.round((u.boss ? 30 : 104) * Math.max(0, 1 - d / 12.5) ** 0.78), shot.owner, 0, false)
      if (g.state === 'finale' || g.state === 'lost') break
    }
  }
  impact(shot, res, dir) {
    const g = this.game,
      u = res.target,
      p = shot.pos,
      mg = shot.kind === 'mg'
    shot.alive = false
    const distance = p.distanceTo(g.player.pos)
    if (shot.kind === 'heavy') {
      if (u?.breakable && !g.world.demolition.blast(g, u, shot.owner)) {
        if (u.parts)
          for (const part of u.parts) if (part.active) g.world.demolition.drop(part, u, u, shot.owner)
        g.crush(u, true, null, shot.owner)
      }
      g.fx.explode(p, 1.66)
      g.audio.impact(distance, 2.13, p)
      g.trauma = Math.max(g.trauma, clamp(1.2 - distance / 54))
      if (u !== g.player) return
    }
    if (shot.kind === 'he') {
      this.splash(shot, p, u)
      g.fx.explode(p, 1.32)
      g.audio.impact(distance, 1.35, p)
      g.trauma = Math.max(g.trauma, clamp(1 - distance / 21))
      return
    }
    if (res.zone === 'hull' || res.zone === 'turret') {
      if (u.dead) {
        g.fx.sparks(p, mg ? 3 : 21)
        if (!mg) g.audio.impact(distance, 1, p)
        return
      }
      if (mg) {
        u.spotted = 3.64
        g.fx.sparks(p, 4, 3)
        return
      }
      if (shot.owner.player && !u.player && !shot.bounces) g.stats.hits++
      const roll = u.boss && shot.kind === 'ap' ? this.guardRoll() : undefined
      const result = resolveHit(
        u,
        res.normal,
        dir,
        res.zone,
        res.localY,
        shot.kind,
        shot.owner.elite,
        res.localX,
        roll,
      )
      if (u.boss && shot.owner.player) {
        g.hud.strike(!result.ricochet)
        if (result.ricochet) g.fx.sparks(p, 64, 17)
      }
      if (result.ricochet && shot.bounces < 1) {
        shot.vel.reflect(res.normal).multiplyScalar(0.72)
        shot.vel.y = Math.max(Math.abs(shot.vel.y), rand(12, 32))
        shot.bounces++
        shot.skip = u
        shot.alive = true
        shot.life = 0.84
        g.fx.sparks(p, 64, 13)
        g.audio.ping(distance)
        if (u.player) {
          g.stats.bounces++
          g.hud.notice('跳弹 · 装甲完好')
          g.trauma = Math.max(g.trauma, 0.53)
          g.hud.damage(u, shot.owner, g.input.yaw, true)
        } else if (shot.owner.player) g.hud.notice('跳弹', true)
        return
      }
      // A second deflection ends the projectile without damaging the player.
      if (result.ricochet && (u.boss || u.player)) return
      if (res.localY < 0.89) {
        const side = res.side > 0 ? 1 : 0
        u.tracks[side] = Math.max(0, u.tracks[side] - 38)
      }
      g.fx.sparks(p, 35, 7.7)
      g.damage(u, result.damage, shot.owner, result.face, result.cook)
      if (result.weak && !u.dead) g.hud.notice('弱点穿透  −' + result.damage)
      g.audio.impact(distance, u.player ? 1.2 : 0.89, p)
      if (!u.dead) g.fx.explode(p, 0.463)
      return
    }
    if (u?.breakable) {
      if (shot.kind === 'ap' && res.part) {
        const bay = u.type === 'facade' || u.type === 'gable' || u.type === 'balcony'
        if (bay && u.house) g.world.demolition.drop(u, u.house, u)
        g.crush(u, true, bay ? null : res.part, shot.owner)
        shot.alive = true
        g.fx.sparks(p, 14, 5)
        return
      }
      if (!mg) g.crush(u, true, null, shot.owner)
      else if (u.type === 'crate' || u.type === 'bag') {
        u.hp -= u.type === 'bag' ? 0.139 : 0.353
        if (u.hp <= 0) g.crush(u, false, null, shot.owner)
      }
    }
    if (mg) {
      g.fx.emit('dust', p.x, p.y, p.z, rand(-0.9, 0.9), 0.633, rand(-0.9, 0.9), 0.65, 0.75)
      if (u) g.fx.sparks(p, 3, 3)
    } else {
      g.fx.explode(p, 0.69)
      g.audio.impact(distance, 0.793, p)
      g.trauma = Math.max(g.trauma, clamp(1 - distance / 16) * 0.91)
    }
  }
  update(dt) {
    const g = this.game
    let count = 0
    for (const s of this.shots) {
      if (!s.alive) continue
      s.life -= dt
      if (s.life <= 0) {
        s.alive = false
        continue
      }
      const mg = s.kind === 'mg'
      s.vel.y -= dt * (mg ? 2.16 : s.kind === 'ap' ? 1.76 : 3.12)
      const d = s.vel.length() * dt
      travel.copy(s.vel).normalize()
      trace(g.world, g.units, s.pos, travel, d, s.skip, hit)
      s.pos.copy(hit.point)
      if (!s.owner.player && !s.whizzed && s.pos.distanceToSquared(g.player.pos) < 135) {
        s.whizzed = true
        g.audio.whiz()
      }
      if (hit.zone) {
        this.impact(s, hit, travel)
        if (!s.alive) continue
      }
      const heavy = s.kind === 'heavy'
      const size = mg ? 0.026 : heavy ? 0.175 : 0.076,
        len = mg ? 1.84 : heavy ? 8.74 : 4.23
      dummy.position.copy(s.pos).addScaledVector(travel, -len * 0.5)
      dummy.quaternion.setFromUnitVectors(forward, travel)
      dummy.scale.set(size, size, len)
      dummy.updateMatrix()
      this.lines.setMatrixAt(count, dummy.matrix)
      this.lines.setColorAt(count++, tint.set(heavy ? 0xffffff : s.owner.player ? 0xffbf57 : 0xff6725))
      if (heavy)
        for (let i = 0; i < 6; i++) {
          tmp.copy(s.pos).addScaledVector(travel, -i * 1.53)
          const size = 1.83 - i * 0.19
          g.fx.bright.put(tmp.x, tmp.y, tmp.z, 2, size, size, 0, 9, 6.9, 4.9, 1 - i * 0.137)
        }
      g.fx.bright.put(
        s.pos.x,
        s.pos.y,
        s.pos.z,
        2,
        mg ? 0.284 : 0.923,
        mg ? 0.284 : 0.923,
        0,
        6.6,
        2.17,
        0.497,
        0.94,
      )
    }
    this.lines.count = g.state === 'finale' ? 0 : count
    this.lines.instanceMatrix.needsUpdate = true
    if (count) this.lines.instanceColor.needsUpdate = true
  }
}
