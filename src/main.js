import './ui/menu.css'
import { identity } from './ui/identity.js'
import { Game } from './core/game.js'

identity()
async function start() {
  try {
    await document.fonts.load('700 32px Oswald')
    new Game()
  } catch (error) {
    document.getElementById('loading').textContent = '无法启动，请确认浏览器已启用 WebGL 2'
    console.error(error)
  }
}
start()
