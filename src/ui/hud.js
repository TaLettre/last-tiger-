import { clamp, TAU, v3, wrap } from '../core/math.js'
import { bossReloadTime, reloadTime, repairTime } from '../entities/tank.js'
import { waveNames } from '../ai/assault.js'
import { district } from '../world/layout.js'
import './hud.css'
import './guards.css'

const $ = (id) => document.getElementById(id)
const pad = (n) => String(n).padStart(2, '0')
const degrees = 180 / Math.PI
const shell =
  '<svg viewBox="0 0 24 55"><path d="M6 52h12v-3h-1V24l-1-3V11L12 2 8 11v10l-1 3v25H6Z"/><path d="M8 21h8M7 45h10M8 15h8" stroke="#1a1b1a" stroke-width="2"/></svg>'
const vehicle = `<svg id="status" viewBox="-70 -70 140 140">
<defs><pattern id="track" width="11" height="6" patternUnits="userSpaceOnUse"><path d="M0 1h11" stroke="#181818" stroke-width="1.5"/></pattern></defs>
<circle r="63" stroke-dasharray="1 7.245" opacity=".7"/>
<path d="M-6-63 0-68 6-63M-6 63 0 68 6 63" stroke-width="1.6"/>
<g id="chassis">
  <path d="M-26-43H26V44H-26Z" fill="#191d1d"/>
  <g id="left-tread"><rect x="-27" y="-45" width="10" height="90"/><rect x="-27" y="-45" width="10" height="90" fill="url(#track)"/></g>
  <g id="right-tread"><rect x="17" y="-45" width="10" height="90"/><rect x="17" y="-45" width="10" height="90" fill="url(#track)"/></g>
  <path id="plate0" d="M-16-43H16V-27H-16Z"/>
  <path id="plate1" d="M2-25H16V22H2Z"/>
  <path id="plate2" d="M-16 25H16V44H-16Z"/>
  <path id="plate3" d="M-16-25H-2V22H-16Z"/>
  <path stroke="#232523" d="M-15 29h30m-30 4h30m-30 4h30m-30 4h30M0 25v19"/>
  <g fill="#16191a" stroke="none"><circle cx="-8" cy="-35" r="4"/><circle cx="8" cy="-35" r="4"/></g>
  <path d="M-10 46v5m20-5v5" stroke-width="5"/>
</g>
<g id="turret" stroke-width="1.4">
  <path d="M-15-19h30l4 6V6q-1 12-19 12T-19 6v-19Z" fill="#303131"/>
  <path d="M-14-20h28v5h-28Zm10-9h8v9h-8Z" fill="#c3bfae"/>
  <path d="M0-29V-59" stroke="#f5b361" stroke-width="4"/>
  <path d="M0-54v-6" stroke="#f4af57" stroke-width="6"/>
  <circle cx="-7" cy="5" r="6"/><circle cx="8" cy="4" r="4"/>
  <path d="M-10 18v5h20v-5"/>
</g></svg>`
const gameHud = `
  <canvas id="hudpaint"></canvas>
  <div id="guards" hidden>
    <div><strong>GUARDS HEAVY // IS-2 (1944)</strong><span>T-34-85 <b id="escort-count"></b></span></div>
    <div class="integrity"><i id="integrity"></i></div>
    <div id="heavy-cycle" hidden><div id="heavy-line" class="bar"><i></i></div><b id="heavy-time"></b></div>
  </div>
  <div id="wave"><span id="wave-label"></span><i></i><span id="district"></span><i></i><span id="remaining"></span></div>
  <div id="announce"><span></span><strong></strong></div>
  <div id="readout"></div><div id="feedback"></div>
  <div id="statusbox">${vehicle}<div><div class="hu-title">TIGER I <b>237</b></div>
    <div id="life"></div><div id="hpbar" class="bar"><i></i></div>
    <div class="hu-sub"><b id="speed"></b> KM/H</div></div>
    <aside id="repair-hint" hidden><b>[Y]</b> 按住抢修装甲</aside>
    <aside id="repair" hidden>
      <div><span><strong>REPAIRING</strong> // 车体抢修中<small>（受穿透/松手将中断）</small></span><b id="repair-time"></b></div>
      <div id="repair-bar" class="bar"><i></i></div>
    </aside>
  </div>
  <div id="arsenal">
    <div id="breach" hidden></div>
    <div id="weapons">
    ${['AP', 'HE'].map((name, j) => `<div id="shell${j}" class="shell">${shell}<div><small>[${j + 1}] ${name}</small><strong></strong></div></div>`).join('')}
    </div>
    <div id="reload" class="hu-title"><b id="ammo-label"></b><span></span></div>
    <div class="bar" id="reloadbar"><i></i></div>
    <div id="mg" class="hu-sub"><span>MG 34</span><div class="bar"><i></i></div></div>
  </div>
  <div id="soot"></div>`

