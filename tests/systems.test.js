import { test } from 'node:test'
import assert from 'node:assert/strict'
import { v3, turn, wrap } from '../src/core/math.js'
import { Navigation } from '../src/ai/navigation.js'
import { trace, hitRecord, projectOffBox } from '../src/world/collision.js'
import { resolveHit } from '../src/entities/combat.js'
import { BlockGrid } from '../src/world/grid.js'

test('a dynamic street prop has one collision record across grid seams and is fully removable', () => {
  const grid = new BlockGrid([])
  const b = { x: 1, z: 1, hx: 4, hz: 2, active: true }
  grid.insert(b)
  assert.deepEqual(grid.query(-12, -12, 12, 12, []), [b])
  b.active = false
  assert.deepEqual(grid.query(-12, -12, 12, 12, []), [])
  grid.remove(b)
  assert.ok(grid.cells.every((list) => !list.includes(b)))
})

test('the boss uses local scoring regions, independent turret rotation and a bounded chip chance', () => {
  const u = { boss: true, yaw: 0, gunYaw: Math.PI / 2 }
  const n = v3(0, 0, -1),
    d = v3(0, 0, 1)
  const scored = Array.from({ length: 100 }, (_, i) =>
    resolveHit(u, n, d, 'hull', 1.44, 'ap', false, 0, i / 100),
  )
  assert.equal(scored.filter((x) => x.ricochet).length, 90)
  assert.ok(scored.every((x) => !x.weak && (x.ricochet ? x.damage === 0 : x.damage === 24)))
  assert.ok(resolveHit(u, n, d, 'hull', 0.71, 'ap').weak)
  for (const x of [-1, 0, 1]) {
    const result = resolveHit(u, v3(1, 0, 0), v3(-1, 0, 0), 'turret', 2.4, 'ap', false, x)
    assert.equal(result.face, 0)
    assert.equal(result.weak, x !== 0)
  }
})

test('a thin barrier intercepts a projectile that would otherwise skip it', () => {
  const wall = { x: 0, z: 4, hx: 2, hz: 0.06, h: 3, active: true, breakable: true }
  const world = { blocks: [wall] }
  const res = trace(world, [], v3(0, 1, 10), v3(0, 0, -1), 14, null, hitRecord())
  assert.equal(res.target, wall)
  assert.equal(res.normal.z, 1)
  assert.ok(Math.abs(res.point.z - 4.06) < 0.0001)
  wall.active = false
  assert.equal(trace(world, [], v3(0, 1, 10), v3(0, 0, -1), 14, null, res).zone, '')
})

test('rotating hull, moving turret and persistent hull of a wreck have separate intersections', () => {
  const unit = { pos: v3(), yaw: Math.PI / 4, gunYaw: 0 }
  const ray = (y) => trace({ blocks: [] }, [unit], v3(0.2, y, 8), v3(0, 0, -1), 14, null, hitRecord())
  const one = ray(1.5)
  assert.equal(one.zone, 'hull')
  assert.ok(Math.abs(one.normal.x) > 0.69)
  assert.equal(ray(2.4).zone, 'turret')
  unit.dead = unit.detached = true
  unit.model = { root: { visible: true } }
  assert.equal(ray(2.4).target, null)
  assert.equal(ray(1.45).target, unit)
})

test('arcade hit scores differentiate a direct hit and a glancing bounce', () => {
  const n = v3(0, 0, -1),
    player = { player: true, yaw: 0 }
  assert.ok(resolveHit(player, n, v3(0.71, 0, 0.704), 'hull', 1.4, 'enemy').ricochet)
  assert.ok(!resolveHit(player, n, v3(0, 0, 1), 'hull', 1.4, 'enemy').ricochet)
  assert.ok(resolveHit({ yaw: 0 }, n, v3(0, 0, 1), 'turret', 2, 'ap').cook)
})

test('turning crosses the compass seam along the short arc', () => {
  assert.ok(Math.abs(wrap(turn(3.13, -3.13, 0.2) + 3.13)) < 1e-7)
})

test('sliding collision preserves tangential progress', () => {
  const p = v3(2.8, 0, -1)
  assert.ok(projectOffBox(p, 1.5, { x: 0, z: 0, hx: 2, hz: 4 }))
  assert.equal(p.x, 3.5)
  assert.equal(p.z, -1)
})

test('path finder routes around city blocks and avoids wrecks', () => {
  const box = { x: 0, z: 0, hx: 6, hz: 12 }
  const nav = new Navigation({ blocks: [box] })
  const path = nav.route(v3(-20, 0, 0), 20, 0, [{ dead: true, pos: v3(-16, 0, 0) }])
  assert.ok(path.some((node) => Math.abs(node.z) > 12))
  assert.deepEqual(path.at(-1), { x: 20, z: 0 })
  for (const n of path) assert.ok(n.x !== -16 || n.z !== 0)
})
