import * as T from 'three'
import { canvas, noise, texture } from '../assets/textures.js'
import { clamp, random } from '../core/math.js'

// Continuous masonry across adjacent pieces. Project at a fixed physical
// scale so a narrow reveal and a long lintel share the same mortar courses.
export function masonryUV(mat, span) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
        vec2 masonryCoord=n.y>.75 ? p.xz : vec2(n.x>.65?p.z:p.x,p.y);
        vMapUv=masonryCoord/${span.toFixed(2)};
        vBumpMapUv=vMapUv;
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv=vMapUv;
          vMetalnessMapUv=vMapUv;
        #endif
      #endif
    `,
    )
  }
  mat.customProgramCacheKey = () => 'masonry-' + span
}

export function patina(m) {
  masonryUV(m.facade, 4.65)
  masonryUV(m.brick, 3.38)
  const ctx = canvas(192, 256),
    tex = ctx.createImageData(192, 256),
    r = random(975)
  const coarse = noise(8, 239),
    grain = noise(64, 179)
  for (let y = 0, i = 0; y < 256; y++)
    for (let x = 0; x < 192; x++, i += 4) {
      const u = x / 192,
        v = y / 256,
        f = coarse(u, v * 0.65),
        a = grain(u, v)
      const plume = clamp(1 - Math.abs(u - 0.5 + 0.11 * (f - 0.5)) / (0.43 - 0.26 * v))
      tex.data[i] = 21
      tex.data[i + 1] = 17
      tex.data[i + 2] = 14
      tex.data[i + 3] =
        232 * clamp(plume * 1.5 + f * 0.49 + a * 0.36 - 0.6) * v ** 0.62 * clamp((1 - v) * 19)
    }
  ctx.putImageData(tex, 0, 0)
  m.plume = new T.MeshBasicMaterial({ map: texture(ctx), transparent: true, depthWrite: false })
  function sign(words, back, fg, holes = false) {
    const c = canvas(768, 128)
    c.fillStyle = back
    c.fillRect(0, 0, 768, 128)
    c.fillStyle = c.strokeStyle = fg
    c.lineWidth = 4
    c.strokeRect(7, 7, 754, 114)
    c.font = 'bold 77px Georgia, serif'
    c.textAlign = 'center'
    c.fillText(words, 384, 89, 705)
    for (let i = 0; i < 5100; i++) {
      c.fillStyle = r() < 0.48 ? '#32231f61' : '#bfa88845'
      c.fillRect(r(0, 768), r(0, 128), r(0.4, 4), r(0.5, 3))
    }
    if (holes) {
      for (let i = 0; i < 7; i++) {
        const x = r(31, 721),
          y = r(17, 109)
        c.fillStyle = '#b29579'
        c.beginPath()
        c.arc(x, y, 9, 0, Math.PI * 2)
        c.fill()
        c.clearRect(x - 5, y - 6, 10, 12)
      }
    }
    return new T.MeshStandardMaterial({
      map: texture(c),
      alphaTest: 0.5,
      roughness: 0.78,
      side: T.DoubleSide,
    })
  }
  m.shops = ['APOTHEKE', 'KAFFEE', 'BUCHHANDLUNG', 'BÄCKEREI', 'HOTEL  KRONE', 'TABAK'].map((s, i) =>
    sign(s, ['#362923', '#1a2927', '#543328'][i % 3], '#d3bd92'),
  )
  m.signs = ['Friedrichstraße', 'Leipziger Str.', 'Spittelmarkt', 'Luisenstraße'].map((s) =>
    sign(s, '#14202b', '#e3ded1', true),
  )
  m.news = sign('ZEITUNGEN', '#5c3426', '#e9ca92')
}
