import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const shapes = new Map()
function geo(key, create) {
  if (!shapes.has(key)) shapes.set(key, create())
  return shapes.get(key)
}
const unit = new T.BoxGeometry()
const plane = new T.PlaneGeometry()
const dummy = new T.Object3D()
const color = new T.Color(),
  dimensions = new T.Vector3()
// Preserve texel density across long, thin plates. Keep the original
// 0..1 vertical range on the skirts so the mud stays near the lower edge.
function plateUVs(part, transform, coating) {
  dimensions.setFromMatrixScale(transform)
  const { x, y, z } = dimensions,
    { uv, normal } = part.attributes
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(normal.getX(i)),
      ny = Math.abs(normal.getY(i))
    const w = nx > 0.73 ? z : x,
      h = ny > 0.73 ? z : y
    if (coating && (w > .6 || h > .6)) {
      const across=nx>.73
      const offset=across?transform.elements[14]:transform.elements[12]
      const u=(uv.getX(i)-.5)*w+(normal.getX(i)>0||normal.getZ(i)<-.73?-offset:offset)
      uv.setX(i, u*.286+.5)
      if(ny>.73)uv.setY(i, (uv.getY(i)-.5)*h*.293+.503)
      continue
    }
    const repeat = Math.round(clampTile(w / h))
    if (repeat > 1) uv.setX(i, uv.getX(i) * repeat)
  }
}
const clampTile = (ratio) => Math.min(5, Math.max(1, ratio * 0.66))
// Bake transforms once per independently moving part. Static scenery also
// uses instancing so repeating a beam or a window doesn't cost a draw call.
export class Batch {
  constructor(instanced = false) {
    this.instanced = instanced
    this.bins = new Map()
  }
  add(g, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, tint = 0xffffff) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    const id = m.id * 1000000 + (this.instanced ? g.id : 0)
    if (!this.bins.has(id)) this.bins.set(id, { g, m, items: [] })
    this.bins.get(id).items.push({ g, mat: dummy.matrix.clone(), tint, owner: this.owner ?? this.scope?.owner })
    return this
  }
  box(m, ...params) {
    return this.add(unit, m, ...params)
  }
  plate(m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, tint = 0xffffff) {
    return this.add(
      geo('bevel', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.038)),
      m,
      x,
      y,
      z,
      w,
      h,
      d,
      rx,
      ry,
      rz,
      tint,
    )
  }
  plane(m, x, y, z, w, h, rx = 0, ry = 0, rz = 0, tint = 0xffffff) {
    return this.add(plane, m, x, y, z, w, h, 1, rx, ry, rz, tint)
  }
  cyl(m, x, y, z, r, h, axis = 'y', n = 16, tint = 0xffffff, top = 1) {
    const g = geo('c' + n + ':' + top, () => new T.CylinderGeometry(top, 1, 1, n))
    return this.add(
      g,
      m,
      x,
      y,
      z,
      r,
      h,
      r,
      axis === 'z' ? Math.PI / 2 : 0,
      0,
      axis === 'x' ? Math.PI / 2 : 0,
      tint,
    )
  }
  ball(m, x, y, z, w, h, d, tint = 0xffffff, seg = 10) {
    return this.add(
      geo('s' + seg, () => new T.SphereGeometry(1, seg, Math.max(5, seg >> 1))),
      m,
      x,
      y,
      z,
      w,
      h,
      d,
      0,
      0,
      0,
      tint,
    )
  }
  ring(m, x, y, z, r, t, axis = 'y', tint = 0xffffff) {
    const g = geo('r' + Math.round((t / r) * 100), () => new T.TorusGeometry(1, t / r, 6, 28))
    return this.add(
      g,
      m,
      x,
      y,
      z,
      r,
      r,
      r,
      axis === 'y' ? Math.PI / 2 : 0,
      axis === 'x' ? Math.PI / 2 : 0,
      0,
      tint,
    )
  }
  beam(m, a, b, w, h = w, tint = 0xffffff) {
    const v = new T.Vector3().subVectors(b, a),
      mid = a.clone().lerp(b, 0.5)
    return this.add(
      unit,
      m,
      mid.x,
      mid.y,
      mid.z,
      w,
      h,
      v.length(),
      -Math.asin(v.y / v.length()),
      Math.atan2(v.x, v.z),
      0,
      tint,
    )
  }
  build(parent = new T.Group(), cast = true, receive = true) {
    for (const { g, m, items } of this.bins.values()) {
      let mesh
      if (this.instanced) {
        mesh = new T.InstancedMesh(g, m, items.length)
        for (let i = 0; i < items.length; i++) {
          mesh.setMatrixAt(i, items[i].mat)
          mesh.setColorAt(i, color.set(items[i].tint))
          items[i].owner?.bind(mesh, i)
        }
        mesh.computeBoundingSphere()
      } else {
        const colored = items.some((i) => i.tint !== 0xffffff)
        const pieces = items.map(({ g, mat, tint }) => {
          const part = g.index ? g.toNonIndexed() : g.clone()
          if (m.map && (g === unit || g === shapes.get('bevel'))) plateUVs(part, mat, m.userData.coating)
          part.applyMatrix4(mat)
          if (colored) {
            const c = new T.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3)
            color.set(tint)
            for (let i = 0; i < c.count; i++) c.setXYZ(i, color.r, color.g, color.b)
            part.setAttribute('color', c)
          }
          return part
        })
        let mat = m
        if (colored) {
          if (!m.userData.vc) {
            const clone = m.clone()
            clone.vertexColors = true
            Object.defineProperty(m.userData, 'vc', { value: clone })
          }
          mat = m.userData.vc
        }
        mesh = new T.Mesh(mergeGeometries(pieces), mat)
        for (const piece of pieces) piece.dispose()
      }
      mesh.castShadow = cast && !m.transparent && !m.isMeshBasicMaterial
      mesh.receiveShadow = receive && !m.isMeshBasicMaterial
      mesh.matrixAutoUpdate = false
      parent.add(mesh)
    }
    this.bins.clear()
    return parent
  }
}
export function group(parent, x = 0, y = 0, z = 0) {
  const obj = new T.Group()
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
