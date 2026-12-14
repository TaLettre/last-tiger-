import { Vector3 } from 'three'

export const TAU = Math.PI * 2
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const turn = (a, b, step) => a + clamp(wrap(b - a), -step, step)
export const direction = (yaw, pitch = 0, v = new Vector3()) => {
  const c = Math.cos(pitch)
  return v.set(Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c)
}
export function random(seed = 42) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return a + ((b - a) * seed) / 4294967296
  }
}
export const rand = (a = 0, b = 1) => a + (b - a) * Math.random()
export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
