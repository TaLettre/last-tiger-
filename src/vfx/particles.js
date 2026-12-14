import * as T from 'three'
import { canvas, texture, noise } from '../assets/textures.js'
import { clamp, rand, TAU, v3 } from '../core/math.js'
import { Remains, veilCards } from './demolition.js'

function sheet() {
  const s = 256,
    c = canvas(s * 4, s),
    data = c.createImageData(4 * s, s),
    d = data.data
  const n = noise(4, 237),
    f = noise(16, 203),
    g = noise(64, 3),
    k = noise(128, 73)
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const u = x / s,
        v = y / s,
        dx = u * 2 - 1,
        dy = v * 2 - 1
      const r = Math.sqrt(dx * dx + dy * dy),
        a = n(u, v),
        b = f(u, v),
        h = g(u, v)
      const fractal = 0.49 * a + 0.31 * b + 0.14 * h + 0.06 * k(u, v)
      const billow = clamp((1 - r) * 2.32 + (fractal - 0.64) * 2.19)
      const i = (y * 4 * s + x) * 4
      // Smoke with light catching the undersides of the billows.
      d[i] = d[i + 1] = d[i + 2] = 105 + fractal * 119 + dy * 35
      d[i + 3] = 255 * billow * clamp(1 - r) * clamp(4 * (fractal - 0.16))
      const t = i + 4 * s,
        wisp = n(u * 1.8, v * 0.76) * 0.53 + f(u * 1.41, v * 0.53) * 0.34 + h * 0.13
      const width = Math.max(0, 0.87 - Math.abs(v - 0.68) * 1.09)
      const edge = clamp((width - Math.abs(dx + 0.49 * (a - 0.5))) * 1.9) * clamp((1 - v) * 5)
      const heat = clamp(edge * 1.17 + (wisp - 0.59) * 2.6 + (v - 0.5) * 0.72)
      d[t] = 255
      d[t + 1] = 42 + 184 * heat * heat
      d[t + 2] = 4 + heat ** 6 * 105
      d[t + 3] = 255 * edge * clamp(heat * 1.61)
      for (let j = 2; j <= 3; j++) {
        const p = i + j * s * 4
        d[p] = d[p + 1] = d[p + 2] = 255
        d[p + 3] =
          255 *
          (j === 2 ? (1 - clamp(r)) ** 2 : clamp(1 - Math.abs(r - 0.735) * 11) ** 2 * (0.39 + fractal))
      }
    }
  c.putImageData(data, 0, 0)
  const map = texture(c, false)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 1
  return map
}

