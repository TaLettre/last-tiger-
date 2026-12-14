import * as T from 'three'
import { clamp, random, TAU } from '../core/math.js'

export function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d', { willReadFrequently: true })
}
export function texture(ctx, color = true, repeat = 1) {
  const tex = new T.CanvasTexture(ctx.canvas)
  if (color) tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.anisotropy = 4
  return tex
}
// Tileable noise octaves. Edge texels interpolate across the seam.
export function noise(n, seed) {
  const r = random(seed),
    a = new Float32Array(n * n)
  for (let i = 0; i < a.length; i++) a[i] = r()
  return (u, v) => {
    u *= n
    v *= n
    const i = Math.floor(u),
      j = Math.floor(v)
    let x = u - i,
      y = v - j
    x *= x * (3 - 2 * x)
    y *= y * (3 - 2 * y)
    const x0 = i & (n - 1),
      x1 = (i + 1) & (n - 1),
      y0 = (j & (n - 1)) * n,
      y1 = ((j + 1) & (n - 1)) * n
    return (a[y0 + x0] * (1 - x) + a[y0 + x1] * x) * (1 - y) + (a[y1 + x0] * (1 - x) + a[y1 + x1] * x) * y
  }
}
const n4 = noise(4, 362),
  n16 = noise(16, 244),
  n64 = noise(64, 188),
  n256 = noise(256, 361)
const frac = (x) => x - Math.floor(x)

