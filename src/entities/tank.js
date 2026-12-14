import * as T from 'three'
import { vehicleModel } from '../assets/vehicles.js'
import { clamp, damp, rand, turn, v3, wrap } from '../core/math.js'
import { resolveVehicle } from '../world/collision.js'

export const reloadTime = 3.65
export const bossReloadTime = 20
export const repairTime = 3
// Each cue is tied to elapsed play time. Holding Y repeats this score per cycle.
const repairCues = [
  [0.06, 'ratchet'],
  [0.37, 'weld'],
  [0.96, 'hammer'],
  [1.31, 'ratchet'],
  [1.72, 'hammer'],
  [1.98, 'weld'],
  [2.58, 'ratchet'],
]
const burnt = new T.MeshStandardMaterial({ color: 0x211f1e, roughness: 0.92, metalness: 0.48 })
const worldPos = v3()
export class Tank {
  constructor(scene, m, type) {
    this.type = type
    this.player = type === 'tiger'
    this.elite = type === 'elite'
    this.boss = type === 'is2'
    this.escort = type === 't34'
    this.label = this.boss ? 'IS-2 (1944)' : this.escort ? 'T-34-85' : this.elite ? 'M4A3E8' : 'M4A3'
    this.model = vehicleModel(m, type)
    scene.add(this.model.root)
    this.pos = this.model.root.position
    this.pivot = v3()
    this.muzzle = v3()
    this.aim = v3()
    this.velocity = v3()
    this.flight = v3()
    this.model.root.traverse((o) => {
      if (o.isMesh) o.userData.paint = o.material
      if (this.escort && o.isMesh && o.material === m.insignia) this.numberPlate = o
    })
    this.reset(0, 0, 0)
  }
  reset(x, z, yaw) {
    const m = this.model
    m.root.visible = true
    m.root.traverse((o) => {
      if (o.isMesh) o.material = o.userData.paint
    })
    m.turret.position.set(0, 2.37, m.spec.turretZ)
    m.turret.rotation.set(0, 0, 0)
    if (m.hatch) m.hatch.rotation.x = 0
    m.body.position.y = 0
    this.pos.set(x, 0, z)
    this.yaw = this.gunYaw = yaw
    this.gunPitch = 0.012
    this.maxHP = this.hp = this.player ? 100 : this.boss ? 384 : this.escort ? 85 : this.elite ? 116 : 77
    this.tracks = [100, 100]
    this.armour = [100, 100, 100, 100]
    this.dead = this.detached = false
    this.burn = 0
    this.recoil = 0
    this.speed = this.steer = this.travel = this.spin = this.suspension = this.kick = this.roll = 0
    this.velocity.set(0, 0, 0)
    this.smokeTick = this.dustTick = this.spotted = this.warning = 0
    this.reload = 0
    this.repairing = false
    this.repairElapsed = 0
    this.rev = 0
    this.mgTime = this.mgIdle = this.heat = 0
    this.overheated = false
    this.ammo = [34, 15]
    this.shell = 0
    this.cupAngle = 0
    this.pose(0)
    m.roll(0, 0)
  }
  beginRepair() {
    if (!this.player || this.dead || this.hp >= this.maxHP || this.repairing) return false
    this.repairing = true
    this.speed = this.steer = this.repairElapsed = 0
    this.velocity.set(0, 0, 0)
    return true
  }
  stopRepair(audio, hit = false) {
    if (!this.repairing) return
    this.repairing = false
    this.repairElapsed = 0
    audio.stopRepair(hit)
  }
  repairStep(dt, { audio, fx }) {
    if (!this.repairing) return
    const from = this.repairElapsed
    this.repairElapsed += dt
    for (const [at, cue] of repairCues) {
      if (from <= at && this.repairElapsed > at) audio.repairCue(cue)
      if (cue !== 'weld') continue
      // Sparks follow the hiss in short bursts on alternate seams.
      for (let i = 0; i < 5; i++) {
        const burst = at + i * 0.079
        if (from <= burst && this.repairElapsed > burst) fx.weld(this, at < 1 ? -1 : 1, i)
      }
    }
    if (this.repairElapsed < repairTime - 1e-9) return
    this.repairElapsed = Math.max(0, this.repairElapsed - repairTime)
    this.hp = Math.min(this.maxHP, this.hp + this.maxHP * 0.25)
    this.tracks.fill(100)
    for (let i = 0; i < 4; i++) this.armour[i] = Math.min(100, this.armour[i] + 25)
    audio.repairDone()
    if (this.hp >= this.maxHP) this.stopRepair(audio)
  }
  drive(throttle, steering, dt, game) {
    if (this.repairing) {
      this.roll = damp(this.roll, 0, 5, dt)
      this.suspension = damp(this.suspension, 0, 6, dt)
      return
    }
    const last = this.speed,
      traction = 0.45 + 0.0055 * Math.min(...this.tracks)
    const maxSpeed = this.player ? 10.37 : this.boss ? 5.18 : this.escort ? 12.46 : this.elite ? 8.73 : 7.21
    const target = throttle * maxSpeed * traction * (throttle < 0 ? 0.51 : 1)
    this.speed = damp(this.speed, target, !throttle ? 2.18 : target * last < 0 ? 2.84 : 0.947, dt)
    if (Math.abs(this.speed) < 0.012) this.speed = 0
    // Players steer the trailing end while reversing. AI commands are
    // already signed yaw requests, independent of the travel direction.
    const yawInput = this.player && throttle < 0 ? -steering : steering
    this.steer = damp(
      this.steer,
      yawInput *
        (this.player ? 0.711 : this.boss ? 0.638 : this.escort ? 1.258 : 0.826) *
        traction *
        (1.07 - (0.32 * Math.abs(this.speed)) / maxSpeed),
      4.19,
      dt,
    )
    if (Math.abs(this.steer) < 0.0001) this.steer = 0
    const turnStep = dt * this.steer
    this.yaw += turnStep
    this.spin += turnStep
    const x0 = this.pos.x, z0 = this.pos.z
    const f = Math.sin(this.yaw), z = -Math.cos(this.yaw)
    this.velocity.set(f, 0, z).multiplyScalar(this.speed)
    this.pos.addScaledVector(this.velocity, dt)
    resolveVehicle(this, game)
    const step = this.speed * dt
    const dist = clamp((this.pos.x - x0) * f + (this.pos.z - z0) * z, Math.min(0, step), Math.max(0, step))
    const front = game.world.heightAt(this.pos.x + f * 1.69, this.pos.z + z * 1.69)
    const rear = game.world.heightAt(this.pos.x - f * 1.69, this.pos.z - z * 1.69)
    this.pos.y = damp(this.pos.y, (front + rear) * 0.42, 6.8, dt)
    this.travel += dist
    const bounce = clamp(((this.speed - last) / Math.max(0.001, dt)) * 0.0067, -0.073, 0.073)
    this.suspension = damp(this.suspension, bounce + (front - rear) * 0.164, 6, dt)
    this.roll = damp(this.roll, this.steer * this.speed * 0.006, 5, dt)
    if (dist !== 0 || turnStep !== 0) this.model.roll(this.travel, this.spin)
    if (Math.abs(dist) + Math.abs(turnStep) > 0.035 * dt) {
      this.dustTick -= dt
      if (this.dustTick <= 0) {
        this.dustTick = 0.103
        for (let j = -1; j <= 1; j += 2) {
          const z = 2.423 * Math.sign(this.speed || 1)
          const x = this.pos.x + j * 1.434 * Math.cos(this.yaw) - z * Math.sin(this.yaw)
          const p = this.pos.z + j * 1.434 * Math.sin(this.yaw) + z * Math.cos(this.yaw)
          game.fx.emit(
            'dust',
            x,
            0.214,
            p,
            rand(-0.38, 0.38),
            0.47,
            rand(-0.4, 0.4),
            rand(0.58, 1.55),
            rand(0.55, 1.51),
          )
        }
      }
    }
  }
  slew(target, dt) {
    const dx = target.x - this.pos.x,
      dz = target.z - this.pos.z,
      d = Math.hypot(dx, dz)
    const yaw = Math.atan2(dx, -dz)
    const pitch = clamp(Math.atan2(target.y - this.pos.y - 2.386, Math.max(0.1, d - 1)), -0.224, 0.397)
    const rate = this.player ? 0.764 : this.boss ? 0.493 : this.escort ? 1.38 : this.elite ? 1.16 : 0.837
    this.gunYaw = turn(this.gunYaw, yaw, rate * dt)
    this.gunPitch = turn(this.gunPitch, pitch, 0.541 * dt)
    this.cupAngle = turn(this.cupAngle, wrap(yaw - this.gunYaw), 1.2 * dt)
    return Math.abs(wrap(yaw - this.gunYaw)) < 0.043 && Math.abs(pitch - this.gunPitch) < 0.058
  }
  shoot() {
    this.kick = this.boss ? 0.142 : 0.087
    this.recoil = 1
    this.reload = this.player ? reloadTime : this.boss ? bossReloadTime : rand(5.35, 7.36) - (this.elite ? 1.12 : 0)
    if (this.boss && this.ai) this.ai.fired = true
  }
  pose(dt) {
    const m = this.model
    this.kick = damp(this.kick, 0, 9, dt)
    this.recoil = Math.max(0, this.recoil - dt * 1.351)
    this.mgTime = Math.max(0, this.mgTime - dt)
    this.mgIdle += dt
    if (this.heat > 0 && this.mgIdle > 0.122)
      this.heat = Math.max(0, this.heat - dt * (this.overheated ? 0.217 : 0.28))
    if (this.heat <= 0.22) this.overheated = false
    this.spotted = Math.max(0, this.spotted - dt)
    this.reload = this.reload - dt > 1e-9 ? this.reload - dt : 0
    m.root.rotation.y = -this.yaw
    m.body.rotation.x =
      this.suspension + Math.sin(this.travel * 2.39) * this.speed * 0.0012 + this.kick * 0.56
    m.body.rotation.z = this.roll
    if (!this.detached) {
      m.turret.rotation.y = -(this.gunYaw - this.yaw)
      m.cup.rotation.y = -this.cupAngle
      m.pivot.rotation.x = this.gunPitch + this.kick * 0.28
      m.gun.position.z = (this.boss ? 0.994 : 0.649) * this.recoil ** 2
    }
    m.muzzle.getWorldPosition(this.muzzle)
    this.pivot.setFromMatrixPosition(m.pivot.matrixWorld)
    this.aim.subVectors(this.muzzle, this.pivot).normalize()
  }
  exhaust(dt, fx) {
    this.smokeTick -= dt
    if (this.smokeTick > 0) return
    this.smokeTick = 0.121 - 0.09 * this.rev
    const bad = this.hp < 33
    for (let j = -1; j <= 1; j += 2) {
      worldPos
        .set(0.745 * j, 2.148, 3.232)
        .applyAxisAngle(T.Object3D.DEFAULT_UP, -this.yaw)
        .add(this.pos)
      fx.emit(
        'smoke',
        worldPos.x,
        worldPos.y,
        worldPos.z,
        rand(-0.17, 0.17) - Math.sin(this.yaw) * 0.49,
        rand(0.39, 0.86) + this.rev * 1.94,
        Math.cos(this.yaw) * (0.47 + this.rev * 1.82),
        bad ? 1.83 : rand(0.477, 1.012) + this.rev * 0.86,
        bad ? 3.613 : 1.372,
        1 - this.rev * 0.87,
      )
    }
  }
  wreck(cook) {
    this.dead = true
    this.hp = 0
    this.warning = 0
    this.speed = this.steer = 0
    this.model.root.visible = true
    this.model.root.traverse((o) => {
      if (o.isMesh && !o.material.transparent) o.material = burnt
    })
    this.detached = cook && !this.player
    this.flight.set(rand(-2.7, 2.7), rand(8, 13), rand(-2.7, 2.7))
    this.burn = cook ? 3.84 : 1.16
    this.smokeTick = 0
  }
  after(dt, fx) {
    const t = this.model.turret
    if (this.detached && t.position.y > 0.799) {
      this.flight.y -= dt * 14
      t.position.addScaledVector(this.flight, dt)
      t.rotation.z += 1.81 * dt
      t.rotation.y += dt * 2.73
      if (t.position.y < 0.8) {
        t.position.y = 0.79
        fx.rubble(worldPos.copy(this.pos).add(t.position), true)
      }
    }
    this.burn -= dt
    this.smokeTick -= dt
    if (this.burn > 0 && this.smokeTick < 0) {
      this.smokeTick = 0.051
      for (let j = 0; j < 3; j++)
        fx.emit(
          j ? 'fire' : 'flare',
          this.pos.x,
          2,
          this.pos.z,
          rand(-0.65, 0.65),
          rand(3.5, 9),
          rand(-0.6, 0.61),
          rand(0.94, 2.21),
          rand(0.52, 0.92),
        )
      fx.sparks(this.pos, 4, 5)
    }
  }
}