class Billboards {
  constructor(scene, map, capacity, add) {
    const quad = new T.PlaneGeometry(1, 1)
    const geo = new T.InstancedBufferGeometry()
    geo.index = quad.index
    geo.setAttribute('position', quad.attributes.position)
    geo.setAttribute('uv', quad.attributes.uv)
    for (const key of ['origin', 'sizeAngle', 'tint']) {
      const attrib = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
      geo.setAttribute(key, attrib.setUsage(T.DynamicDrawUsage))
      this[key] = attrib
    }
    this.geo = geo
    this.capacity = capacity
    const mat = new T.ShaderMaterial({
      uniforms: { map: { value: map } },
      transparent: true,
      depthWrite: false,
      blending: add ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `
      attribute vec4 origin,sizeAngle,tint;
      varying vec2 tex; varying vec4 tone;
      void main(){
        vec4 p=modelViewMatrix*vec4(origin.xyz,1.);
        float a=sizeAngle.z;
        vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*sizeAngle.xy);
        if(sizeAngle.w>0.) p=modelViewMatrix*vec4(origin.xyz+vec3(q.x,.0,q.y),1.);
        else p.xy+=q;
        gl_Position=projectionMatrix*p;
        tone=tint;tone.a*=exp(-.00016*p.z*p.z);
        tex=vec2((uv.x+origin.w)*.25,uv.y);
      }`,
      fragmentShader: `
      varying vec2 tex; varying vec4 tone;
      uniform sampler2D map;
      void main(){vec4 v=texture2D(map,tex);gl_FragColor=vec4(tone.rgb*v.rgb*v.rgb,tone.a*v.a);}
      `,
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = add ? 4 : 2
    scene.add(mesh)
    this.num = 0
  }
  put(x, y, z, id, w, h, angle, r, g, b, alpha, flat = 0) {
    if (this.num >= this.capacity || alpha <= 0.001) return
    const i = this.num++
    this.origin.setXYZW(i, x, y, z, id)
    this.sizeAngle.setXYZW(i, w, h, angle, flat)
    this.tint.setXYZW(i, r, g, b, alpha)
  }
  flush() {
    this.geo.instanceCount = this.num
    for (const attribute of [this.origin, this.sizeAngle, this.tint]) {
      attribute.clearUpdateRanges()
      if (this.num) attribute.addUpdateRange(0, this.num * 4)
      attribute.needsUpdate = true
    }
    this.num = 0
  }
}
const types = { smoke: 0, fire: 1, spark: 2, wave: 3, dust: 4, ash: 5, puff: 6, flare: 7, steam: 8 }
const dummy = new T.Object3D(),
  seam = v3(),
  color = new T.Color()
const order = (a, b) => b.distance - a.distance
const nearest = (a, b) => a.dist - b.dist
export class Effects {
  constructor(display, m, city) {
    this.scene = display.scene
    this.lights = display.lights
    this.city = city
    this.camera = display.camera
    const map = sheet()
    // Draw far to near. Leave room for the 2304 pooled particles plus
    // drifting ash and overlays so the closest exhaust and steam survive.
    this.haze = new Billboards(this.scene, map, 3456, false)
    this.bright = new Billboards(this.scene, map, 1800, true)
    this.particles = Array.from({ length: 2304 }, () => ({ life: 0 }))
    this.chunks = Array.from({ length: 346 }, () => ({ life: 0 }))
    this.remains = new Remains(this.scene, m, city, this.chunks.length)
    this.sorted = []
    this.chipMesh = new T.InstancedMesh(new T.DodecahedronGeometry(0.78, 0), m.stone, 346)
    this.chipMesh.frustumCulled = false
    this.chipMesh.count = 0
    this.scene.add(this.chipMesh)
    this.chipMesh.setColorAt(0, color)
    this.holes = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m.shade, 72)
    this.holes.frustumCulled = false
    this.holes.count = 0
    this.scene.add(this.holes)
    this.sources = city.fires.map((f) => ({ ...f, t: 0 }))
    this.flashTime = 0
    this.flash = 0
    this.index = this.ci = this.hi = 0
    this.floaters = Array.from({ length: 612 }, (_, i) => ({
      x: rand(-20, 20),
      z: rand(-20, 20),
      y: rand(0, 17),
      s: rand(0.014, 0.068),
      hot: i % 4 === 0,
    }))
    this.clock = 0
  }
  reset() {
    this.plumeTime = 0
    this.remains.reset()
    this.chipMesh.count = 0
    this.holes.count = this.hi = 0
    for (const p of this.particles) p.life = 0
    for (const p of this.chunks) p.life = 0
    this.sources = this.city.fires.map((f) => ({ ...f, t: 0 }))
    this.flashTime = 0
  }
  emit(kind, x, y, z, vx, vy, vz, size, life, shade = 1) {
    const p = this.particles[this.index++ % this.particles.length]
    p.kind = types[kind]
    p.x = x
    p.y = y
    p.z = z
    p.vx = vx
    p.vy = vy
    p.vz = vz
    p.size = size
    p.life = p.start = life
    p.spin = rand(-1.5, 1.5)
    p.ang = rand(0, TAU)
    p.shade = shade
    return p
  }
  chips(pos, n, power, metal = false, wood = false) {
    for (let j = 0; j < n; j++) {
      const c = this.chunks[this.ci++ % this.chunks.length]
      c.x = pos.x
      c.y = pos.y
      c.z = pos.z
      c.life = rand(1.3, 3.2)
      c.vx = rand(-power, power)
      c.vy = rand(2, 1.68 * power)
      c.vz = rand(-power, power)
      c.ang = rand(0, 6)
      c.spin = rand(-9, 9)
      c.s = rand(0.061, 0.329)
      c.shape = wood || metal ? 2 : j % 3 ? 1 : 0
      c.color = wood ? 0x935930 : metal ? 0x574c42 : c.shape ? 0xa65637 : 0xa69b82
    }
  }
  scorch(pos, s) {
    dummy.rotation.set(-Math.PI / 2, 0, rand(0, 6))
    dummy.scale.set(s, s, 1)
    dummy.position.set(pos.x, 0.063 + rand(0, 0.004), pos.z)
    dummy.updateMatrix()
    this.holes.setMatrixAt(this.hi++ % 72, dummy.matrix)
    this.holes.count = Math.min(this.hi, 72)
    this.holes.instanceMatrix.needsUpdate = true
  }
  sparks(pos, n = 18, speed = 8) {
    for (let j = 0; j < n; j++)
      this.emit(
        'spark',
        pos.x,
        pos.y,
        pos.z,
        rand(-speed, speed),
        rand(0.5, speed * 1.44),
        rand(-speed, speed),
        rand(0.04, 0.128),
        rand(0.28, 1.63),
      )
  }
  weld(tank, side, step) {
    // Keep the arc on the deck even on slopes and during suspension travel.
    seam.set(side * 1.45, 2.015, (side < 0 ? 2.66 : 1.42) - 0.096 * step)
    tank.model.body.localToWorld(seam)
    const { x, y, z } = seam
    this.bright.put(x, y, z, 2, 0.47, 0.36, 0, 5, 8, 10, 0.88)
    for (let i = 0; i < 7; i++) {
      const p = this.emit('spark', x, y, z, rand(-2.4, 2.4), rand(1, 4.1), rand(-2, 2),
        rand(0.026, 0.059), rand(0.13, 0.41))
      p.ang = Math.atan2(-p.vx, p.vy)
    }
    if (step % 2 === 0) this.emit('steam', x, y, z, 0.21, rand(0.92, 1.52), 0.19, 0.98, 1.07)
  }
  rubble(pos, metal = false) {
    this.chips(pos, 31, 5.4, metal)
    this.sparks(pos, metal ? 39 : 8, 5)
    for (let j = 0; j < 23; j++)
      this.emit(
        'dust',
        pos.x,
        Math.max(pos.y, 0.55),
        pos.z,
        rand(-3, 3),
        rand(1, 3),
        rand(-3, 3),
        rand(1.21, 3.54),
        rand(0.95, 3.52),
      )
  }
  collapse(p, b, full, distance) {
    const metal = ['lamp', 'hedgehog', 'wire', 'sign', 'balcony', 'pole'].includes(b.type)
    const wood = ['kiosk', 'hut', 'crate', 'fence', 'shop', 'tree'].includes(b.type)
    const big = full && b.tier === 2
    if (full) this.remains.leave(b, metal, wood)
    if (distance > 137) return
    this.chips(p, big ? 61 : full ? 23 : 27, big ? 8 : 5.7, metal, wood)
    if (wood && big) this.chips(p, 18, 6.9)
    this.sparks(p, metal ? 38 : 9, 5.6)
    const cam = this.camera.position
    for (let j = 0; j < (big ? 35 : 12); j++) {
      const front = distance < 19 && j < 6
      this.emit(
        'dust',
        p.x,
        p.y,
        p.z,
        rand(-5, 5) + (front ? (cam.x - p.x) * 2.2 : 0),
        rand(0.5, 3) + (front ? (cam.y - p.y) * 1.6 : 0),
        rand(-5, 5) + (front ? (cam.z - p.z) * 2.2 : 0),
        rand(1.3, big ? 4.1 : 2.53),
        rand(0.82, big ? 4.5 : 2.1),
      )
    }
  }
  flashAt(pos, power) {
    this.flashTime = 0.142
    this.flash = power
    const l = this.lights[4]
    l.position.copy(pos)
    l.position.y += 0.682
    l.color.setRGB(1, 0.422, 0.127)
  }
  muzzle(pos, dir, player) {
    const { x, y, z } = pos
    this.flashAt(pos, player ? 640 : 329)
    this.emit('flare', x, y, z, 0, 0, 0, 9, 0.19)
    this.emit('wave', x, y, z, 0, 0, 0, player ? 11 : 7, 0.393)
    this.sparks(pos, 31, 7)
    for (let j = 0; j < 26; j++) {
      const speed = rand(2, 12)
      this.emit(
        j < 10 ? 'fire' : 'puff',
        x,
        y,
        z,
        dir.x * speed + rand(-3, 3),
        rand(0.19, 2.48),
        dir.z * speed + rand(-3, 3),
        rand(1.21, 3.69),
        j < 10 ? rand(0.114, 0.373) : rand(1.93, 4.57),
      )
    }
  }
  explode(pos, s = 1, wreck = false) {
    const { x, y, z } = pos
    this.flashAt(pos, s * 612)
    this.emit('flare', x, y + 0.4, z, 0, 0, 0, s * 13, 0.23)
    this.emit('wave', x, 0.23, z, 0, 0, 0, s * 17, 0.575)
    this.sparks(pos, Math.floor(42 * s), 12 * s)
    this.chips(pos, Math.floor(13 * s), 8 * s, wreck)
    if (y < 3.5) this.scorch(pos, 6.9 * s)
    for (let j = 0; j < 39; j++) {
      const a = rand(0, TAU),
        d = rand(0.45, 5.58) * s
      const fire = j < 21
      this.emit(
        fire ? 'fire' : 'smoke',
        x,
        y + 0.37,
        z,
        d * Math.cos(a),
        rand(1, 5.5) * s,
        d * Math.sin(a),
        rand(2.1, 5.36) * s,
        fire ? rand(0.35, 1.18) : rand(2.58, 6.31),
        0.75,
      )
    }
    if (wreck) this.sources.push({ x, y: y + 0.55, z, size: 1.64, t: 0, wreck: true })
  }
  plume(pos, dt) {
    this.plumeTime -= dt
    if (this.plumeTime > 0) return
    this.plumeTime = 0.037
    for (let i = 0; i < 7; i++)
      this.emit(
        i === 0 ? 'smoke' : 'fire',
        pos.x + rand(-1, 1),
        1.94,
        pos.z + rand(-1, 1),
        rand(-1.41, 1.41),
        rand(8, 21),
        rand(-1.41, 1.41),
        rand(2.7, 5),
        i === 0 ? 3.1 : 0.92,
      )
    this.sparks(pos, 6, 12)
  }
  populate(p) {
    for (const f of this.sources) {
      if ((f.x - p.x) ** 2 + (f.z - p.z) ** 2 > 10700) continue
      const steps = Math.max(1, Math.floor(f.size * 7))
      for (let t = 0; t < steps; t++) {
        const k = t / steps
        this.emit(
          'smoke',
          f.x + k * 3.71,
          f.y + f.size * (0.56 + k * 7.5),
          f.z + rand(-0.7, 0.7),
          0.89,
          1.75,
          0,
          f.size * rand(2.6, 4.3),
          6,
        ).life = 6 - k * 5.5
      }
    }
    this.update(0.04, p)
  }
  fires(dt, focus) {
    const time = this.clock
    for (const f of this.sources) {
      const { x, y, z, size: s } = f
      f.dist = (x - focus.x) ** 2 + (z - focus.z) ** 2
      if (f.dist > 10500) continue
      f.t -= dt
      if (f.t < 0) {
        f.t = f.dist > 2000 ? 0.42 : 0.218
        this.emit(
          'smoke',
          x + rand(-0.4, 0.4),
          y + s * 0.92,
          z + rand(-0.4, 0.4),
          rand(0.34, 0.96),
          rand(1.43, 2.3),
          -0.21,
          s * rand(2.67, 4.46),
          rand(4.7, 8.6),
          f.wreck ? 0.58 : 1,
        )
        if (f.dist < 1100)
          for (let i = 0; i < 3; i++)
            this.emit(
              'ash',
              x + rand(-s, s),
              y + s,
              z + rand(-s, s),
              rand(-1.32, 1.32),
              rand(1.9, 4.9),
              rand(-1.3, 1.26),
              rand(0.025, 0.063),
              rand(0.81, 3.23),
            )
      }
      const q = 1 + 0.17 * Math.sin(11 * time + x) + 0.081 * Math.cos(17.24 * time + z)
      this.bright.put(x, y + s * 0.69, z, 2, 5.37 * s, 5.1 * s, 0, 1.88, 0.294, 0.024, 0.254 * q)
      this.bright.put(x, 0.089, z, 2, 7.31 * s, 7.31 * s, 0, 1.3, 0.267, 0.031, 0.315 * q, 1)
      this.bright.put(x, y + 0.214 * s, z, 2, s * 2.54, s * 1.17, 0, 4.421, 1.069, 0.093, 0.767 * q)
      for (let j = 0; j < 9; j++) {
        const t = (time * (0.98 + (j % 4) * 0.182) + j * 0.397 + x * 0.228 + 128) % 1
        const a = j * 41.8 + x,
          k = 1.09 - t * 0.54
        this.bright.put(
          x + s * (Math.cos(a) * 0.61 + t * 0.193),
          y + s * (0.249 + t * 1.41),
          z + s * Math.sin(a) * 0.489,
          1,
          k * s * 1.174,
          k * s * (1.82 + 0.73 * Math.sin(a)) * q,
          0.304 * Math.cos(t * 5 + a),
          4.18,
          1.59,
          0.483,
          (1 - t * t) * 0.907,
        )
      }
    }
    this.sources.sort(nearest)
    const reflections = this.city.m.road.userData.fires
    for (let i = 0; i < reflections.length; i++) {
      const f = this.sources[i]
      reflections[i].set(f.x, f.y + f.size * (1 + 0.163 * Math.sin(11 * time + f.x)), f.z, f.size)
    }
    for (let i = 0; i < 4; i++) {
      const f = this.sources[i],
        l = this.lights[i]
      l.position.set(f.x, f.y + f.size * 1.38, f.z)
      l.intensity = (19 + 4 * Math.sin(time * 12 + i) + 3 * Math.sin(time * 21 - i)) * f.size * f.size
    }
    this.flashTime -= dt
    this.lights[4].intensity = this.flash * clamp(this.flashTime / 0.142)
  }
  update(dt, focus) {
    this.clock += dt
    this.city.demolition.update(dt, this, focus)
    this.fires(dt, focus)
    const hot = this.bright,
      fog = this.haze,
      sorted = this.sorted
    sorted.length = 0
    veilCards(fog, this.city.veils)
    for (const a of this.floaters) {
      a.x += dt * (0.57 + Math.sin(a.z + this.clock) * 0.38)
      a.y += dt * (a.hot ? 0.684 : -0.43)
      if (a.y > 17) a.y = 0
      if (a.y < 0) a.y = 17
      if (a.x > 20) a.x -= 40
      const x = a.x + focus.x,
        z = a.z + focus.z
      if (a.hot) hot.put(x, a.y, z, 2, a.s * 1.08, a.s * 2.17, 2.29, 6, 1.871, 0.237, 0.93)
      else fog.put(x, a.y, z, 2, a.s, a.s * 1.38, a.z + this.clock, 0.69, 0.67, 0.61, 0.641)
    }
    for (const p of this.particles) {
      if (p.life <= 0) continue
      p.life -= dt
      const t = clamp(1 - p.life / p.start),
        fade = 1 - t
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.ang += p.spin * dt
      const { x, y, z, size: s, kind: k } = p
      if (k === types.spark || k === types.ash) {
        if (k === types.spark) {
          p.vy -= 12 * dt
          if (y < 0) {
            p.y = 0.02
            p.vy = Math.abs(p.vy) * 0.42
          }
        }
        hot.put(x, y, z, 2, s, s * 3.77, p.ang, 10, 3.6, 0.36, fade)
      } else if (k === types.wave)
        hot.put(x, y, z, 3, s * t, s * t, 0, 2.66, 1.837, 0.824, 0.69 * fade * fade, 1)
      else if (k === types.flare) hot.put(x, y, z, 2, s * (0.5 + t), s * (0.5 + t), 0, 15, 8, 3, fade)
      else if (k === types.fire) {
        hot.put(x, y, z, 1, s * (0.57 + t), s * (0.71 + t), p.ang, 6.68, 3.25, 1.6, fade)
        p.vx *= 1 - dt * 2
        p.vz *= 1 - dt * 2
      } else {
        if (k !== types.smoke) {
          p.vx *= 1 - dt * 1.31
          p.vz *= 1 - dt * 1.31
          p.vy *= 1 - dt * 0.57
        }
        p.distance = (x - focus.x) ** 2 + (z - focus.z) ** 2
        sorted.push(p)
      }
    }
    sorted.sort(order)
    for (const p of sorted) {
      const t = clamp(1 - p.life / p.start),
        s = p.size * (0.532 + 1.04 * t)
      const dark = p.kind === types.smoke,
        dust = p.kind === types.dust
      const l = dark ? 0.059 * p.shade : dust ? 0.31 : p.kind === types.steam ? 1.36 : 0.465
      const red = this.signal
        ? this.signal.power * clamp(1 - this.signal.pos.distanceToSquared(p) / 830)
        : 0
      fog.put(
        p.x,
        p.y,
        p.z,
        0,
        s,
        s,
        p.ang,
        l + red * 0.85,
        l * (dust ? 0.73 : 0.94),
        l * (dust ? 0.49 : 0.91),
        (dark ? 0.94 : 0.64) * (1 - t * t),
      )
    }
    let n = 0
    const shards = this.remains.shards
    shards.count = 0
    for (const c of this.chunks) {
      if (c.life <= 0) continue
      c.life -= dt
      c.vy -= dt * 16
      c.x += c.vx * dt
      c.z += c.vz * dt
      c.y += c.vy * dt
      c.ang += dt * c.spin
      const floor = c.y < 0.1 ? this.city.heightAt(c.x, c.z) + 0.075 : 0
      if (c.y < floor) {
        c.y = floor
        c.vy = Math.abs(c.vy) * 0.343
        c.vx *= 0.67
        c.vz *= 0.67
        c.spin *= 0.63
      }
      dummy.position.set(c.x, c.y, c.z)
      dummy.rotation.set(c.ang, c.ang * 0.78, 0)
      const s = c.s * clamp(c.life * 2.51)
      if (c.shape === 2) dummy.scale.set(s * 2.73, s * 0.26, s * 0.34)
      else dummy.scale.set(s * 1.42, s * 0.61, s)
      dummy.updateMatrix()
      const mesh = c.shape ? shards : this.chipMesh
      const id = c.shape ? shards.count++ : n++
      mesh.setMatrixAt(id, dummy.matrix)
      mesh.setColorAt(id, color.set(c.color))
    }
    shards.instanceMatrix.needsUpdate = shards.instanceColor.needsUpdate = true
    this.chipMesh.count = n
    this.chipMesh.instanceMatrix.needsUpdate = this.chipMesh.instanceColor.needsUpdate = true
    hot.flush()
    fog.flush()
  }
}
