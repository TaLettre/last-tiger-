import * as T from 'three'
import { canvas, texture, noise } from '../assets/textures.js'
import { clamp, rand, random, TAU } from '../core/math.js'

function crater() {
  const c = canvas(256),
    r = random(628),
    n = noise(16, 134)
  const p = c.createImageData(256, 256)
  for (let y = 0, i = 0; y < 256; y++)
    for (let x = 0; x < 256; x++, i += 4) {
      const d = Math.hypot(x - 128, y - 128) / 128 + 0.23 * (n(x / 256, y / 256) - 0.5) + r(-0.08, 0.08)
      p.data[i] = 20
      p.data[i + 1] = 15
      p.data[i + 2] = 12
      p.data[i + 3] = clamp((0.92 - d) * 2.2) * r(102, 206) + Math.exp(-((d - 0.59) ** 2) * 322) * 88
    }
  c.putImageData(p, 0, 0)
  return new T.MeshBasicMaterial({
    map: texture(c),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
}
const obj = new T.Object3D(),
  tint = new T.Color()

// A finite map has a known upper bound: one permanent scar and at most
// nine loose pieces per fully released cover. No allocation during impacts.
export class Remains {
  constructor(scene, m, city, capacity) {
    this.city = city
    const box = new T.BoxGeometry()
    const broken = m.stone.clone()
    broken.color.setScalar(2.97)
    this.shards = new T.InstancedMesh(box, broken, capacity)
    this.heap = new T.InstancedMesh(box, broken, city.covers.length * 9)
    this.edges = new T.InstancedMesh(box, broken, 49152)
    this.burns = new T.InstancedMesh(new T.PlaneGeometry(), crater(), city.covers.length)
    for (const mesh of [this.shards, this.heap, this.edges, this.burns]) {
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.receiveShadow = mesh !== this.burns
      scene.add(mesh)
    }
    this.shards.setColorAt(0, tint)
    this.heap.setColorAt(0, tint)
    this.edges.setColorAt(0, tint)
    this.edges.castShadow = true
  }
  reset() {
    this.shards.count = this.edges.count = this.heap.count = this.burns.count = 0
  }
  fracture(b) {
    if (b.turn === undefined || b.house?.ruined) return
    const mesh = this.edges,
      start = mesh.count
    const angle = (b.turn * Math.PI) / 2,
      c = Math.cos(angle),
      s = Math.sin(angle)
    const half = b.turn % 2 ? b.hz : b.hx
    const n = Math.ceil(half * 5.7)
    // Only the nonblocking fringe of the slab survives. Keep even the
    // longest hanging splinter above the vehicle clearance.
    if (start + 3 * n > mesh.instanceMatrix.count) return
    for (let i = 0; i < n; i++) {
      const x = (((i + 0.5) / n) * 2 - 1) * half
      const end = Math.abs(x / half) ** 3
      for (let row = 0; row < 3; row++) {
        const bottom = row === 0,
          iron = row === 2
        if (iron && i % 4 !== 1) continue
        const depth = rand(-0.21, 0.1)
        const h = iron ? rand(0.42, 0.879) : rand(0.139, 0.377) + end * rand(0.12, 0.521)
        const y = bottom ? b.base + h * 0.32 : b.h - h * 0.47 - 0.025
        obj.position.set(b.x + x * c + depth * s, y, b.z - x * s + depth * c)
        obj.rotation.set(rand(-0.34, 0.34), angle, rand(-0.49, 0.49), 'YXZ')
        if (iron) obj.scale.set(0.058, h, 0.062)
        else obj.scale.set(rand(0.36, 0.52), h, rand(0.27, 0.61))
        obj.updateMatrix()
        mesh.setMatrixAt(mesh.count, obj.matrix)
        mesh.setColorAt(
          mesh.count++,
          tint.set(iron ? 0x2e2422 : i % 3 === 0 ? 0x78513f : i % 3 === 1 ? 0x52332b : 0x584f47),
        )
      }
    }
    mesh.instanceMatrix.addUpdateRange(start * 16, (mesh.count - start) * 16)
    mesh.instanceColor.addUpdateRange(start * 3, (mesh.count - start) * 3)
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    if (b.house) (b.house.scars ??= []).push([start, mesh.count])
  }
  ruin(house) {
    const mesh = this.edges,
      start = mesh.count
    if (house.scars) {
      obj.scale.setScalar(0)
      obj.updateMatrix()
      for (const [a, end] of house.scars) {
        for (let i = a; i < end; i++) mesh.setMatrixAt(i, obj.matrix)
        mesh.instanceMatrix.addUpdateRange(a * 16, (end - a) * 16)
      }
      house.scars.length = 0
    }
    if (start + 276 > mesh.instanceMatrix.count) return
    const { frame: f, width, depth } = house
    for (const sign of [-1, 1]) {
      const centre = (sign * (width + 6.8)) / 4
      const wing = (width - 6.8) / 2
      for (let i = 0; i < 138; i++) {
        const slab = i < 6,
          joist = i >= 6 && i < 13
        const u = rand(-0.45, 0.45) * wing,
          v = (i % 2 ? 1 : -1) * rand(0.14, 0.6) * depth
        const x = centre + u
        const ridge = clamp(1 - (Math.abs(v) / depth - 0.14) * 2.2)
        const y = slab || joist ? rand(0.36, 1.18) : 0.073 + ridge * rand(0.08, 1.24)
        obj.position.set(f.X(x, v), y, f.Z(x, v))
        obj.rotation.set(rand(-0.69, 0.69), f.angle + rand(-0.59, 0.59), rand(-0.45, 0.55), 'YXZ')
        if (slab) obj.scale.set(Math.min(wing * 0.56, 3.5), 0.29, rand(1.6, 3.821))
        else if (joist) obj.scale.set(0.18, 0.21, rand(1.8, 4.37))
        else obj.scale.set(rand(0.24, 0.87), rand(0.16, 0.54), rand(0.31, 0.662))
        obj.updateMatrix()
        mesh.setMatrixAt(mesh.count, obj.matrix)
        mesh.setColorAt(
          mesh.count++,
          tint.set(slab ? 0x736960 : joist ? 0x302722 : i % 3 ? 0x734435 : 0x958676),
        )
      }
    }
    mesh.instanceMatrix.addUpdateRange(start * 16, (mesh.count - start) * 16)
    mesh.instanceColor.addUpdateRange(start * 3, (mesh.count - start) * 3)
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
  leave(b, metal, wood) {
    this.fracture(b)
    const { heap, burns } = this
    if (burns.count >= this.city.covers.length) return
    const size = b.tier === 2 ? 5.6 : 2.9
    obj.rotation.set(-Math.PI / 2, 0, rand(0, TAU))
    obj.scale.set(size, size, 1)
    obj.position.set(b.x, this.city.heightAt(b.x, b.z) + 0.035, b.z)
    obj.updateMatrix()
    burns.setMatrixAt(burns.count, obj.matrix)
    burns.instanceMatrix.addUpdateRange(burns.count++ * 16, 16)
    burns.instanceMatrix.needsUpdate = true
    const start = heap.count
    for (let i = 0; i < (b.tier === 2 ? 9 : 5); i++) {
      const x = b.x + rand(-1, 1) * (b.hx + 0.6),
        z = b.z + rand(-1, 1) * (b.hz + 0.6)
      obj.position.set(x, this.city.heightAt(x, z) + 0.044, z)
      obj.rotation.set(rand(-0.2, 0.2), rand(0, TAU), rand(-0.13, 0.13))
      obj.scale.set(wood || metal ? rand(0.49, 1.27) : rand(0.23, 0.53), rand(0.08, 0.21), rand(0.11, 0.29))
      obj.updateMatrix()
      heap.setMatrixAt(heap.count, obj.matrix)
      heap.setColorAt(
        heap.count++,
        tint.set(metal ? 0x403a34 : wood ? 0x775337 : i % 2 ? 0x8d4930 : 0x857566),
      )
    }
    heap.instanceMatrix.addUpdateRange(start * 16, (heap.count - start) * 16)
    heap.instanceColor.addUpdateRange(start * 3, (heap.count - start) * 3)
    heap.instanceMatrix.needsUpdate = heap.instanceColor.needsUpdate = true
  }
}

// Draw the same drifting volume that the perception queries sample.
// Unlike ordinary smoke particles these cards cannot be evicted by sparks.
export function veilCards(fog, veils) {
  for (const v of veils.pool) {
    if (v.life <= 0) continue
    const age = v.start - v.life,
      fade = clamp((v.life / v.start) * 3.3)
    const l = v.smoke ? 0.22 : 0.36
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + age * 0.092,
        d = v.r * (i % 4) * 0.25
      const s = v.r * (1.75 + 0.24 * Math.sin(a * 5))
      fog.put(
        v.x + Math.cos(a) * d,
        v.y + Math.sin(a * 2) * d * 0.42,
        v.z + Math.sin(a) * d,
        0,
        s,
        s,
        a,
        l,
        l * (v.smoke ? 0.94 : 0.8),
        l * (v.smoke ? 0.89 : 0.63),
        fade * 0.92,
      )
    }
  }
}
