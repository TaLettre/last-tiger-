import { clamp, v3 } from '../core/math.js'
import { LIMIT, solidAtGround } from './grid.js'

const rayBoxes = [],
  driveBoxes = []

// Continuous segment against a yawed box. Distances are measured on the
// normalized world ray, even for a hit against a rotating turret.
export function hitRecord() {
  return { distance: 0, normal: v3(), point: v3(), target: null, zone: '', side: 0, localX: 0, localY: 0 }
}
function boxHit(out, source, dir, x, z, minY, maxY, hx, hz, yaw, target, zone, part = null) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const ox = source.x - x,
    oz = source.z - z
  const a = c * ox + s * oz,
    b = -s * ox + c * oz
  const dx = c * dir.x + s * dir.z,
    dz = -s * dir.x + c * dir.z
  let enter = 0,
    end = out.distance,
    axis = 0,
    sign = 0
  for (let i = 0; i < 3; i++) {
    const p = i === 0 ? a : i === 1 ? source.y : b
    const v = i === 0 ? dx : i === 1 ? dir.y : dz
    const lo = i === 0 ? -hx : i === 1 ? minY : -hz
    const hi = i === 0 ? hx : i === 1 ? maxY : hz
    if (Math.abs(v) < 1e-7) {
      // Adjacent procedural bays can differ by a few ULPs at a shared edge.
      if (p < lo - 1e-6 || p > hi + 1e-6) return
      continue
    }
    let t = (lo - p) / v,
      u = (hi - p) / v
    if (t > u) {
      const tmp = t
      t = u
      u = tmp
    }
    if (t > enter) {
      enter = t
      axis = i
      sign = v > 0 ? -1 : 1
    }
    end = Math.min(end, u)
    if (enter > end) return
  }
  if (enter >= out.distance || end < 0) return
  out.distance = enter
  out.target = target
  out.part = part
  out.zone = zone
  out.localY = source.y + dir.y * enter - (target.pos?.y ?? 0)
  out.localX = a + dx * enter
  out.side = axis === 0 ? sign : 0
  if (axis === 0) out.normal.set(c * sign, 0, s * sign)
  else if (axis === 1) out.normal.set(0, sign, 0)
  else out.normal.set(-s * sign, 0, c * sign)
  if (!sign) out.normal.copy(dir).negate()
}

