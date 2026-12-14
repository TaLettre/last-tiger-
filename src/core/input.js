import { clamp, wrap } from './math.js'
const $ = (id) => document.getElementById(id)
const controls = [
  ['前进 / 倒车', 'W', 'S'],
  ['车体转向', 'A', 'D'],
  ['移动准星', '移动鼠标'],
  ['主炮射击', '鼠标左键'],
  ['切换瞄准镜', '右键', 'Shift'],
  ['穿甲弹 / 高爆弹', '1', '2'],
  ['同轴机枪', 'Space'],
  ['停车抢修 / 每 3 秒恢复 25%', '按住 Y'],
  ['暂停 / 继续', 'Esc', 'P'],
  ['切换声音 / 全屏', 'M', 'F'],
]
export class Input {
  constructor(game) {
    this.game = game
    this.canvas = $('game')
    this.keys = new Set()
    this.release()
    this.reset()
    $('keys').innerHTML = controls
      .map(
        ([name, ...keys]) =>
          '<div class="row"><span>' +
          name +
          '</span><div>' +
          keys.map((k) => '<kbd>' + k + '</kbd>').join('') +
          '</div></div>',
      )
      .join('')
    document.addEventListener('contextmenu', (e) => e.preventDefault())
    document.addEventListener('pointerdown', () => game.audio.unlock(), { capture: true })
    document.addEventListener('keydown', (e) => {
      if (['Tab', 'F5', 'F11', 'F12'].includes(e.code) || e.altKey || e.ctrlKey || e.metaKey) return
      game.audio.unlock()
      if (e.code === 'KeyM' && !e.repeat) this.sound()
      if (e.code === 'KeyF' && !e.repeat) this.fullscreen()
      if (game.state === 'cinematic') {
        e.preventDefault()
        if (!e.repeat && (e.code === 'Space' || e.code === 'Escape')) {
          if (e.code === 'Escape') this.skipEscape()
          else game.director.complete()
        }
        return
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat && (e.code !== 'Escape' || performance.now() >= this.ignoreUnlockUntil)) this.escape()
        return
      }
      if (game.state !== 'play') return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Space' && game.player.repairing) return
      this.keys.add(e.code)
      if (this.driving && this.keys.has('KeyY')) this.cancelRepair()
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.zoom()
      if (e.code === 'Digit1' || e.code === 'Digit2') {
        game.player.shell = e.code === 'Digit1' ? 0 : 1
        game.audio.click()
      }
    })
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      if (e.code === 'KeyY') this.cancelRepair()
    })
    document.addEventListener('mousemove', (e) => {
      if (game.state !== 'play') return
      const speed = this.scope ? 0.00062 : 0.00247
      if (Math.abs(e.movementX) > 590 || Math.abs(e.movementY) > 465) return
      this.yaw = wrap(this.yaw + e.movementX * speed)
      this.pitch = clamp(this.pitch - e.movementY * speed, -0.497, 0.347)
    })
    this.canvas.addEventListener('mousedown', (e) => {
      if (game.state !== 'play') return
      e.preventDefault()
      if (!document.pointerLockElement) this.lock()
      if (e.button === 2) this.zoom()
      if (e.button === 0 && !game.player.repairing) {
        this.trigger = this.clicked = true
      }
    })
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.trigger = false
    })
    window.addEventListener('blur', () => this.blur())
    window.addEventListener('focus', () => {
      if (!this.filmBlurred) return
      this.filmBlurred = false
      game.last = performance.now()
      if (game.state === 'cinematic') game.audio.pause(false)
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.blur()
    })
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas
      if (!locked && this.locked) {
        // Chromium may consume Escape itself and only report lock loss.
        if (game.state === 'cinematic' && document.hasFocus()) this.skipEscape()
        else if (game.state === 'play' && performance.now() > this.ignoreUnlockUntil) game.pause()
      }
      this.locked = locked
    })
    $('deploy').onclick = () => game.start()
    $('guide').onclick = () => {
      game.audio.click()
      game.state = 'guide'
      game.screen()
    }
    $('back').onclick = () => this.escape()
    $('retry').onclick = () => game.start(false)
    $('home').onclick = () => game.home()
    $('resume').onclick = () => game.resume()
    $('sound').onclick = () => this.sound()
    $('screen').onclick = () => this.fullscreen()
  }
  reset() {
    this.release()
    this.filmBlurred = false
    this.ignoreUnlockUntil = 0
    this.scope = false
    this.yaw = 0
    this.pitch = -0.074
  }
  release() {
    this.cancelRepair()
    this.keys.clear()
    this.clicked = this.trigger = false
  }
  cancelRepair(hit = false) {
    // Consume this hold. Key repeats cannot restart a cancelled cycle.
    this.keys.delete('KeyY')
    this.game.player.stopRepair(this.game.audio, hit)
  }
  get driving() {
    return this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD')
  }
  zoom() {
    this.scope = !this.scope
    this.game.audio.click()
  }
  lock() {
    this.canvas.focus({ preventScroll: true })
    try {
      const promise = this.canvas.requestPointerLock?.()
      promise?.catch(() => {
        this.locked = false
      })
    } catch {
      this.locked = false
    }
  }
  blur() {
    this.release()
    if (this.game.state === 'cinematic' && !document.hasFocus()) {
      this.filmBlurred = true
      this.game.audio.pause(true)
    }
    if (this.game.state === 'play') this.game.pause()
  }
  skipEscape() {
    this.ignoreUnlockUntil = performance.now() + 300
    this.game.director.complete()
  }
  escape() {
    const g = this.game
    if (g.state === 'cinematic') return this.skipEscape()
    if (g.state === 'guide') {
      g.state = 'title'
      g.screen()
      g.audio.click()
    } else if (g.state === 'play') g.pause()
    else if (g.state === 'pause' && performance.now() - g.pausedAt > 320) g.resume()
  }
  sound() {
    const a = this.game.audio
    a.mute(a.enabled)
    $('sound').setAttribute('aria-pressed', a.enabled)
    $('sound').setAttribute('aria-label', a.enabled ? '关闭声音' : '开启声音')
    if (a.enabled) a.click()
  }
  async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      $('screen').title = '当前浏览器不支持全屏'
    }
  }
  get forward() {
    return Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'))
  }
  get steering() {
    return Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'))
  }
}
