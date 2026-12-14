import { Batch } from '../assets/geometry.js'

// Keep the original hull and turret at all distances. Individual links are
// sub-pixel at the far end of the street, except through the magnified sight.
const wheelSets = new Map()
function farWheels(unit, m) {
  if (!wheelSets.has(unit.type)) {
    const b = new Batch(),
      s = unit.model.spec
    for (const side of [-1, 1]) {
      const x = side * s.x
      b.box(m.tracks, x, 0.57, 0, s.width, 0.977, 4.83)
      for (let j = 0; j < s.count; j++) {
        const z = s.soviet
          ? s.roadZ * ((2 * j) / (s.count - 1) - 1)
          : -1.272 + Math.floor(j / 2) * 1.272 + ((j % 2) - 0.5) * 0.702
        b.cyl(
          s.soviet ? m.guards : m.olive,
          x,
          s.soviet ? s.r + 0.114 : 0.419,
          z,
          s.r,
          s.width + 0.128,
          'x',
          9,
        )
      }
      for (const e of [s.front, s.rear]) b.cyl(m.tracks, x, e.y, e.z, e.r, s.width, 'x', 10)
    }
    wheelSets.set(unit.type, b.build())
  }
  const far = wheelSets.get(unit.type).clone(true)
  far.traverse((o) => {
    if (o.isMesh) o.userData.paint = o.material
  })
  unit.model.root.add(far)
  return far
}
export function vehicleDetail(game) {
  for (const u of game.units) {
    if (u.player) continue
    const d = u.pos.distanceToSquared(game.focus ?? game.player.pos)
    const near =
      d < 42 * 42 || game.view.zoom > 0.25 || (game.state !== 'play' && game.state !== 'cinematic')
    if (u.near === near) continue
    u.near = near
    const model = u.model
    const far = (u.far ??= farWheels(u, game.m))
    far.visible = !near
    if (u.dead && !near) for (const o of far.children) o.material = model.body.children[0].material
    for (const meshes of Object.values(model.gear)) for (const o of meshes) o.visible = near
  }
}