function surface(type, size = 512, repeat = 1) {
  const r = random(8472)
  const c = canvas(size),
    b = canvas(size),
    p = canvas(size)
  const col = c.createImageData(size, size),
    height = b.createImageData(size, size),
    props = p.createImageData(size, size)
  const road = type === 'road',
    brick = type === 'brick',
    stone = type === 'stone',
    wood = type === 'wood'
  const metal = type === 'steel',
    tracks = type === 'tracks',
    guards = type === 'guards' || type === 'chalk',
    olive = type === 'olive' || guards
  const zimm = type === 'zimmerit',
    soot = type === 'soot',
    mud = type === 'mud'
  const ochre=type==='ochre'
  const armor = olive || type === 'sand' || zimm || mud || ochre
  const sand = [167, 144, 99],
    green = guards ? [87, 100, 63] : [92, 95, 60],
    lime = [223, 216, 191],
    oxide = [110, 61, 39],
    iron = [153, 149, 137]
  const plaster = [143, 133, 116],
    mortar = [69, 60, 53],
    red = [139, 76, 55],
    gravel = [98, 95, 88]
  const timber = [146, 106, 62],
    steel = [58, 54, 47],
    rubber = [51, 48, 43],
    dirt = [115, 92, 68]
  const cam1 = [87, 91, 58],
    cam2 = [109, 72, 46]
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i += 4) {
      const u = x / size,
        v = y / size
      const a = n4(u, v),
        d = n16(u, v),
        f = n64(u, v),
        g = n256(u, v),
        grit = r(-0.5, 0.5)
      const wear = (f - 0.5) * 0.55 + (g - 0.5) * 0.6 + grit * 0.55
      let base = plaster,
        h = 0.5,
        rough = 0.9,
        met = 0.015
      let light = (a - 0.5) * 0.29 + (d - 0.5) * 0.31 + wear * 0.46 + 1
      if (road || brick) {
        const rows = road ? 44 : 22,
          cols = road ? 32 : 10
        let yy = v * rows + (f - 0.5) * 0.075 + (g - 0.5) * 0.05
        let xx = u * cols + (Math.floor(yy) & 1) * 0.5 + (d - 0.5) * 0.08 + (g - 0.5) * 0.05
        const joint = Math.min(frac(xx), 1 - frac(xx), frac(yy), 1 - frac(yy))
        const id = n256(Math.floor(xx) / 256, Math.floor(yy) / 256)
        const face = clamp((joint + grit * 0.035 - 0.009) * 13)
        h = face * (0.6 + id * 0.14) + wear * 0.25
        base = road ? gravel : red
        light *= 0.55 + face * (0.1 + id * 0.58)
        if (brick && face < 0.22) {
          base = mortar
          light += 0.39
        }
        if (road) {
          const tar = clamp((n4(u+.43,v+.19)+.211*d+.09*f+.11*wear-.829)*26)
          light=light*(1-tar)+tar*(.54+.23*f+grit*.26)
          h=h*(1-tar)+tar*(.62+.061*wear)
          const wet = clamp((0.544 - a * 0.72 - d * 0.28 + wear * 0.08) * 10)
          rough = 0.94 - wet * 0.805
          met = wet * 0.26
          light = light * (1 - 0.33 * wet) + grit * 0.2
          h = h * (1 - 0.64 * wet) + wet * 0.23
        }
      } else if (stone) {
        h = 0.4 + wear * 0.45
        light *= 0.84 + d * 0.27 + grit * 0.15
        if (d + a * 0.52 + wear * 0.46 < 0.41) {
          base = mortar
          h -= 0.26
        }
        if (n64(u, v * 0.25) + n256(u, v * 0.25) < 0.46) light *= 0.65
      } else if (wood) {
        base = timber
        const grain = n64(u * 2 + 0.03 * a, v / 5)
        light *= 0.55 + grain * 0.75
        h = 0.35 + grain * 0.4
        if (frac(8 * u) < 0.025) {
          light *= 0.4
          h = 0.1
        }
      } else if (armor) {
        base = olive ? green : sand
        const blobs = n4(u + 0.086 * d + 0.022 * f, v + 0.077 * d)
        if (!olive && !ochre) {
          if (blobs < 0.315) base = cam1
          if (blobs > 0.736) base = cam2
          if ((f > 0.85 && g > 0.58) || (f < 0.14 && g < 0.48)) base = base === sand ? cam1 : sand
        }
        const edge = Math.min(u, v, 1 - u, 1 - v)
        // Large areas of faded paint, warm dust and vertical rain marks.
        const rust = n64(u*1.26,v*.13+0.16) * .58 + d*.23 + f*.19
        light = 1 + (a-.5)*.27 + (d-.5)*.232 + wear*.274
        light *= 1-.28*clamp((.305-rust)*6.9)
        if(ochre)light *= .908
        const chip = wear*.81 + (0.5 - d) * 0.32 + clamp(0.024 - edge) * 22
        const streak = n64(u, v * 0.21) + n256(u, v * 0.26)
        met = 0.185
        rough = 0.68 + wear * 0.25
        h = 0.52 + wear * 0.12
        light *= 1 - 0.25 * clamp((0.51 - streak) * 4)
        if (zimm) {
          const groove = frac(v * 36 + 0.2 * f + 0.23 * d + Math.floor(u * 23) * 0.42 + 0.058 * grit)
          const ridge = clamp(Math.sin(groove * Math.PI) * 1.65) * clamp(frac(u * 23 + 0.043 * f) * 22)
          h += ridge * 0.34 - 0.25
          light *= 0.755 + ridge * 0.288
        }
        if (chip > 0.48) {
          base = oxide
          h = 0.24
          rough = 0.87
        }
        if (chip > 0.66 || edge < 0.0025) {
          base = iron
          met = 0.84
          h = 0.21
          rough = 0.33
        }
        if (guards) {
          h += wear * 0.22
          if (type === 'chalk' && base === green && chip < 0.32 && rust > 0.21) {
            base = lime
            light *= 0.93 + grit * 0.13
            rough = 0.89
            met = 0.03
          }
        }
        if ((mud || guards) && v > (guards ? 0.74 : 0.53) + (d * 0.23 + wear * 0.42)) {
          base = dirt
          h += wear * 0.33
          met = 0.035
          rough = 0.96
          light *= 0.82
        }
        if (a * 0.45 + f * 0.35 + g * 0.2 + grit * 0.25 < 0.24) light *= 0.56
      } else {
        base = metal ? steel : rubber
        met = metal ? 0.78 : 0.44
        rough = metal ? 0.45 : 0.79
        if (tracks && wear + a * 0.55 > 0.43) {
          base = dirt
          met = 0.1
        }
        if (wear > 0.49) {
          base = iron
          met = 0.9
          rough = 0.38
        }
        if (soot) light *= 0.22 + 0.75 * v
        h += wear * 0.4
      }
      col.data[i] = base[0] * light
      col.data[i + 1] = base[1] * light
      col.data[i + 2] = base[2] * light
      height.data[i] = height.data[i + 1] = height.data[i + 2] = 255 * clamp(h)
      props.data[i] = 255
      props.data[i + 1] = rough * 255
      props.data[i + 2] = met * 255
      col.data[i + 3] = props.data[i + 3] = height.data[i + 3] = 255
    }
  c.putImageData(col, 0, 0)
  b.putImageData(height, 0, 0)
  p.putImageData(props, 0, 0)
  if(road)for(let i=0;i<17;i++){
    let x=r(0,size),y=r(0,size),a=r(0,TAU)
    for(let j=0;j<21;j++){
      a+=r(-.79,.79)
      const dx=Math.cos(a)*r(5,19),dy=Math.sin(a)*r(5,19)
      for(const ctx of [c,b]){
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(x+dx,y+dy)
        ctx.strokeStyle=ctx===b?'#242424':'#1a1715c9'
        ctx.lineWidth=3.4-j*.142
        ctx.stroke()
      }
      x+=dx
      y+=dy
    }
  }
  // independent grooves that cross the camouflage layers
  if (armor || metal || tracks || stone || road) {
    for (let j = 0; j < (stone ? 70 : armor ? 290 : 540); j++) {
      const x = r(0, size),
        y = r(0, size)
      const dx = r(-26, 26),
        dy = r(-18, 18),
        w = r(0.35, 1.7)
      for (const ctx of [c, b, p]) {
        ctx.lineWidth = w
        ctx.strokeStyle =
          ctx === b ? '#4f4f4f' : ctx === p ? '#ff6edc' : r() < 0.65 ? '#1a130e80' : '#f2e5c17c'
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + dx * 0.4, y + dy * 0.5)
        ctx.lineTo(x + dx, y + dy)
        ctx.stroke()
      }
    }
  }
  const orm = texture(p, false, repeat)
  return new T.MeshStandardMaterial({
    map: texture(c, true, repeat),
    bumpMap: texture(b, false, repeat),
    bumpScale: road ? 0.032 : brick || stone ? 0.022 : zimm ? 0.017 : 0.008,
    roughnessMap: orm,
    metalnessMap: orm,
    metalness: 1,
    roughness: 1,
  })
}

