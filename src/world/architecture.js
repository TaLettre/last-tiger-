import * as T from 'three'
import { Batch } from '../assets/geometry.js'
import { canvas, texture, noise } from '../assets/textures.js'
import { neighborhoods } from './ruins.js'
import { patina } from './patina.js'
import { random, v3, TAU } from '../core/math.js'

function masonry(m) {
  const r = random(503)
  const c = canvas(768, 768),
    b = canvas(768, 768)
  c.fillStyle = '#72645a'
  c.fillRect(0, 0, 768, 768)
  b.fillStyle = '#252525'
  b.fillRect(0, 0, 768, 768)
  for (let i = 0; i < 31; i++)
    for (let j = -1; j < 16; j++) {
      const x = (j + (i % 2) * 0.5) * 54,
        y = i * 25
      c.fillStyle = 'hsl(' + r(7, 26) + ' ' + r(18, 38) + '% ' + r(19, 43) + '%)'
      c.fillRect(x, y, 52, 23)
      b.fillStyle = 'hsl(0 0% ' + r(50, 73) + '%)'
      b.fillRect(x, y, 52, 23)
    }
  const n = noise(8, 254),
    f = noise(64, 6)
  const data = c.getImageData(0, 0, 768, 768),
    height = b.getImageData(0, 0, 768, 768)
  for (let y = 0, i = 0; y < 768; y++)
    for (let x = 0; x < 768; x++, i += 4) {
      const u = x / 768,
        v = y / 768,
        g = n(u, v),
        a = f(u, v),
        s = r(-1, 1)
      const char = Math.max(0, 1 - Math.abs(0.5 - u) * 3) * Math.max(0, 1 - v * 4)
      const l = (0.47 + g * 0.73 + a * 0.29 + s * 0.126 - char * 0.8) * (0.77 + f(u, v / 5) * 0.34)
      const plaster = g + a * 0.32 + s * 0.14 > 0.52
      for (let j = 0; j < 3; j++) {
        data.data[i + j] = (plaster ? 157 - j * 10 : data.data[i + j]) * l
        height.data[i + j] = plaster ? 212 + a * 27 + s * 15 : height.data[i + j]
      }
    }
  c.putImageData(data, 0, 0)
  b.putImageData(height, 0, 0)
  // Rain streaks, broken plaster, blast scars and soot deposits.
  for (let j = 0; j < 95; j++) {
    c.fillStyle = 'rgba(21,18,15,' + r(0.04, 0.24) + ')'
    c.fillRect(r(0, 768), r(0, 768), r(1, 6), r(18, 240))
  }
  for (let j = 0; j < 16; j++) {
    let x = r(0, 768),
      y = r(0, 768)
    c.beginPath()
    c.moveTo(x, y)
    for (let k = 0; k < 9; k++) {
      x += r(-21, 18)
      y += r(-5, 24)
      c.lineTo(x, y)
    }
    c.strokeStyle = '#1d1a16af'
    c.lineWidth = r(0.75, 3)
    c.stroke()
  }
  m.facade = new T.MeshStandardMaterial({
    map: texture(c),
    bumpMap: texture(b, false),
    bumpScale: 0.045,
    roughness: 0.98,
  })
  const win = canvas(256, 384)
  win.fillStyle = '#151617'
  win.fillRect(0, 0, 256, 384)
  for (let j = 0; j < 6; j++) {
    const x = 5 + (j % 2) * 125,
      y = 4 + Math.floor(j / 2) * 125
    win.fillStyle = r() < 0.5 ? '#232323' : '#17191a'
    win.fillRect(x, y, 120, 120)
    win.fillStyle = '#4a5254'
    win.beginPath()
    win.moveTo(x, y)
    win.lineTo(x + 118, y)
    for (let k = 6; k >= 0; k--) win.lineTo(x + 19 * k, y + r(2, 74))
    win.fill()
    win.strokeStyle = '#403831'
    win.lineWidth = 5
    win.strokeRect(x, y, 120, 120)
  }
  m.window = new T.MeshBasicMaterial({ map: texture(win) })
  const ember = canvas(256, 384)
  ember.drawImage(win.canvas, 0, 0)
  const grad = ember.createRadialGradient(141, 391, 0, 141, 391, 385)
  grad.addColorStop(0, '#ffcc59')
  grad.addColorStop(0.4, '#e94809')
  grad.addColorStop(1, '#20040050')
  ember.fillStyle = grad
  ember.fillRect(0, 0, 256, 384)
  for (let j = 0; j < 18; j++) {
    ember.fillStyle = '#10050091'
    ember.fillRect(r(0, 256), 0, r(1, 8), r(100, 350))
  }
  m.litWindow = new T.MeshBasicMaterial({ map: texture(ember), color: new T.Color(2.6, 1.47, 1.1) })
}

