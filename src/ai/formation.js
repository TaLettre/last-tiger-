import { bridges, streets, inRiver } from '../world/layout.js'
import { wrap } from '../core/math.js'

export function entry(game, nav, sx, sz, wing) {
  const { player, units, world } = game,
    p = player.pos
  const heading = Math.atan2(sx, 55 - sz)
  const candidates = [],
    boxes = []
  const add = (x, z) => {
    const dist = Math.hypot(x - p.x, z - p.z)
    if (dist < 37 || dist > 124 || Math.max(Math.abs(x), Math.abs(z)) > 269 || inRiver(x, z)) return
    if (units.some((u) => Math.hypot(x - u.pos.x, z - u.pos.z) < 11)) return
    const diff = Math.abs(wrap(Math.atan2(x - p.x, p.z - z) - heading))
    const score = Math.abs(dist - (wing ? 73 : 66)) + diff * 25
    candidates.push({ x, z, score })
  }
  for (const a of streets)
    for (const b of streets) {
      add(a, b)
      add(a + 24, b)
      add(a, b + 24)
    }
  for (const z of bridges) for (const x of [168, 210]) add(x, z)
  candidates.sort((a, b) => a.score - b.score)
  let fallback
  for (const c of candidates) {
    const { x, z } = c
    if (world.grid.query(x - 3.1, z - 3.1, x + 3.1, z + 3.1, boxes).some((b) => b.base < 3.28)) continue
    fallback ??= c
    const path = nav.route(c, p.x, p.z, units)
    if (path.length && path.length < 90) return c
  }
  return fallback || nav.point(p.x - Math.sign(p.x || 1) * 47, p.z)
}