export function decal(kind, mark = '318') {
  const c = canvas(512, 256),
    r = random(29)
  c.fillStyle = '#ede4cb'
  c.strokeStyle = '#f2ead7'
  if (kind === 'number') {
    c.font = '700 242px Oswald'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.scale(1.27, 1)
    c.lineWidth = 16
    c.strokeText('237', 201, 112)
    c.fillStyle = '#8d2b21'
    c.fillText('237', 201, 112)
  } else if (kind === 'cross') {
    c.fillRect(6, 82, 500, 92)
    c.fillRect(164, 3, 184, 250)
    c.fillStyle = '#151513'
    c.fillRect(6, 98, 500, 60)
    c.fillRect(196, 3, 120, 250)
  } else if (kind === 'guards') {
    c.font = '700 196px Oswald'
    c.fillText(mark, 218, 204, 283)
    c.fillStyle = '#b42b1c'
    c.lineWidth = 4
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10, l = i % 2 ? 0.42 : 1
      c.lineTo(107 + 99 * Math.sin(a) * l, 132 - 99 * Math.cos(a) * l)
    }
    c.closePath()
    c.stroke()
    c.fill()
  } else if (kind === 'star') {
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10,
        l = i % 2 ? 0.42 : 1
      c.lineTo(256 + 244 * Math.sin(a) * l, 128 - 122 * Math.cos(a) * l)
    }
    c.fill()
  } else {
    c.fillStyle = '#282420'
    c.fillRect(0, 0, 512, 256)
    c.font = 'bold 82px Oswald'
    c.fillStyle = '#d2bd92'
    c.textAlign = 'center'
    c.fillText('12   MITTE', 256, 161)
  }
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 3300; i++) {
    c.globalAlpha = r(0.1, 0.95)
    c.fillRect(r(0, 512), r(0, 256), r(1, 7), r(1, 3))
  }
  for (let i = 0; i < 60; i++) {
    c.rotate(0.03)
    c.fillRect(r(-60, 512), r(-220, 256), r(5, 64), 1.6)
  }
  return new T.MeshStandardMaterial({
    map: texture(c),
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
}

export function radial(dark = false) {
  const c = canvas(256),
    g = c.createRadialGradient(128, 128, 0, 128, 128, 128),
    color = dark ? '0,0,0' : '255,255,255'
  for (const [p, v] of [
    [0, 1],
    [0.3, 0.74],
    [0.62, 0.3],
    [1, 0],
  ])
    g.addColorStop(p, 'rgba(' + color + ',' + v + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  return texture(c)
}
function waxedFabric(){
  const ctx=canvas(256), r=random(123)
  ctx.fillStyle='#8b805e'
  ctx.fillRect(0,0,256,256)
  for(let i=0;i<256;i++){
    ctx.fillStyle='rgba(38,29,18,'+r(.03,.23)+')'
    ctx.fillRect(i,0,1,256)
    ctx.fillStyle='rgba(214,192,131,'+r(.04,.26)+')'
    ctx.fillRect(0,i,256,1)
  }
  for(let i=0;i<2900;i++){
    ctx.fillStyle='rgba(55,41,25,'+r(.02,.18)+')'
    ctx.fillRect(r(0,256),r(0,256),r(1,4),r(1,3))
  }
  const map=texture(ctx)
  return new T.MeshStandardMaterial({map,roughness:.98,bumpMap:map,bumpScale:.0019})
}
export function materials() {
  const m = {}
  for (const k of [
    'sand',
    'ochre',
    'zimmerit',
    'mud',
    'olive',
    'steel',
    'tracks',
    'soot',
    'wood',
    'brick',
    'stone',
    'road',
  ])
    m[k] = surface(
      k,
      k === 'road' || k === 'zimmerit' || k === 'sand' || k === 'olive' ? 1024 : k === 'steel' || k === 'tracks' || k === 'wood' || k === 'soot' ? 256 : 512,
      k === 'road' ? 31 : 1,
    )
  for (const k of ['number', 'cross', 'star', 'tram']) m[k] = decal(k)
  for (const k of ['guards', 'chalk']) {
    m[k] = surface(k, k === 'guards' ? 768 : 384)
    m[k].userData.coating = true
  }
  m.insignia = decal('guards')
  m.guardNumbers = [m.insignia, decal('guards', '327'), decal('guards', '341')]
  for (const k of ['sand','olive','zimmerit','mud']) m[k].userData.coating=true
  m.fabric=waxedFabric()
  m.rubber = m.tracks.clone()
  m.rubber.color.setHex(0xa99e8d)
  m.rubber.roughness=1
  m.rubber.metalness=.04
  m.rubber.bumpScale=.003
  m.black = new T.MeshStandardMaterial({ color: 0x191916, roughness: 0.71 })
  m.silver = new T.MeshStandardMaterial({ color: 0x98978a, metalness: 0.86, roughness: 0.34 })
  m.glass = new T.MeshStandardMaterial({ color: 0x263235, metalness: 0.81, roughness: 0.19 })
  m.solid = new T.MeshStandardMaterial({ roughness: 0.88 })
  m.unlit = new T.MeshBasicMaterial()
  m.glow = radial()
  m.shade = new T.MeshBasicMaterial({
    map: radial(true),
    transparent: true,
    depthWrite: false,
    opacity: 0.91,
  })
  return m
}
