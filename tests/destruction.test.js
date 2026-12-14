import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Navigation } from '../src/ai/navigation.js'
import { v3 } from '../src/core/math.js'
import { BlockGrid, Veils } from '../src/world/grid.js'
import { trace, hitRecord, resolveVehicle } from '../src/world/collision.js'
import { collapse, restore } from '../src/world/structures.js'
import { Slots } from '../src/world/scenery.js'

const box = (base = 0) => ({ x: 0, z: 0, hx: 4, hz: 0.31, base, h: base + 3, active: true })
const ray = (world, x, y) => trace(world, [], v3(x, y, 10), v3(0, 0, -1), 20, null, hitRecord())

test('a local breach opens only its course, full collapse updates A* before the next tick', () => {
  const b = { ...box(), tier: 2, breakable: true, obj: { visible: true }, parts: [] }
  for (let i = -3; i <= 3; i++)
    for (let j = 0; j < 2; j++) {
      b.parts.push({ ...box(), x: i, hx: 0.5, base: 1.5 * j, h: 1.5 * (j + 1), obj: new Slots() })
    }
  const city = { blocks: [b], grid: new BlockGrid([b]), covers: [b] }
  const nav = new Navigation(city)
  const direct = () => nav.route(v3(0, 0, 10), 0, -10).every((n) => n.x === 0)
  const hit = ray(city, 0, 2)
  assert.equal(hit.target, b)
  assert.equal(direct(), false)
  assert.ok(collapse(city, b, hit.part))
  assert.equal(collapse(city, b, hit.part), false)
  assert.equal(ray(city, 0, 2).target, null)
  assert.equal(ray(city, 2, 2).target, b)
  assert.equal(ray(city, 0, 0.2).target, b)
  assert.equal(direct(), false)
  assert.ok(collapse(city, b))
  assert.equal(direct(), true)
  assert.equal(ray(city, 0, 0.2).target, null)
  restore(city)
  assert.equal(ray(city, 0, 2).part, hit.part)
  assert.equal(direct(), false)
})

test('a rigid core stops a moving hull, an overhead slab only intercepts high rays', () => {
  const unit = { pos: v3(0, 0, 3.4), yaw: 0, speed: 10, steer: 0, player: true }
  const slab = box(4.1),
    core = box()
  const world = { blocks: [slab, core], grid: new BlockGrid([slab, core]) }
  const game = { units: [unit], world }
  resolveVehicle(unit, game)
  assert.ok(unit.pos.z > 3.6)
  assert.equal(ray(world, 0, 2).target, core)
  unit.pos.z = 3.4
  core.active = false
  resolveVehicle(unit, game)
  assert.ok(Math.abs(unit.pos.z - 3.4) < 1e-10)
  assert.equal(ray(world, 0, 2).target, null)
  assert.equal(ray(world, 0, 5).target, slab)
})

test('debris in an instanced batch restores its initial tilted matrix after reset', () => {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 2)
  const initial = new T.Matrix4().makeRotationY(0.412).setPosition(5, 3, 2)
  mesh.setMatrixAt(1, initial)
  const slots = new Slots(),
    m = new T.Matrix4()
  slots.bind(mesh, 1)
  slots.show(false)
  mesh.getMatrixAt(1, m)
  assert.equal(m.determinant(), 0)
  mesh.setMatrixAt(1, new T.Matrix4().makeRotationX(1.2))
  slots.show(true)
  mesh.getMatrixAt(1, m)
  assert.deepEqual(m.elements, initial.elements.map(Math.fround))
  mesh.getMatrixAt(0, m)
  assert.equal(m.determinant(), 1)
})

test('visibility fades symmetrically without adding collision volumes or growing the smoke pool', () => {
  const v = new Veils(),
    a = v3(-15, 2, 0),
    b = v3(15, 2, 0)
  for (let i = 0; i < 100; i++) v.add(v3(0, 2, 0), 5, 5)
  assert.equal(v.pool.length, 24)
  assert.ok(v.between(a, b) && v.between(b, a))
  assert.ok(!v.between(v3(5, 2, 0), b))
  v.update(4)
  assert.ok(!v.between(a, b))
  v.add(v3(0, 2, 0), 10, 8, true)
  assert.ok(v.between(a, b))
  v.reset()
  assert.ok(!v.between(a, b))
})
