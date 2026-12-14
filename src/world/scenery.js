import * as T from 'three'
import { Batch } from '../assets/geometry.js'
import { v3 } from '../core/math.js'

const hidden = new T.Matrix4().makeScale(0, 0, 0)

// Slots stay in their original batches. A reset restores exact transforms,
// including tilted objects, without recreating a mesh or growing the scene.
export class Slots {
  constructor() {
    this.visible = true
    this.refs = []
  }
  bind(mesh, i) {
    this.refs.push({ mesh, i })
  }
  show(on) {
    if (on === this.visible) return
    this.visible = on
    for (const ref of this.refs) {
      const { mesh, i } = ref
      if (!ref.mat) {
        ref.mat = new T.Matrix4()
        mesh.getMatrixAt(i, ref.mat)
      }
      mesh.setMatrixAt(i, on ? ref.mat : hidden)
      mesh.instanceMatrix.addUpdateRange(i * 16, 16)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}

export class Scenery {
  constructor(scene) {
    this.scene = scene
    this.cells = new Map()
    this.frustum = new T.Frustum()
    this.viewProjection = new T.Matrix4()
  }
  batch(x, z, layer = 'shell') {
    const dim =
      layer === 'props' || layer === 'street' ? 108 : layer === 'shell' || layer === 'ground' ? 81 : 54
    const u = Math.floor(x / dim),
      v = Math.floor(z / dim),
      key = layer + ':' + u + ':' + v
    let cell = this.cells.get(key)
    if (!cell) {
      cell = {
        batch: new Batch(true),
        group: new T.Group(),
        x: (u + 0.5) * dim,
        z: (v + 0.5) * dim,
        reach:
          dim * 0.71 +
          (layer === 'detail'
            ? 68
            : layer === 'ground'
              ? 95
              : layer === 'street'
                ? 106
                : layer === 'props'
                  ? 142
                  : 158),
        layer,
      }
      this.cells.set(key, cell)
      cell.batch.scope = this
    }
    return cell.batch
  }
  build() {
    for (const cell of this.cells.values()) {
      const { group, batch, layer } = cell
      group.name = layer
      batch.build(group, layer !== 'ground' && layer !== 'detail')
      for (const mesh of group.children) {
        mesh.computeBoundingBox()
        mesh.userData.caster = mesh.castShadow
        mesh.userData.limit =
          layer === 'detail'
            ? 66
            : layer === 'ground'
              ? 94
              : layer === 'street'
                ? 99
                : layer === 'props'
                  ? 141
                  : 153
      }
      group.matrixAutoUpdate = false
      this.scene.add(group)
    }
  }
  update(p, camera) {
    if (camera) {
      camera.updateMatrixWorld()
      this.frustum.setFromProjectionMatrix(
        this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
    }
    for (const cell of this.cells.values()) {
      cell.group.visible = (p.x - cell.x) ** 2 + (p.z - cell.z) ** 2 < cell.reach ** 2
      if (!cell.group.visible) continue
      for (const mesh of cell.group.children) {
        const { caster, limit } = mesh.userData,
          box = mesh.boundingBox
        const dist =
          Math.max(0, box.min.x - p.x, p.x - box.max.x) ** 2 +
          Math.max(0, box.min.z - p.z, p.z - box.max.z) ** 2
        mesh.castShadow = caster && dist < 82 * 82
        // A city block's sphere is very loose. Reject offscreen boxes if
        // they are outside the shadow volume too.
        mesh.visible =
          dist < limit * limit && (mesh.castShadow || !camera || this.frustum.intersectsBox(box))
      }
    }
  }
}

// Quarter turns keep the visible geometry and all AABBs on the same axes.
export class Frame {
  constructor(city, x, z, turn = 0) {
    this.city = city
    this.x = x
    this.z = z
    this.turn = turn
    this.angle = (turn * Math.PI) / 2
    this.c = Math.round(Math.cos(this.angle))
    this.s = Math.round(Math.sin(this.angle))
    this.main = city.scenery.batch(x, z)
    this.detail = city.scenery.batch(x, z, 'detail')
  }
  X(x, z) {
    return this.x + this.c * x + this.s * z
  }
  Z(x, z) {
    return this.z + this.c * z - this.s * x
  }
  at(x, z, turn = 0) {
    return new Frame(this.city, this.X(x, z), this.Z(x, z), this.turn + turn)
  }
  vec(x, y, z) {
    return v3(this.X(x, z), y, this.Z(x, z))
  }
  volume(x, z, w, d, base, h) {
    return {
      x: this.X(x, z),
      z: this.Z(x, z),
      hx: (this.s ? d : w) / 2,
      hz: (this.s ? w : d) / 2,
      base,
      h,
      active: true,
    }
  }
  block(x, z, w, d, base, h, type = 'building') {
    return this.city.addBox(this.X(x, z), this.Z(x, z), this.s ? d : w, this.s ? w : d, h, type, base)
  }
  box(m, x, y, z, w, h, d, tint = 0xffffff, roll = 0, pitch = 0, batch = this.main) {
    batch.box(m, this.X(x, z), y, this.Z(x, z), w, h, d, pitch, this.angle, roll, tint)
  }
  trim(m, x, y, z, w, h, d, tint, roll = 0, pitch = 0) {
    this.box(m, x, y, z, w, h, d, tint, roll, pitch, this.detail)
  }
  plane(m, x, y, z, w, h, tint = 0xffffff, roll = 0, batch = this.main) {
    batch.plane(m, this.X(x, z), y, this.Z(x, z), w, h, 0, this.angle, roll, tint)
  }
  shape(g, m, x, y, z, w, h, d, tint = 0xffffff, batch = this.main) {
    batch.add(g, m, this.X(x, z), y, this.Z(x, z), w, h, d, 0, this.angle, 0, tint)
  }
  beam(m, a, b, w, h = w, tint = 0xffffff, batch = this.detail) {
    batch.beam(m, this.vec(...a), this.vec(...b), w, h, tint)
  }
}

export function relief(points, scale = 1) {
  const s = new T.Shape(points.map((p) => new T.Vector2(...p)))
  const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
  const { uv } = g.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale)
  return g
}