export function buildings(world) {
  masonry(world.m)
  patina(world.m)
  neighborhoods(world)
}

export function monuments(world) {
  const { scene, m, r } = world,
    b = new Batch(true)
  // Broken colonnade with fluted columns.
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const h = i === 1 ? 3.35 : i === -2 ? 1.81 : 7.83
      const x = s * 16.4,
        z = 5 * i
      world.addBox(x, z, 2.1, 2.1, h + 1, 'pillar')
      b.box(m.stone, x, 0.43, z, 2.26, 0.86, 2.26)
      b.cyl(m.stone, x, 0.96, z, 1.011, 0.33, 'y', 16)
      b.cyl(m.stone, x, h / 2 + 1.09, z, 0.745, h, 'y', 20)
      for (let j = 0; j < 12; j++)
        b.cyl(
          m.stone,
          x + Math.sin((j * TAU) / 12) * 0.724,
          h / 2 + 1.08,
          z + Math.cos((j * TAU) / 12) * 0.724,
          0.096,
          h,
          'y',
          6,
        )
      if (h > 6) {
        b.cyl(m.stone, x, 9, z, 0.96, 0.424, 'y', 16)
        b.box(m.stone, x, 9.38, z, 2.084, 0.46, 2.084)
        b.box(m.stone, x, 10.33, z, 1.84, 1.46, i === 2 ? 2.53 : 5)
        b.box(m.stone, x, 11.127, z, 2.24, 0.183, i === 2 ? 2.64 : 5)
      }
    }
    b.cyl(m.stone, s * 19.5, 0.82, 6, 0.8, 6, 'z', 16)
    world.addBox(s * 19.5, 6, 1.6, 6, 1.6, 'pillar')
  }
  // Bombed clock tower. Open belfry, cornices and the surviving half of the spire.
  for (const [x, z, scale] of [
    [21, -20, 1],
    [-228, -237, 0.79],
    [236, 268, 0.83],
  ]) {
    world.addBox(x, z, 8.95, 8.95, 25, 'tower')
    world.addBox(x, z, 8.96, 8.96, 32, 'tower', 30.63)
    for (let j = 0; j < 5; j++) {
      b.box(m.facade, x, 2.5 + j * 5, z, 8.95, 5, 8.95, 0, 0, 0, 0x968777)
      b.box(m.stone, x, 4.835 + j * 5, z, 9.42, 0.414, 9.42)
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4,
        dx = Math.sin(a),
        dz = Math.cos(a)
      for (let j = -1; j <= 1; j++)
        b.box(
          m.black,
          x + dx * 4.486 + dz * j * 2.11,
          14,
          z + dz * 4.486 - dx * j * 2.11,
          1.01,
          6,
          0.04,
          0,
          a,
        )
      const axis = i % 2 ? 'x' : 'z'
      b.cyl(m.tracks, x + dx * 4.52, 22.26, z + dz * 4.52, 2.039, 0.21, axis, 32)
      b.cyl(m.stone, x + dx * 4.655, 22.26, z + dz * 4.655, 1.765, 0.076, axis, 32)
      for (let t = 0; t < 12; t++) {
        const u = (t * TAU) / 12
        b.box(
          m.black,
          x + dx * 4.728 + dz * Math.sin(u) * 1.464,
          22.26 + Math.cos(u) * 1.464,
          z + dz * 4.728 - dx * Math.sin(u) * 1.464,
          0.102,
          0.32,
          0.059,
          0,
          a,
          -u,
        )
      }
      for (const t of [1.92, -0.3])
        b.box(
          m.black,
          x + dx * 4.755 + dz * Math.sin(t) * 0.61,
          22.26 + Math.cos(t) * 0.61,
          z + dz * 4.755 - dx * Math.sin(t) * 0.61,
          0.141,
          1.36,
          0.064,
          0,
          a,
          -t,
        )
      for (const s of [-1, 1])
        b.box(
          m.facade,
          x + dx * 3.375 + dz * s * 2.931,
          28,
          z + dz * 3.375 - dx * s * 2.931,
          2.077,
          6.3,
          1.374,
          0,
          a,
        )
    }
    b.box(m.stone, x, 31.134, z, 8.962, 0.997, 8.962)
    b.cyl(m.tracks, x, 33, z, 6.03, 3.27, 'y', 8, 0x887972, 0.62)
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10
      b.beam(
        m.tracks,
        v3(x + 3.32 * Math.sin(a), 34, z + 3.32 * Math.cos(a)),
        v3(x + Math.sin(a) * 0.818, 34 + r(3, 13) * scale, z + Math.cos(a) * 0.818),
        0.191,
      )
    }
    b.cyl(m.tracks, x, 38.21, z, 3.33, 8.31, 'y', 8, 0x847973, 0.28)
  }
  b.build(scene)
}
