import { v3 } from './math.js'
const look = v3()
export function titleCamera(camera, pos, time) {
  const a = camera.aspect,
    portrait = a <= 1
  const orbit = Math.sin(time * 0.113),
    theta = 0.982 + 0.054 * orbit
  const distance = (15.94 + 0.42 * Math.cos(time * 0.149)) * (portrait ? 1.017 : 1)
  camera.position.set(
    pos.x - distance * Math.sin(theta),
    3.134 + 0.15 * Math.sin(time * 0.12 + 0.6),
    pos.z - distance * Math.cos(theta),
  )
  const width = portrait ? 3.97 : Math.max(4.62, 2.32 * a)
  camera.fov = (2 * Math.atan(width / (a * 11.08)) * 180) / Math.PI
  camera.lookAt(look.copy(pos).setY(1.69))
  camera.setViewOffset(
    a * 1000,
    1000,
    (portrait ? -0.064 : -0.181) * a * 1000,
    portrait ? -18 : -74,
    a * 1000,
    1000,
  )
  camera.updateMatrixWorld()
}
