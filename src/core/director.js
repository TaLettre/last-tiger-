import * as T from 'three'
import { clamp, direction, rand, v3, wrap } from './math.js'
import { stageStreet } from '../world/breakthrough.js'
import { trace, hitRecord } from '../world/collision.js'
import { Opening, openingDuration } from './opening.js'

const END = 11.5
const smooth = (t) => t * t * (3 - 2 * t)
const fade = (t, a, b) => smooth(clamp((t - a) / (b - a)))
const look = v3(),
  ray = v3(),
  origin = v3(),
  hit = hitRecord()

// Light shafts use a single tapered, vertex-faded shell per headlamp.
// Reuse the existing point-light budget to avoid recompiling the street.
function headlights(scene) {
  const group = new T.Group()
  const geo = new T.CylinderGeometry(1.24, 0.135, 10, 24, 1, true)
  const material = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { intensity: { value: 0 } },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;
      uniform float intensity;
      void main(){gl_FragColor=vec4(1.,.84,.56,intensity*.32*pow(1.-vUv.y,2.));}`,
  })
  for (const s of [-1, 1]) {
    const cone = new T.Mesh(geo, material)
    cone.renderOrder = 3
    cone.rotation.x = Math.PI * 0.526
    cone.position.set(s * 1.222, 1.107, 4.979)
    group.add(cone)
  }
  group.visible = false
  scene.add(group)
  return group
}

export class Director {
  constructor(game) {
    this.game = game
    this.opening = new Opening(game)
    this.shafts = headlights(game.display.scene)
    this.signal = { pos: v3(), power: 0 }
    this.offset = v3()
    this.landing = v3()
    this.rotation = new T.Quaternion()
  }
  clear() {
    this.opening.clear()
    this.intro = false
    this.street?.dispose()
    this.street = null
    this.restoreLight()
    this.game.audio.endFilm()
    this.time = 0
  }
  start(wave = 4) {
    const g = this.game,
      u = g.player,
      cam = g.display.camera
    this.time = 0
    this.intro = wave === 1
    this.duration = this.intro ? openingDuration : END
    g.state = 'cinematic'
    g.screen()
    g.input.release()
    g.combat.reset()
    g.audio.beginFilm()
    g.trauma = g.breakTime = 0
    // Keep the player's actual heading. Leave the sight for a chase-camera
    // handoff even if the last kill was made while zooming.
    if (g.view.zoom > 0.01) g.input.pitch = -0.074
    g.view.zoom = 0
    g.input.scope = false
    u.model.root.visible = true
    u.speed = u.steer = u.roll = u.suspension = u.recoil = u.kick = 0
    u.velocity.set(0, 0, 0)
    u.mgTime = u.heat = u.reload = 0
    u.overheated = false
    u.pose(0)
    this.returning = false
    this.flightHeight = 0
    cam.clearViewOffset()
    if (this.intro) {
      g.assault.spawn(1)
      this.opening.start()
      this.shot(0)
      return
    }
    g.repair()
    this.street = stageStreet(g)
    g.assault.spawn(4, this.street)
    const s = this.street,
      p = u.pos
    const endZ = s.z + s.dir * 6.5
    this.facing = Math.atan2(p.x - s.x, endZ - p.z)
    this.axis = s.dir === 1 ? Math.PI : 0
    this.startAngle = this.axis + (wrap(this.facing - this.axis) > 0.06 ? -0.409 : 0.409)
    this.signal.pos.set(s.x, 1, s.z)
    g.fx.signal = this.signal
    // Sweep both rear quarters when the player is tucked against a wall.
    origin.copy(p).setY(1.78)
    let best = -Infinity
    for (const a of [2.46, -2.46, 2.12, -2.12, 2.83, -2.83, 1.87, -1.87, Math.PI, 1.24, -1.24]) {
      direction(u.yaw + a, -0.052, ray)
      trace(g.world, g.units, origin, ray, 10.3, u, hit)
      let score = hit.distance
      for (const f of g.fx.sources) {
        const x = f.x - p.x,
          z = f.z - p.z
        const along = x * ray.x + z * ray.z,
          lateral = Math.abs(x * ray.z - z * ray.x)
        if (along > 0 && along < hit.distance + 1 && lateral < f.size * 1.5 + 1.1)
          score -= 5 * clamp(1 - lateral / (f.size * 1.5 + 1.1))
      }
      if (score > best) {
        best = score
        this.offset.copy(ray).multiplyScalar(Math.max(0.16, hit.distance - 0.47))
      }
      if (best > 10.2) break
    }
    this.actors(0, 0)
    this.shot(0)
  }
  actors(t, dt, skip = false) {
    const g = this.game,
      s = this.street
    for (const lane of s.lanes) {
      const u = lane.unit
      const ratio = u.boss ? clamp((t - 3.17) / 3.33) : clamp((t - 2.38) / 3.13)
      const along = (lane.along = lane.from + (lane.to - lane.from) * ratio)
      u.pos.set(lane.x, 0, s.z + s.dir * along)
      const travel = along - lane.from
      if (u.travel !== travel) u.model.roll(travel, 0)
      u.travel = travel
      u.speed = ratio > 0 && ratio < 1 ? (u.boss ? 4.98 : 10.45) : 0
      u.velocity.set(0, 0, s.dir * u.speed)
      if (u.boss) {
        u.gunYaw = this.startAngle + wrap(this.facing - this.startAngle) * fade(t, 6.5, 9.48)
        u.gunPitch = 0.234 - 0.223 * fade(t, 4.46, 8.26)
        u.suspension = -0.052 * Math.sin(clamp((t - 4.48) * 2.4) * Math.PI)
      }
      // No combat clock advances in this sequence.
      u.pose(0)
      if (!skip && u.speed) {
        u.dustTick -= dt
        if (u.dustTick <= 0) {
          u.dustTick = 0.058
          for (const d of [-1, 1]) {
            g.fx.emit(
              'dust',
              u.pos.x + d * 1.4,
              0.28,
              u.pos.z - s.dir * 2.65,
              d * 1.4,
              rand(0.3, 1.49),
              -s.dir * 2,
              rand(1, 3),
              rand(1, 2),
            )
            g.fx.emit(
              'ash',
              u.pos.x + d * 1.4,
              0.51,
              u.pos.z - s.dir * 2.9,
              d * 2,
              rand(1, 3),
              -s.dir * 2,
              0.056,
              1.23,
            )
          }
        }
      }
    }
    for (const { b, lane, at } of s.props)
      if (b.active && lane.along >= at) g.crush(b, false, null, lane.unit, skip)
    // The leading edge crossing the wall releases its real Slots and path cells.
    if (s.wall.active && s.lanes[0].along + 3.47 >= -s.wall.hz) {
      g.crush(s.wall, false, null, g.boss, skip)
      if (!skip) {
        this.impact = t
        origin.set(s.x, 1.67, s.z)
        g.fx.chips(origin, 93, 10.7)
        g.fx.sparks(origin, 53, 8)
        g.audio.crunch(3)
        g.audio.building(s.wall, 5)
      }
    }
  }
  captureReturn(reveal) {
    const g = this.game,
      cam = g.display.camera
    g.view.aim(g, 0)
    cam.updateMatrixWorld()
    this.landing.copy(cam.position)
    this.rotation.copy(cam.quaternion)
    this.fov = cam.fov
    if (reveal > 0) {
      if (!this.returning) {
        g.hud.reset()
        this.returning = true
      }
      g.hud.update(g, 0, false)
    }
    g.player.model.root.visible = true
  }
  shot(t) {
    const g = this.game,
      s = this.street,
      cam = g.display.camera,
      p = g.player.pos
    const end = this.duration,
      back = fade(t, this.intro ? 8.18 : 9.5, end),
      reveal = fade(t, end - 0.97, end - 0.02)
    const bars = fade(t, 0, 0.61) * (1 - fade(t, end - 2, end - 0.28))
    const lens = (horizontal) =>
      (2 * Math.atan(Math.tan((horizontal * Math.PI) / 360) / Math.min(2.39, cam.aspect)) * 180) / Math.PI
    if (back > 0) this.captureReturn(reveal)
    if (this.intro) {
      cam.fov = lens(this.opening.shot(t, look))
    } else if (t < 2.5) {
      cam.position.copy(p).addScaledVector(this.offset, 1 - 0.093 * fade(t, 0, 2.5))
      cam.position.y += 1.76
      cam.fov = lens(72)
      look.copy(p).setY(1.94 + fade(t, 0.7, 2.41) * 1.04)
      // Compose the flare to one side of the Tiger, on its visible skyline.
      ray.subVectors(look, cam.position).setY(0).normalize()
      const flight = clamp((t - 0.73) / 1.77)
      const dx = ray.x,
        dz = ray.z,
        side = 0.39 + 0.054 * flight
      ray.set(dx - dz * side, 0.09 + 0.403 * flight - 0.144 * flight * flight, dz + dx * side).normalize()
      trace(g.world, [], cam.position, ray, 39, null, hit, true)
      this.signal.pos.copy(cam.position).addScaledVector(ray, Math.max(6, hit.distance - 1.1))
      this.signal.power = fade(t, 0.69, 0.93)
    } else if (t < 6.5) {
      const rush = fade(t, 2.5, 4.61),
        push = fade(t, 4.44, 6.74)
      const shake = !g.reduced && this.impact ? Math.exp(-(t - this.impact) * 2.49) : 0
      cam.position.set(
        s.x + s.side * (2.68 - 2.14 * rush + 1.54 * push),
        1.08 - 0.56 * rush + 0.19 * push + shake * 0.206 * Math.cos(t * 38),
        s.z + s.dir * (25 - 9 * rush - 0.86 * push),
      )
      cam.fov = lens(81 - 17 * rush + 9 * push)
      look.set(
        s.x + s.side * (2.11 - 2.11 * rush),
        1.76 + shake * 0.38 * Math.sin(t * 33),
        s.z + s.dir * push * 5.26,
      )
      this.signal.pos.set(s.x, 9.71, s.z - s.dir * 6)
      this.signal.power = 1 - fade(t, 2.51, 6.5)
    } else {
      const u = g.boss,
        push = fade(t, 6.5, 9.5)
      this.signal.power = 0
      // Dolly beside the rotating barrel. Keep the end and the cast shoulder
      // on opposite thirds of the frame throughout the close-up.
      const angle = u.gunYaw + (this.startAngle > this.axis ? 1 : -1) * (0.531 - 0.243 * push)
      cam.position.copy(u.pos).addScaledVector(direction(angle, 0, ray), 10.94 - 1.26 * push)
      cam.position.y = 0.76 + 0.726 * push
      ray.subVectors(u.muzzle, cam.position).normalize()
      look.copy(u.pos).setY(2.19).sub(cam.position).normalize().lerp(ray, 0.459).add(cam.position)
      cam.fov = lens(71 - 6 * push)
    }
    cam.lookAt(look)
    if (back > 0) {
      // First climb inside the street, then cross the roofs and descend
      // vertically. A straight interpolation would run through façades.
      if (!this.intro && !this.flightHeight) {
        const a = cam.position,
          b = this.landing
        this.flightHeight = 15
        const boxes = g.world.grid.query(
          Math.min(a.x, b.x) - 3,
          Math.min(a.z, b.z) - 3,
          Math.max(a.x, b.x) + 3,
          Math.max(a.z, b.z) + 3,
          [],
        )
        for (const box of boxes) this.flightHeight = Math.max(this.flightHeight, box.h + 6)
      }
      const lift = this.intro ? 0 : fade(t, 9.52, 10.1) * (1 - fade(t, 10.91, 11.5))
      cam.position.lerp(this.landing, this.intro ? back : fade(t, 10, 11))
      cam.position.y += (this.flightHeight - cam.position.y) * lift
      cam.quaternion.slerp(this.rotation, back)
      cam.rotateX(-lift * 1.248)
      cam.fov += (this.fov - cam.fov) * back
    }
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    g.focus = cam.position
    g.hud.film(t, bars, reveal, end, this.intro)
  }
  update(dt) {
    const g = this.game,
      before = this.time,
      t = (this.time += dt)
    if (t >= this.duration - 1e-6) {
      this.complete()
      return
    }
    g.trauma = Math.max(0, g.trauma - dt * 2.31)
    g.world.veils.update(dt)
    if (this.intro) {
      this.opening.update(t, before)
      this.shot(t)
      return
    }
    if (before < 0.36 && t >= 0.36) g.audio.radio()
    g.audio.diesel(dt, fade(t, 1.91, 4.54) * (1 - 0.73 * fade(t, 6.18, 10.97)), t >= 6.5 && t < 9.37)
    this.actors(t, dt)
    this.shot(t)
    const { pos: f, power } = this.signal
    if (power && t < 2.5) {
      const b = g.fx.bright
      const size = f.distanceTo(g.display.camera.position) * 0.2
      b.put(f.x, f.y, f.z, 2, size, size, 0, 6.9, 0.041, 0.016, power)
      b.put(f.x, f.y, f.z, 2, size * 0.147, size * 0.147, 0, 18, 5, 3, power)
      b.put(f.x, f.y, f.z, 2, size * 1.43, size * 0.017, 0, 7, 0.13, 0.036, power)
      if ((t * 45) % 1 < dt * 45) g.fx.emit('puff', f.x, f.y, f.z, 0.52, 0.43, 0, 1.93, 1.41)
    }
    const beam = fade(t, 4.39, 4.86) * (1 - fade(t, 5.41, 6.41)),
      u = g.boss
    this.shafts.visible = beam > 0
    if (beam) {
      this.shafts.position.copy(u.pos)
      this.shafts.rotation.y = this.axis + Math.PI
      this.shafts.children[0].material.uniforms.intensity.value = beam
      for (const side of [-1, 1]) {
        const x = u.pos.x + 1.222 * side,
          z = u.pos.z + 3.197 * this.street.dir
        g.fx.bright.put(x, 1.515, z, 2, 1.59, 1.59, 0, 4.3, 3.7, 2.07, beam)
        g.fx.bright.put(x, 1.515, z, 2, 4.83, 0.094, 0, 3.5, 2.81, 1.22, beam)
      }
    }
  }
  light() {
    if (this.intro) return this.opening.light(this.time)
    const { display, boss } = this.game
    const l = display.lights[4],
      { pos, power } = this.signal,
      t = this.time
    if (t < 4.7) {
      l.distance = 49
      l.position.copy(pos)
      l.color.setRGB(1, 0.01, 0.003)
      l.intensity =
        power *
        (876 + 73 * Math.sin(t * 37)) *
        clamp(pos.distanceToSquared(display.camera.position) / 529, 0.12, 1)
    } else {
      l.distance = 16
      l.position.copy(boss.pos).setY(2.42)
      l.position.z += this.street.dir * 5.1
      l.color.setRGB(1, 0.806, 0.529)
      l.intensity = 54 * (1 - fade(t, 5.75, 6.65))
      if (t > 6.5) {
        l.position.copy(boss.muzzle).addScaledVector(boss.aim, 0.81).setY(3.84)
        l.intensity = 14 * fade(t, 6.5, 7) * (1 - fade(t, 9.48, 10.11))
      }
    }
    display.scene.backgroundIntensity = 0.99 - 0.52 * fade(t, 0, 0.65) * (1 - fade(t, 6.32, 11))
  }
  restoreLight() {
    const g = this.game
    this.impact = 0
    this.shafts.visible = false
    this.signal.power = 0
    g.fx.signal = null
    g.fx.flashTime = 0
    g.focus = null
    const l = g.display.lights[4]
    l.distance = 16
    l.intensity = 0
    g.display.scene.backgroundIntensity = 0.99
  }
  // After hit-stop, cut out of the sight to an unobstructed view of the
  // actual wreck. Keep the same line of sight as the camera pulls back.
  victory(t, first) {
    const g = this.game,
      u = g.boss,
      cam = g.display.camera
    origin.copy(u.pos).setY(u.pos.y + 2.25)
    if (first) {
      const base = Math.atan2(g.player.pos.x - u.pos.x, u.pos.z - g.player.pos.z)
      let best = -Infinity
      for (const a of [0.46, -0.46, 0, 0.92, -0.92, 1.57, -1.57, 2.48, -2.48, Math.PI]) {
        direction(base + a, 0.14, ray)
        trace(g.world, g.units, origin, ray, 26, u, hit)
        const score = hit.distance - Math.abs(a) * 1.33
        if (score > best) {
          best = score
          this.offset.copy(ray).multiplyScalar(Math.max(0.21, hit.distance - 0.6))
        }
      }
      g.view.zoom = 0
      g.player.model.root.visible = true
      cam.clearViewOffset()
    }
    const pull = fade(t, 0.13, 2.94)
    cam.position.copy(origin).addScaledVector(this.offset, 0.73 + 0.27 * pull)
    cam.fov = 52 + 5 * pull
    cam.lookAt(origin.setY(origin.y + 1.04 + 2.04 * pull))
    cam.updateProjectionMatrix()
    g.focus = cam.position
  }
  complete() {
    const g = this.game
    if (g.state !== 'cinematic') return
    this.time = this.duration
    if (this.intro) {
      this.opening.clear()
    } else {
      this.actors(END, 0, true)
      g.world.demolition.settle()
      g.world.veils.reset()
      for (const u of g.units) {
        if (!u.boss && !u.escort) continue
        u.dustTick = 0
        u.ai.rev = g.assault.nav.version
      }
    }
    g.audio.endFilm()
    this.restoreLight()
    g.trauma = 0
    g.input.release()
    g.input.scope = false
    g.view.zoom = 0
    g.wave = this.intro ? 1 : 4
    g.state = 'play'
    g.screen()
    g.hud.reset()
    g.hud.wave(g.wave)
    g.view.aim(g, 0)
    g.display.camera.updateMatrixWorld()
    g.hud.update(g, 0, false)
    g.last = performance.now()
  }
}