const pos = v3(),
  to = v3()
const ink = '#f1ebdb',
  amber = '#ffb155',
  alert = '#e95438'
const drawLine = (ctx, x, y, x2, y2) => {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}
function triangle(c, x, y, w, h, filled = true) {
  c.beginPath()
  c.moveTo(x, y + h)
  c.lineTo(x - w, y)
  c.lineTo(x + w, y)
  c.closePath()
  if (filled) c.fill()
  else c.stroke()
}
function write(el, s) {
  if (el.textContent !== s) el.textContent = s
}
function bar(id, value, color = ink) {
  const el = $(id).lastElementChild
  el.style.transform = 'scaleX(' + clamp(value) + ')'
  el.style.backgroundColor = color
}
function health(n) {
  return n > 63 ? '#b9b6a9' : n > 32 ? amber : alert
}
const seconds = (n) => (Math.ceil(n * 10 - 1e-8) / 10).toFixed(1) + 's'

export class HUD {
  constructor() {
    $('hud').innerHTML = gameHud
    this.ctx = $('hudpaint').getContext('2d')
    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.reset()
  }
  reset() {
    this.hitTime = this.flash = this.noteTime = this.announceTime = this.refresh = 0
    $('feedback').style.opacity = $('announce').style.opacity = 0
    $('guards').hidden = true
    $('heavy-cycle').hidden = $('repair').hidden = $('repair-hint').hidden = true
    $('wave').hidden = false
    $('film').hidden = true
    $('hud').style.opacity = 1
    $('guards').style.translate = 'none'
  }
  film(t, bars, returnToGame, duration, intro) {
    const film = $('film')
    film.hidden = false
    film.style.setProperty('--bars', Math.max(0, (this.h - this.w / 2.39) / 2) * bars + 'px')
    film.style.setProperty('--sides', Math.max(0, (this.w - this.h * 2.39) / 2) * bars + 'px')
    $('opening').hidden = !intro
    $('prologue').hidden = $('reveal').hidden = intro
    if (intro) {
      const title = clamp((t - 0.17) * 3.5) * clamp((3.49 - t) * 3.1)
      $('opening').style.opacity = title
      $('opening').style.translate = '0 ' + (1 - title) * 7 + 'px'
    } else $('prologue').style.opacity = clamp((t - 0.13) * 4) * clamp((3.05 - t) * 3)
    const reveal = intro ? 0 : clamp((t - 6.53) * 2.7) * clamp((9.75 - t) * 3.2)
    $('reveal').style.opacity = reveal
    $('reveal').style.translate = '0 ' + (1 - reveal) * 10 + 'px'
    $('skip').style.opacity = clamp(t * 3) * clamp((duration - t) * 3) * (1 - returnToGame)
    $('hud').style.opacity = intro ? returnToGame : Math.max(clamp(1 - t * 3), returnToGame)
    $('guards').style.translate = '0 ' + -32 * (1 - returnToGame) + 'px'
  }
  strike(weak) {
    this.weak = weak
    this.hitTime = 0.48
  }
  resize() {
    const c = this.ctx,
      d = Math.min(devicePixelRatio, 1.6)
    this.w = innerWidth
    this.h = innerHeight
    c.canvas.width = this.w * d
    c.canvas.height = this.h * d
    c.setTransform(d, 0, 0, d, 0, 0)
  }
  wave(w) {
    const el = $('announce')
    el.firstElementChild.textContent = 'WAVE  ' + pad(w) + '   /   ' + pad(waveNames.length)
    el.lastElementChild.textContent = waveNames[w - 1]
    this.announceTime = 2.64
  }
  notice(text, danger = false) {
    const el = $('feedback')
    el.textContent = text
    el.style.color = danger ? '#ff886a' : amber
    this.noteTime = 1.38
  }
  damage(unit, attacker, yaw, bounce) {
    this.bounce = bounce
    this.flash = 0.84
    this.angle = Math.atan2(attacker.pos.x - unit.pos.x, unit.pos.z - attacker.pos.z) - yaw
    this.refresh = 0
  }
  timers(player, boss) {
    const active = player.repairing
    $('repair').hidden = !active
    $('repair-hint').hidden = active || player.hp >= player.maxHP * 0.75
    if (active) {
      bar('repair-bar', player.repairElapsed / repairTime, '#c0843c')
      write($('repair-time'), seconds(repairTime - player.repairElapsed))
    }
    if (!boss || boss.dead) return
    const cycle = $('heavy-cycle'),
      locked = boss.warning > 0
    cycle.hidden = !locked && !(boss.ai.fired && boss.reload > 0)
    if (cycle.hidden) return
    const urgent = locked || boss.reload <= 3
    cycle.classList.toggle('urgent', urgent)
    write($('heavy-time'), locked ? '122MM // 锁定' : '122MM RELOAD // ' + seconds(boss.reload))
    bar('heavy-line', locked ? boss.warning : 1 - boss.reload / bossReloadTime, urgent ? '#ed8865' : '#df9f46')
  }
  update(game, dt, scope) {
    const player = game.player,
      c = this.ctx,
      w = this.w,
      h = this.h,
      cam = game.display.camera,
      yaw = game.input.yaw
    this.flash -= dt
    this.hitTime -= dt
    this.noteTime -= dt
    this.announceTime -= dt
    this.refresh -= dt
    this.timers(player, game.boss)
    $('feedback').style.opacity = clamp(this.noteTime * 3)
    $('announce').style.opacity = clamp(this.announceTime * 2)
    if (this.refresh <= 0) {
      this.refresh = 0.056
      const boss = game.boss
      $('guards').hidden = !boss
      $('wave').hidden = !!boss
      if (boss) {
        write($('escort-count'), '× ' + pad(game.remaining - Number(!boss.dead)))
        $('integrity').style.width = (100 * boss.hp) / boss.maxHP + '%'
      }
      write($('wave-label'), 'WAVE ' + pad(game.wave) + ' / ' + pad(waveNames.length))
      write($('district'), district(player.pos.x, player.pos.z))
      write(
        $('remaining'),
        game.breakTime > 0
          ? '增援倒计时  ' + Math.ceil(game.breakTime)
          : '敌军剩余  ' + pad(game.remaining),
      )
      write($('readout'), Math.round(game.range) + ' M')
      $('readout').classList.toggle('scoped', scope)
      write($('speed'), Math.round(Math.abs(player.speed) * 3.6))
      const life = player.hp / player.maxHP
      write($('life'), Math.ceil((100 * player.hp) / player.maxHP) + '%')
      bar('hpbar', life, health(life * 100))
      $('chassis').setAttribute('transform', 'rotate(' + wrap(player.yaw - yaw) * degrees + ')')
      $('turret').setAttribute('transform', 'rotate(' + wrap(player.gunYaw - yaw) * degrees + ')')
      $('left-tread').setAttribute('fill', health(player.tracks[0]))
      $('right-tread').setAttribute('fill', health(player.tracks[1]))
      for (let j = 0; j < 4; j++) $('plate' + j).setAttribute('fill', health(player.armour[j]))
      for (let j = 0; j < 2; j++) {
        const el = $('shell' + j)
        el.classList.toggle('selected', player.shell === j)
        write(el.lastElementChild.lastElementChild, pad(player.ammo[j]))
      }
      write($('ammo-label'), player.shell ? '88 MM   SPRGR.' : '88 MM   PZGR. 39')
      const target = game.view.structure
      $('breach').hidden = !target || target.ruined || !player.ammo[1] || game.range > 140
      write($('breach'), player.shell ? 'HE  ·  楼体可摧毁' : '[2] HE  ·  摧毁楼体')
      write(
        $('reload').lastElementChild,
        player.reload > 0 ? player.reload.toFixed(1) + ' S' : player.ammo[player.shell] ? '就绪' : '空仓',
      )
      bar('reloadbar', 1 - player.reload / reloadTime, amber)
      bar('mg', player.heat, player.overheated ? alert : amber)
      $('soot').style.opacity = clamp((46 - player.hp) / 37) * 0.78
    }
    c.clearRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    if (scope) this.reticle(c, w, h, !!game.boss)
    c.shadowColor = '#050708'
    c.shadowBlur = 3
    c.lineWidth = 1.36
    if (!scope) {
      c.strokeStyle = ink
      c.fillStyle = ink
      for (const s of [-1, 1]) {
        drawLine(c, s * 7, 0, s * 18, 0)
        drawLine(c, 0, s * 7, 0, s * 18)
      }
      c.fillRect(-1, -1, 2, 2)
    }
    pos.copy(game.gunPoint).project(cam)
    const behind = pos.z > 1
    const px = (behind ? Math.sign(wrap(player.gunYaw - yaw)) * 0.92 : clamp(pos.x, -0.92, 0.92)) * w * 0.5
    const py = behind ? 0 : -clamp(pos.y, -0.82, 0.82) * h * 0.5
    c.beginPath()
    c.arc(px, py, scope ? 11 : 15, 0, TAU)
    c.strokeStyle = player.reload > 0 ? '#f2a54dab' : scope ? '#321c0da1' : '#ede7db9c'
    c.stroke()
    if (player.reload > 0) {
      c.lineWidth = 2.49
      c.strokeStyle = amber
      c.beginPath()
      c.arc(px, py, scope ? 11 : 15, -Math.PI * 0.5, TAU * (0.75 - player.reload / reloadTime))
      c.stroke()
    }
    if (this.hitTime > 0) {
      c.save()
      c.globalAlpha = clamp(this.hitTime * 4)
      c.strokeStyle = this.weak ? '#f5e6bb' : '#e27553'
      c.lineWidth = 2.5
      const d = 10 + this.hitTime * 11
      for (const i of [-1, 1]) for (const j of [-1, 1]) drawLine(c, i * d, j * d, i * (d + 7), j * (d + 7))
      c.restore()
    }
    c.translate(0, -h * 0.5)
    this.compass(c, w, yaw, game)
    for (const enemy of game.units) {
      if (enemy.player || enemy.dead) continue
      if (enemy.warning <= 0 && enemy.spotted <= 0) continue
      if (game.world.veils.between(cam.position, to.copy(enemy.pos).setY(2.58))) continue
      to.copy(enemy.pos).setY(2.58).project(cam)
      if (to.z > 1 || Math.abs(to.x) > 1) continue
      const x = (to.x * w) / 2,
        y = ((1 - to.y) * h) / 2
      if (enemy.warning > 0.01 && !(enemy.boss && enemy.ai.breaching)) {
        c.save()
        if (enemy.boss) {
          // Follow the glass on the animated mount, even at full magnification.
          pos.set(0.622, 0.104, -0.717).applyMatrix4(enemy.model.pivot.matrixWorld).project(cam)
          c.translate((pos.x * w) / 2 - x, ((1 - pos.y) * h) / 2 - y)
        }
        const s = 5 + enemy.warning * 13
        const glow = c.createRadialGradient(x, y, 0, x, y, s)
        glow.addColorStop(0, '#fffbe8')
        glow.addColorStop(0.24, enemy.boss ? '#ff3b28e8' : '#ffcd75b8')
        glow.addColorStop(1, enemy.boss ? '#bd1f1300' : '#ff803100')
        c.fillStyle = glow
        c.fillRect(x - s, y - s, s * 2, s * 2)
        c.fillStyle = enemy.boss ? '#ff5940b0' : '#ffdf9c98'
        c.fillRect(x - 1.67 * s, y - 1, 3.34 * s, 1.4)
        c.restore()
      }
      if (enemy.spotted > 0) {
        c.fillStyle = amber
        triangle(c, x, y - 31, 5, 7)
        if (enemy.spotted > 0.27) {
          c.font = '600 14px "Barlow Condensed"'
          c.textAlign = 'center'
          c.fillText(enemy.label, x, y - 45)
          c.fillRect(x - 21, y - 40, (42 * enemy.hp) / enemy.maxHP, 2)
        }
      }
    }
    if (this.flash > 0) {
      c.translate(0, h * 0.5)
      c.scale(w / 2, h / 2)
      c.rotate(this.angle)
      c.shadowBlur = 0
      const g = c.createRadialGradient(0, -1.1, 0.071, 0, -1.108, 0.886)
      g.addColorStop(0, this.bounce ? '#f5933c' : '#9e200b')
      g.addColorStop(1, 'rgba(72,12,4,0)')
      c.globalAlpha = clamp(this.flash * 1.4)
      c.fillStyle = g
      c.fillRect(-2, -2, 4, 4)
      c.lineWidth = 0.015
      c.strokeStyle = this.bounce ? amber : alert
      c.beginPath()
      c.arc(0, 0, 0.841, -1.89, -1.25)
      c.stroke()
    }
    c.restore()
  }
  compass(c, w, yaw, game) {
    const span = Math.min(348, w * 0.347),
      scale = span / 61,
      angle = yaw * degrees
    c.save()
    c.translate(0, 42)
    c.lineWidth = 1
    c.textAlign = 'center'
    for (let i = Math.floor((angle - 61) / 5) * 5; i <= angle + 61; i += 5) {
      const x = (i - angle) * scale,
        a = ((i % 360) + 360) % 360
      c.globalAlpha = clamp((span - Math.abs(x)) * 0.034)
      c.strokeStyle = '#ebe6d4c6'
      drawLine(c, x, 0, x, a % 15 === 0 ? 9 : 4)
      if (a % 15) continue
      c.font = a % 90 ? '500 11px "JetBrains Mono"' : '700 16px "Barlow Condensed"'
      c.fillStyle = ink
      c.fillText(a % 90 ? String(a) : ['N', 'E', 'S', 'W'][a / 90], x, -7)
    }
    c.globalAlpha = 1
    c.fillStyle = ink
    triangle(c, 0, 14, 4, -5)
    const labels = (this.labels ??= [])
    labels.length = 0
    for (const enemy of game.units) {
      if (enemy.player || enemy.dead) continue
      const diff = wrap(Math.atan2(enemy.pos.x - game.player.pos.x, game.player.pos.z - enemy.pos.z) - yaw)
      const x = clamp(diff * degrees * scale, -span, span)
      c.fillStyle = enemy.warning > 0.47 || enemy.boss ? alert : amber
      triangle(c, x, 12, enemy.boss ? 8 : enemy.elite ? 6 : 4.7, 7.6)
      const off = Math.abs(x) >= span,
        d = game.player.pos.distanceTo(enemy.pos)
      if (off) {
        const s = Math.sign(x)
        c.beginPath()
        c.moveTo(x + s * 13, 15)
        c.lineTo(x + s * 5.8, 10)
        c.lineTo(x + s * 5.8, 20)
        c.fill()
      }
      if (d > 48 || off) {
        const lx = off ? x - Math.sign(x) * 9 : x
        let row = 0
        while (
          row < 2 &&
          labels.some((prev, i) => i % 2 === 0 && Math.abs(lx - prev) < 46 && labels[i + 1] === row)
        )
          row++
        if (row < 2) {
          labels.push(lx, row)
          c.font = '500 10px "JetBrains Mono"'
          c.fillText(Math.round(d) + ' M', lx, 31 + row * 12)
        }
      }
    }
    c.restore()
  }
  reticle(c, w, h, guards) {
    const radius = Math.min(w * 0.49, h * 0.48),
      line = '#19150feb'
    const lens = c.createRadialGradient(0, 0, radius * 0.51, 0, 0, radius * 1.053)
    lens.addColorStop(0, '#1e180500')
    lens.addColorStop(0.746, '#09090442')
    lens.addColorStop(0.937, '#0708049d')
    lens.addColorStop(1, '#050606fb')
    c.fillStyle = lens
    c.fillRect(-w / 2, -h / 2, w, h)
    c.beginPath()
    c.arc(0, 0, radius, 0, TAU)
    c.strokeStyle = '#10100ee6'
    c.lineWidth = 3
    c.stroke()
    c.fillStyle = c.strokeStyle = line
    c.lineWidth = 1.46
    const step = radius * 0.107
    for (let i = -3; i <= 3; i++) {
      const x = step * i,
        y = i ? step * 0.41 : 0
      triangle(c, x, y, i ? 0.159 * step : 0.256 * step, i ? 0.307 * step : 0.68 * step)
    }
    for (const s of [-1, 1]) {
      drawLine(c, s * radius * 0.363, step * 0.42, s * radius, step * 0.42)
      for (let j = 0; j < 17; j++) {
        const x = s * (0.378 + j * 0.032) * radius
        drawLine(c, x, step * 0.42, x, step * (j % 5 ? 0.274 : 0.082))
      }
    }
    drawLine(c, 0, step * 0.697, 0, radius)
    c.textAlign = 'left'
    c.font = '500 11px "JetBrains Mono"'
    for (let j = 1; j <= 8; j++) {
      const y = step * (1.03 + j * 0.428)
      const len = step * (j % 2 ? 0.187 : 0.376)
      drawLine(c, -len, y, len, y)
      if (j % 2 === 0) c.fillText(String(j), len + 5, y + 4)
    }
    c.textAlign = 'center'
    if (!guards) c.fillText('TZF 9b', 0, radius * -0.674)
  }
}
