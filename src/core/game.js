import { Tank } from '../entities/tank.js'
import { Combat } from '../entities/combat.js'
import { Assault } from '../ai/assault.js'
import { City } from '../world/city.js'
import { collapse } from '../world/structures.js'
import { Effects } from '../vfx/particles.js'
import { HUD } from '../ui/hud.js'
import { Soundscape } from '../audio/motor.js'
import { materials } from '../assets/textures.js'
import { prepareGuards } from '../assets/vehicles.js'
import { Director } from './director.js'
import { Display } from './render.js'
import { Input } from './input.js'
import { vehicleDetail } from './visibility.js'
import { View } from './view.js'
import { titleCamera } from './title.js'
import { clamp, v3 } from './math.js'

const $ = (id) => document.getElementById(id),
  here = v3()
const pad = (n) => String(n).padStart(2, '0')
export class Game {
  constructor() {
    this.display = new Display($('game'))
    const m = (this.m = materials()),
      scene = this.display.scene
    this.world = new City(scene, m)
    prepareGuards(m)
    this.pool = []
    this.units = []
    this.player = this.spawn('tiger', 0, 55, 0)
    this.fx = new Effects(this.display, m, this.world)
    this.combat = new Combat(this)
    this.assault = new Assault(this)
    this.hud = new HUD()
    this.audio = new Soundscape()
    this.input = new Input(this)
    this.view = new View()
    this.director = new Director(this)
    this.gunPoint = v3()
    this.range = 0
    this.reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
    this.sceneTime = this.time = this.trauma = 0
    this.home()
    this.last = performance.now()
    this.tick = this.tick.bind(this)
    requestAnimationFrame(this.tick)
  }
  spawn(type, x, z, yaw) {
    let unit = this.pool.find((u) => u.type === type && !this.units.includes(u))
    if (!unit) {
      unit = new Tank(this.display.scene, this.m, type)
      this.pool.push(unit)
    }
    unit.reset(x, z, yaw)
    this.units.push(unit)
    return unit
  }
  clear() {
    this.input.cancelRepair()
    this.director.clear()
    this.boss = null
    this.finaleTime = 0
    this.world.reset()
    this.fx.reset()
    this.combat.reset()
    for (const u of this.pool) u.model.root.visible = false
    this.units.length = 0
    this.player = this.spawn('tiger', 0, 55, 0)
    this.fx.populate(this.player.pos)
    this.hud.reset()
    this.input.reset()
    this.view.zoom = this.trauma = this.time = this.breakTime = 0
    this.stats = { shots: 0, hits: 0, bounces: 0, kills: 0, time: 0, crushed: 0 }
    this.wave = 1
  }
  home() {
    this.clear()
    this.state = 'title'
    const u = this.player
    u.yaw = -0.181
    u.gunYaw = -0.421
    u.gunPitch = 0.05
    u.pose(0)
    this.sceneTime = 0
    this.audio.pause(false)
    this.screen()
  }
  start(opening = true) {
    this.clear()
    this.audio.unlock()
    this.audio.pause(false)
    this.audio.click()
    this.state = 'play'
    this.screen()
    this.input.lock()
    if (opening) {
      this.director.start(1)
    } else {
      this.assault.spawn(this.wave)
      this.hud.wave(this.wave)
    }
    this.last = performance.now()
  }
  pause() {
    if (this.state !== 'play') return
    this.state = 'pause'
    this.pausedAt = performance.now()
    this.input.release()
    this.audio.pause(true)
    this.screen()
  }
  resume() {
    if (this.state !== 'pause') return
    this.state = 'play'
    this.screen()
    this.input.lock()
    this.audio.pause(false)
    this.last = performance.now()
  }
  finish(won) {
    this.state = won ? 'won' : 'lost'
    this.focus = null
    this.view.result(this)
    this.input.release()
    this.screen()
  }
  screen() {
    const state = this.state,
      play = state === 'play',
      summary = ['pause', 'won', 'lost'].includes(state)
    document.body.dataset.state = state
    const cinematic = state === 'cinematic'
    if (!play && !cinematic && document.pointerLockElement) document.exitPointerLock()
    $('title').hidden = state !== 'title'
    $('manual').hidden = state !== 'guide'
    $('hud').hidden = !(play || cinematic)
    $('summary').hidden = !summary
    if (!summary) return
    const paused = state === 'pause',
      won = state === 'won'
    $('resume').hidden = !paused
    $('retry').classList.toggle('primary', !paused)
    $('result-label').textContent = paused ? 'PAUSED' : won ? 'MISSION COMPLETE' : 'TANK DESTROYED'
    $('result').textContent = paused ? '战斗暂停' : won ? '柏林防线守卫成功' : '战车损毁'
    const s = this.stats
    $('score').innerHTML = [
      [this.wave === 4 ? '击毁敌车' : '击毁谢尔曼', pad(s.kills)],
      ['主炮命中率', (s.shots ? Math.round((100 * s.hits) / s.shots) : 0) + '%'],
      ['装甲跳弹', pad(s.bounces)],
      ['存活时间', pad(Math.floor(s.time / 60)) + ':' + pad(Math.floor(s.time % 60))],
    ]
      .map(([a, b]) => '<div class="row"><span>' + a + '</span><b>' + b + '</b></div>')
      .join('')
  }
  get remaining() {
    let n = 0
    for (const u of this.units) if (!u.player && !u.dead) n++
    return n
  }
  crush(b, blast = false, part = null, owner = null, silent = false) {
    if (!silent && b.active && ['lamp', 'pole', 'tree', 'sign'].includes(b.type))
      this.world.demolition.topple(b, owner)
    if (!silent && b.active && b.parts && !part && !blast && (owner?.player || owner?.boss)) {
      for (const a of b.parts) if (a.active) this.world.demolition.drop(a, b, b, owner)
    }
    if (!collapse(this.world, b, part)) return
    const full = !b.active,
      a = full ? b : part
    if (full) this.stats.crushed++
    if (silent) {
      this.fx.remains.leave(b, false, false)
      return
    }
    here.set(a.x, a.base + Math.min((a.h - a.base) * 0.5, 1.75), a.z)
    const distance = (this.focus ?? this.player.pos).distanceTo(here)
    const large = b.tier === 2 && full
    this.fx.collapse(here, b, full, distance)
    this.audio.collapse(b.type, distance, large, here)
    if (large || (full && b.type === 'wall'))
      this.world.veils.add(here, large ? 5.7 : 2.6, large ? 4.35 : 1.73)
    if (full && owner === this.player) {
      this.assault.coverLost(b)
      if (large) this.hud.notice(b.type === 'shop' ? '门廊贯通' : '结构摧毁')
    }
    const force = large ? 0.89 : blast ? 0.5 : 0.365
    this.trauma = Math.max(this.trauma, force * clamp(1 - distance / (large ? 47 : 23)))
    // Detach only bays supported by this particular arch and their balconies.
    // Neighboring rooms keep their own cores and collision records.
    if (large && !b.house?.ruined) this.detach(b, distance)
  }
  detach(b, distance) {
    if (!b.attachments) return
    for (const upper of b.attachments) {
      if (upper.active && b.house && distance < 120) this.world.demolition.drop(upper, b.house, b)
      if (!collapse(this.world, upper)) continue
      this.fx.remains.fracture(upper)
      this.stats.crushed++
      here.set(upper.x, upper.base + 1.1, upper.z)
      if (distance < 120) {
        this.fx.chips(here, 22, 3.8, upper.type === 'balcony')
        for (let j = 0; j < 7; j++)
          this.fx.emit(
            'dust',
            here.x,
            here.y,
            here.z,
            Math.sin(j * 5) * 3,
            -1.8,
            Math.cos(j * 5) * 3,
            3.71,
            2.83,
          )
      }
      this.detach(upper, distance)
    }
  }
  damage(unit, amount, owner, face, cook) {
    if (unit.dead || this.state === 'finale' || this.state === 'cinematic') return
    unit.hp = Math.max(0, unit.hp - amount)
    unit.armour[face] = Math.max(0, unit.armour[face] - amount * 1.64)
    if (unit.player) {
      if (amount > 0 && !owner.player) this.input.cancelRepair(true)
      this.hud.damage(unit, owner, this.input.yaw, false)
      this.trauma = 1
      this.hud.notice('装甲受损  −' + amount, true)
    } else {
      unit.spotted = 2.72
      if (owner.player) this.hud.notice('命中  ' + amount)
    }
    if (unit.hp > 0) return
    unit.wreck(unit.boss ? false : cook)
    here.copy(unit.pos).setY(1.077)
    this.fx.explode(here, cook ? 1.82 : 1.27, true)
    this.audio.impact(this.player.pos.distanceTo(here), 1.58, here)
    if (unit.player) {
      this.finish(false)
    } else if (owner.player) {
      this.stats.kills++
      this.hud.notice((cook ? '殉爆击毁' : '击毁') + '  ' + unit.label)
    }
    if (unit.boss && this.state === 'play') {
      this.state = 'finale'
      this.finaleTime = 0
      this.combat.reset()
      this.input.release()
      this.screen()
      this.trauma = 0.83
    }
  }
  finale(dt) {
    const prev = this.finaleTime,
      t = (this.finaleTime += dt),
      u = this.boss
    this.trauma = Math.max(0, this.trauma - dt * 1.36)
    if (prev < 0.71 && t >= 0.71) {
      u.detached = true
      u.flight.y = 15.1
      u.burn = 4.16
      here.copy(u.pos).setY(2.18)
      this.fx.explode(here, 2.43)
      this.audio.hammer(here, this.player.pos.distanceTo(here), true)
      this.trauma = 1
    }
    if (t >= 0.71 && t < 2.17) this.fx.plume(u.pos, dt)
    if (t < 0.13) this.view.aim(this, 0)
    else this.director.victory(t, prev < 0.13)
    this.view.shake(this)
    if (t >= 3.19) this.finish(true)
  }
  repair() {
    const u = this.player,
      repair = Math.min(34, u.maxHP - u.hp)
    u.hp += repair
    for (let i = 0; i < 4; i++) u.armour[i] = Math.min(100, u.armour[i] + 34)
    for (let i = 0; i < 2; i++) u.tracks[i] = Math.min(100, u.tracks[i] + 34)
    if (u.hp >= u.maxHP) this.input.cancelRepair()
    return repair
  }
  advance(dt) {
    if (this.state === 'cinematic') return this.director.update(dt)
    if (this.state === 'finale') return this.finale(dt)
    if (this.state !== 'play') return
    if (this.boss) {
      this.audio.diesel(dt, 0.39 / (1 + this.boss.pos.distanceTo(this.player.pos) * 0.035))
    }
    const u = this.player,
      input = this.input
    this.stats.time += dt
    this.world.veils.update(dt)
    this.audio.streets?.listen(u.pos, input.yaw, this.world, dt)
    this.trauma = Math.max(0, this.trauma - dt * 2.31)
    if (input.keys.has('KeyY') && !input.driving && u.hp < u.maxHP) {
      if (u.beginRepair()) {
        input.clicked = input.trigger = false
        input.keys.delete('Space')
      }
    } else if (u.repairing || input.keys.has('KeyY')) input.cancelRepair()
    u.drive(input.forward, input.steering, dt, this)
    if (u.reload > 0.53 && u.reload - dt <= 0.53) this.audio.breech()
    this.view.aim(this, dt)
    if (input.trigger || input.clicked) this.combat.shoot(u, 'ap')
    input.clicked = false
    if (this.state !== 'play') return
    if (input.keys.has('Space')) this.combat.shoot(u, 'mg', 0.008)
    for (const enemy of this.units) {
      if (!enemy.player && !enemy.dead) this.assault.update(enemy, dt)
      if (this.state !== 'play') return
    }
    this.combat.update(dt)
    if (this.state !== 'play') return
    // Incoming impacts on the final tick take precedence over a repair credit.
    if (u.repairing) {
      u.repairStep(dt, this)
      if (!u.repairing) input.keys.delete('KeyY')
    }
    if (this.remaining === 0) {
      if (this.wave === 3) return this.director.start()
      if (this.breakTime === 0) {
        this.breakTime = 5.38
        const repair = this.repair()
        this.hud.notice(repair ? '战地抢修  +' + repair + '%' : '街区暂时安全')
      }
      this.breakTime -= dt
      if (this.breakTime <= 0) {
        this.breakTime = 0
        this.assault.spawn(++this.wave)
        this.hud.wave(this.wave)
      }
    }
    this.view.shake(this)
    this.hud.update(this, dt, this.view.zoom > 0.51)
  }
  tick(now) {
    requestAnimationFrame(this.tick)
    const delta = Math.max(0, (now - this.last) * 0.001)
    // Background menus must not continuously compete with the live game
    // on another tab or window of the same machine.
    const title = this.state === 'title' || this.state === 'guide'
    const active = this.state === 'play' || this.state === 'cinematic' || this.state === 'finale'
    if (!active && this.state !== 'pause' && !this.display.invalid) {
      if (delta < (document.hasFocus() ? 1 / 48 : 1 / 12)) return
    }
    this.last = now
    if (document.hidden || (this.state === 'cinematic' && this.input.filmBlurred)) return
    if (this.state === 'pause') {
      if (this.display.invalid) this.display.draw(this.player.pos, this.time, 0, this.view.zoom, 0, false)
      return
    }
    const step = Math.min(delta, 0.05),
      dt =
        step *
        (this.state === 'finale'
          ? this.finaleTime < 0.13
            ? 0.042
            : this.finaleTime < 1.14
              ? 0.32
              : 0.81
          : 1),
      u = this.player
    if (active) this.display.measure(delta)
    this.time += dt
    if (title) {
      if (!this.reduced) this.sceneTime += dt
      titleCamera(this.display.camera, u.pos, this.sceneTime)
      // Keep the barrel clear of the brief throughout the menu orbit.
      const aim =
        0.438 + 0.118 * clamp((1340 - innerWidth) / 440) + 0.039 * Math.sin(this.sceneTime * 0.113)
      u.model.turret.rotation.y = aim + u.yaw
      u.model.body.position.y = 0.0038 * Math.sin(this.time * 21.38)
      u.model.cup.rotation.y = 0.077 * Math.sin(this.time * 0.437)
    } else if (active) this.advance(this.state === 'cinematic' ? Math.min(0.17, delta) : step)
    else {
      if (this.display.invalid) this.view.result(this)
      this.trauma = Math.max(0, this.trauma - dt * 1.572)
    }
    if (!u.dead) u.exhaust(dt, this.fx)
    for (const tank of this.units) if (tank.dead) tank.after(dt, this.fx)
    const focus = this.focus ?? u.pos
    this.fx.update(dt, focus)
    if (this.state === 'cinematic') this.director.light()
    if (!this.reduced) this.trauma = Math.max(this.trauma, this.world.demolition.shock)
    this.world.scenery.update(focus, this.display.camera)
    vehicleDetail(this)
    this.audio.update(dt, u.speed, u.steer, this.input.forward, Math.sqrt(this.fx.sources[0].dist), u.rev)
    this.display.draw(
      focus,
      this.time,
      this.trauma ** 2,
      this.state === 'play' || this.state === 'finale' ? this.view.zoom : 0,
      clamp((41 - u.hp) / 41),
      title,
    )
    if (!document.body.classList.contains('loaded')) document.body.classList.add('loaded')
  }
}
