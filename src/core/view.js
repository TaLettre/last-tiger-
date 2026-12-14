import { clamp, damp, direction, v3 } from './math.js'
import { hitRecord, trace } from '../world/collision.js'

const look = v3(),
  offset = v3(),
  camRay = v3(),
  anchor = v3(),
  focus = v3(),
  ideal = hitRecord(),
  actual = hitRecord()
export class View {
  constructor() {
    this.zoom = 0
    this.lastDistance = 40
    this.focusHeight = 1.48
  }
  aim(game, dt) {
    const p = game.player,
      cam = game.display.camera,
      input = game.input
    const previous = this.zoom
    this.zoom = damp(previous, input.scope ? 1 : 0, 18, dt)
    if (Math.abs(this.zoom - Number(input.scope)) < 0.0008) this.zoom = Number(input.scope)
    const z = this.zoom
    if (cam.view?.enabled) cam.clearViewOffset()
    cam.aspect = innerWidth / innerHeight
    cam.fov = (cam.aspect < 1 ? 77 : 56) * (1 - z) + 18 * z
    cam.updateProjectionMatrix()
    direction(input.yaw, input.pitch, look)
    anchor.copy(p.pos).setY(p.pos.y + 2.436)
    const backwards = 10.76
    const height = 2.912 - clamp(input.pitch + 0.074, -0.36, 0.28) * 4.77
    offset.set(-Math.sin(input.yaw) * backwards, height, Math.cos(input.yaw) * backwards)
    camRay.copy(offset).normalize()
    trace(game.world, game.units, anchor, camRay, offset.length(), p, ideal, true)
    const dist = ideal.zone ? Math.max(0.1, ideal.distance - 0.508) : ideal.distance
    cam.position
      .copy(anchor)
      .addScaledVector(camRay, dist * (1 - z))
      .addScaledVector(look, z * 1.218)
    // Preserve the previous focal plane during a change of viewpoint.
    // Mouse movement remains additive while the sight is moving.
    if (z !== previous) {
      const before = Math.atan2(
        this.focusHeight - cam.position.y + (previous - z) * (camRay.y * dist - look.y * 1.218),
        this.lastDistance + ((1 - previous) * backwards * dist) / offset.length() - previous * 1.218,
      )
      const after = Math.atan2(
        this.focusHeight - cam.position.y,
        this.lastDistance + ((1 - z) * backwards * dist) / offset.length() - z * 1.218,
      )
      input.pitch = clamp(input.pitch + after - before, -0.497, 0.347)
      direction(input.yaw, input.pitch, look)
    }
    p.model.root.visible = z < 0.41 && dist * (1 - z) > 3.68
    cam.rotation.set(input.pitch, -input.yaw, 0, 'YXZ')
    trace(game.world, game.units, cam.position, look, 198, p, ideal)
    this.structure = game.world.veils.between(cam.position, ideal.point) ? null : ideal.target?.house
    focus.copy(ideal.point)
    if (ideal.distance < 1) focus.copy(anchor).addScaledVector(look, 4)
    game.range = Math.min(198, p.pos.distanceTo(focus))
    this.lastDistance = Math.max(4, Math.hypot(focus.x - p.pos.x, focus.z - p.pos.z))
    this.focusHeight = focus.y
    p.slew(focus, dt)
    p.pose(dt)
    const gunStart = p.pivot
    trace(game.world, game.units, gunStart, p.aim, 198, p, actual)
    const len = Math.max(2.1, Math.min(actual.distance, game.range - 1.46))
    game.gunPoint.copy(gunStart).addScaledVector(p.aim, len)
  }
  result(game) {
    const cam = game.display.camera,
      u = game.player
    u.model.root.visible = true
    this.zoom = 0
    anchor.copy(u.pos).setY(1.6)
    // Leave the optics and choose an unobstructed three-quarter view.
    let best = -Infinity
    for (let i = 0; i < 12; i++) {
      direction(u.yaw - 1.12 + (i * Math.PI) / 6, 0.343, camRay)
      trace(game.world, game.units, anchor, camRay, 12.7, u, ideal, true)
      const d = ideal.distance
      if (d > best) {
        best = d
        offset.copy(camRay)
      }
      if (d > 12) break
    }
    cam.position.copy(anchor).addScaledVector(offset, Math.max(3.3, best - 0.45))
    cam.fov = 51
    cam.lookAt(anchor)
    cam.setViewOffset(cam.aspect * 1000, 1000, -cam.aspect * 143, -17, cam.aspect * 1000, 1000)
    cam.updateMatrixWorld()
  }
  shake(game) {
    const t = game.time,
      c = game.display.camera,
      n = game.trauma ** 2
    c.rotation.x += n * 0.046 * Math.sin(t * 93.1)
    c.rotation.y += n * 0.035 * Math.sin(t * 75.7 + 1)
    c.rotation.z = n * 0.027 * Math.cos(t * 62.3)
    c.position.y += n * 0.13 * Math.cos(t * 71.9)
    c.updateMatrixWorld()
  }
}
