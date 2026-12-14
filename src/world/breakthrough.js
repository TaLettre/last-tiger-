import { Batch } from '../assets/geometry.js'
import { Slots } from './scenery.js'
import { streets } from './layout.js'

// A late addition to the live grid. No dormant obstacles, changes to the
// seeded street layout or extra navigation costs during the Sherman waves.
export function selectStreet(game) {
  const {
    world,
    units,
    player: { pos: p },
  } = game
  const candidates = [],
    boxes = []
  function offer(road, tramZ, side, dir, existing = null, remote = false) {
    const x = road - side * 0.94,
      z = tramZ + dir * 8.8
    const d = Math.hypot(p.x - x, p.z - z - dir * 6)
    if (d < 42 || (!remote && d > 146) || Math.abs(z) > 249 || Math.abs(x) > 260) return
    const along = dir * (p.z - z)
    if (along < 8) return
    const tramX = existing?.x ?? road + side * 2.74
    const outer = tramX + side * (existing ? 3.86 + Math.abs(existing.angle) * 4.4 : 3.56)
    const inner = road - side * 6.18
    const end = z + dir * 24,
      back = z - dir * 17
    const min = Math.min(end, back),
      max = Math.max(end, back)
    const left = Math.min(inner, outer) - 1.56,
      right = Math.max(inner, outer) + 1.56
    if (
      units.some((u) => u.pos.x > left - 3 && u.pos.x < right + 3 && u.pos.z > min - 3 && u.pos.z < max + 3)
    )
      return
    let clutter = 0
    for (const b of world.grid.query(left, min, right, max, boxes)) {
      if (b.base > 3.41 || (existing && b.type === 'tram' && Math.abs(b.z - tramZ) < 6)) continue
      if (b.tier !== 1) return
      const run = dir * (b.z - z)
      clutter += run > 3 && run < 25 && Math.abs(b.x - x) < b.hx + 2.35 ? 15 : 1
    }
    for (const fire of world.fires) {
      const run = (fire.z - z) * dir
      if (run > -2 && run < 29 && Math.abs(fire.x - x) < 2.6 + fire.size) clutter += 84
    }
    const score = Math.abs(d - 68) + Math.abs(p.x - x) * 0.47 + clutter * 1.3 - (existing ? 29 : 0)
    candidates.push({ x, z, dir, side, tramX, tramZ, existing, outer, inner, score })
  }
  for (const car of world.trams) for (const dir of [-1, 1]) offer(0, car.z, Math.sign(car.x), dir, car)
  // Parallel arteries provide a local entrance when the previous wave
  // ended far from the tram line or wrecks have blocked the running shot.
  for (const road of streets) {
    if (Math.abs(road - p.x) > 130 || Math.abs(road) > 240) continue
    for (let z = -227; z <= 237; z += 6)
      for (const dir of [-1, 1]) offer(road, z, road === 0 ? 1 : Math.sign(road), dir)
  }
  // If late-game wrecks have filled every nearby lane, expand the search
  // across the district before considering a blocked spawn.
  if (!candidates.length)
    for (const road of streets)
      for (let z = -210; z <= 229; z += 20) for (const dir of [-1, 1]) offer(road, z, 1, dir, null, true)
  candidates.sort((a, b) => a.score - b.score)
  for (const c of candidates) {
    const start = { x: c.x, z: c.z + c.dir * 6 }
    if (game.assault.nav.route(start, p.x, p.z, units).length) return c
  }
  return candidates[0]
}

function roadblock(world, x, z) {
  const batch = new Batch(true),
    m = world.m
  const b = world.addBox(x, z, 6.39, 0.82, 3.31, 'barricade')
  Object.assign(b, { tier: 2, breakable: true, hp: 1, obj: { visible: true }, parts: [] })
  // Course by course so each brick cluster can fly with its own transform.
  for (let i = -4; i <= 4; i++) {
    const rows = [4, 5, 6, 6, 6, 6, 5, 5, 4][i + 4]
    for (let j = 0; j < rows; j++) {
      const px = x + i * 0.685 + ((j % 2) - 0.5) * 0.211,
        y = j * 0.548
      const obj = (batch.owner = new Slots())
      b.parts.push({ x: px, z, base: y, h: y + 0.548, hx: 0.343, hz: 0.384, active: true, obj })
      batch.box(m.brick, px, y + 0.275, z, 0.684, 0.546, 0.712, 0, 0, 0, (i + j) % 2 ? 0xebcfb5 : 0xc7ac96)
      if (j === rows - 1 || j === 0)
        batch.box(m.stone, px, y + 0.449, z, 0.685, 0.2, 0.802, 0, 0, 0, 0x9a8975)
      if (Math.abs(i) === 3) batch.box(m.brick, px, y + 0.276, z, 0.51, 0.548, 1.02, 0, 0, 0, 0xa59c8a)
    }
  }
  b.render = batch.build()
  world.scene.add(b.render)
  return b
}

export function stageStreet(game) {
  const s = selectStreet(game),
    { world } = game
  const { x, z, dir, outer, inner, tramX, tramZ } = s
  const start = world.blocks.length
  if (!s.existing) {
    const car = (s.car = world.trams[0].car.clone())
    car.position.set(tramX, 0.03, tramZ)
    world.scene.add(car)
    world.addBox(tramX, tramZ, 2.77, 11.76, 3.78, 'tram')
  }
  s.wall = roadblock(world, x, z)
  const inserted = world.blocks.slice(start)
  for (const b of inserted) {
    world.grid.insert(b)
    world.onChange(b)
  }
  s.lanes = [
    { x, from: -10.2, to: 6.5 },
    { x: inner, from: -11.7, to: 21 },
    { x: outer, from: -14.2, to: 18.2 },
  ]
  // Compile the swept lanes once. Both a skip and real-time passage remove
  // exactly the same pieces of light furniture, in the same order.
  s.props = []
  let obstruction = 0
  for (const b of world.grid.query(
    Math.min(inner, outer) - 2,
    z - 25,
    Math.max(inner, outer) + 2,
    z + 25,
    [],
  )) {
    if (b.tier !== 1) continue
    // Choose the clearer shoulder for the low tracking shot. Objects
    // between the lens and the headlamps carry the most weight.
    const run = dir * (b.z - z),
      dx = b.x - x
    if (run > 5 && run < 25 && Math.abs(dx) < b.hx + 3.1)
      obstruction += Math.sign(dx) * b.h * (run < 18 ? 2 : 1)
    for (const lane of s.lanes) {
      const along = run,
        nose = lane === s.lanes[0] ? 3.47 : 3.17
      if (
        Math.abs(b.x - lane.x) < b.hx + 1.72 &&
        along >= lane.from - 3 - b.hz &&
        along <= lane.to + nose + b.hz
      )
        s.props.push({ b, lane, at: along - b.hz - nose })
    }
    if (s.car && Math.abs(b.x - tramX) < 1.45 + b.hx && Math.abs(b.z - tramZ) < 6 + b.hz)
      s.props.push({ b, lane: s.lanes[0], at: -20 })
  }
  if (obstruction !== 0) s.side = -Math.sign(obstruction)
  s.dispose = () => {
    world.blocks.splice(start, inserted.length)
    for (const b of inserted) {
      world.grid.remove(b)
      world.onChange(b)
    }
    s.car?.removeFromParent()
    s.wall.render.removeFromParent()
    for (const instance of s.wall.render.children) instance.dispose()
  }
  return s
}