export function trace(world, units, source, dir, range, ignore, out, camera = false) {
  out.distance = range
  out.target = null
  out.part = null
  out.zone = ''
  out.side = 0
  out.normal.set(0, 1, 0)
  if (dir.y < 0 && source.y >= 0 && -source.y / dir.y < range) {
    out.distance = -source.y / dir.y
    out.zone = 'ground'
  }
  const ex = source.x + dir.x * range,
    ez = source.z + dir.z * range
  const minX = Math.min(source.x, ex) - 1e-6,
    maxX = Math.max(source.x, ex) + 1e-6
  const minZ = Math.min(source.z, ez) - 1e-6,
    maxZ = Math.max(source.z, ez) + 1e-6
  const boxes = world.grid?.query(minX, minZ, maxX, maxZ, rayBoxes) ?? world.blocks
  const low = Math.min(source.y, source.y + dir.y * range),
    high = Math.max(source.y, source.y + dir.y * range)
  for (const b of boxes) {
    if (
      !b.active ||
      (camera && b.tier === 1) ||
      b.h < low ||
      b.base > high ||
      b.x + b.hx < minX ||
      b.x - b.hx > maxX ||
      b.z + b.hz < minZ ||
      b.z - b.hz > maxZ
    )
      continue
    if (b.parts && !camera) {
      for (const a of b.parts)
        if (a.active && a.h >= low && a.base <= high)
          boxHit(out, source, dir, a.x, a.z, a.base, a.h, a.hx, a.hz, 0, b, 'cover', a)
    } else boxHit(out, source, dir, b.x, b.z, b.base || 0, b.h, b.hx, b.hz, 0, b, 'cover')
  }
  if (!camera)
    for (const unit of units) {
      if (unit === ignore) continue
      const p = unit.pos,
        t = unit.player
      if (p.x + 4 < minX || p.x - 4 > maxX || p.z + 4 < minZ || p.z - 4 > maxZ) continue
      boxHit(
        out,
        source,
        dir,
        p.x,
        p.z,
        p.y + 0.09,
        p.y + 1.93,
        t ? 1.78 : unit.boss ? 1.75 : unit.escort ? 1.54 : 1.4,
        t ? 3.23 : unit.boss ? 3.38 : unit.escort ? 3.08 : 2.68,
        unit.yaw,
        unit,
        'hull',
      )
      if (!unit.detached)
        boxHit(
          out,
          source,
          dir,
          p.x,
          p.z,
          p.y + 1.93,
          p.y + (t ? 3.14 : 3),
          t ? 1.345 : unit.boss ? 1.476 : unit.escort ? 1.19 : 1.08,
          t ? 1.63 : unit.boss ? 1.69 : unit.escort ? 1.42 : 1.2,
          unit.gunYaw,
          unit,
          'turret',
        )
    }
  out.point.copy(source).addScaledVector(dir, out.distance)
  return out
}
export function projectOffBox(p, r, b) {
  const qx = p.x - clamp(p.x, b.x - b.hx, b.x + b.hx),
    qz = p.z - clamp(p.z, b.z - b.hz, b.z + b.hz)
  const dist = qx * qx + qz * qz
  if (dist >= r * r) return false
  if (dist > 1e-7) {
    const k = (r - Math.sqrt(dist)) / Math.sqrt(dist)
    p.x += qx * k
    p.z += qz * k
  } else {
    const x = p.x - b.x,
      z = p.z - b.z
    if (b.hx - Math.abs(x) < b.hz - Math.abs(z)) p.x = b.x + (x < 0 ? -1 : 1) * (b.hx + r)
    else p.z = b.z + (z < 0 ? -1 : 1) * (b.hz + r)
  }
  return true
}
const sample = v3()
export function resolveVehicle(unit, game) {
  const p = unit.pos,
    dx = Math.sin(unit.yaw),
    dz = -Math.cos(unit.yaw)
  const radius = unit.player || unit.boss ? 1.733 : unit.escort ? 1.517 : 1.39,
    span = unit.player || unit.boss || unit.escort ? 1.574 : 1.268
  for (let i = -1; i <= 1; i++) {
    const x = dx * span * i,
      z = dz * span * i
    sample.set(p.x + x, 0, p.z + z)
    const boxes =
      game.world.grid?.query(
        sample.x - radius,
        sample.z - radius,
        sample.x + radius,
        sample.z + radius,
        driveBoxes,
      ) ?? game.world.blocks
    for (const b of boxes) {
      if (
        !solidAtGround(b) ||
        Math.abs(sample.x - b.x) > b.hx + radius ||
        Math.abs(sample.z - b.z) > b.hz + radius
      )
        continue
      if (b.tier === 1) {
        const qx = Math.max(0, Math.abs(sample.x - b.x) - b.hx),
          qz = Math.max(0, Math.abs(sample.z - b.z) - b.hz)
        if (qx * qx + qz * qz < radius * radius && Math.abs(unit.speed) + Math.abs(unit.steer) > 0.08) {
          game.crush(b, false, null, unit)
          unit.speed *= b.type === 'wall' || b.type === 'kiosk' ? 0.71 : 0.87
          unit.kick = Math.max(unit.kick, 0.036)
        }
      } else if (b.parts) {
        for (const a of b.parts)
          if (solidAtGround(a)) {
            const beforeX = sample.x,
              beforeZ = sample.z
            if (!projectOffBox(sample, radius, a)) continue
            if ((unit.player || (unit.boss && b.type === 'barricade')) && Math.abs(unit.speed) > 2.6) {
              sample.x = beforeX
              sample.z = beforeZ
              game.crush(b, false, null, unit)
              unit.speed *= 0.47
              unit.kick = 0.113
              game.trauma = Math.max(game.trauma, 0.66)
              break
            }
          }
      } else projectOffBox(sample, radius, b)
    }
    for (const other of game.units) {
      if (unit === other) continue
      const a = sample.x - other.pos.x,
        b = sample.z - other.pos.z
      const dist = Math.hypot(a, b),
        d = radius + (other.player ? 2.24 : 1.973)
      if (dist < d && dist > 0.001) {
        sample.x += (a * (d - dist)) / dist
        sample.z += (b * (d - dist)) / dist
      }
    }
    p.x = clamp(sample.x - x, -LIMIT, LIMIT)
    p.z = clamp(sample.z - z, -LIMIT, LIMIT)
  }
}
