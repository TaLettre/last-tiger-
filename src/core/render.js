import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'

import { canvas, texture, noise } from '../assets/textures.js'
import { clamp, TAU, random } from './math.js'

function dusk() {
  const w = 2048,
    h = w >> 1,
    ctx = canvas(w, h)
  const data = ctx.createImageData(w, h),
    p = data.data
  const layers = Array.from({ length: 8 }, (_, i) => noise(8 << i, 2511 + i))
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const u = x / w,
        v = y / h,
        alt = 0.5 - v
      let f = 0
      if (alt > -0.05) {
        for (let j = 0, gain = 0.54; j < layers.length; j++, gain *= 0.52)
          f += gain * layers[j](u, (v + u * 0.004) * 1.34)
      }
      const mist = clamp(1 - alt * 3.5)
      const glow = Math.pow(Math.max(0, Math.cos(TAU * (u - 0.577))), 8)
      const grey = clamp((f - 0.33) * 2 + 0.12) * (0.47 + 0.53 * mist)
      const sun = glow * mist * clamp((f - 0.39) * 4 + 0.1)
      const dusk = alt > 0 ? 1 : clamp(1 + alt * 14)
      p[i] = (28 + grey * 154 + mist * 29 + sun * 116) * dusk + 42 * (1 - dusk)
      p[i + 1] = (45 + grey * 147 + mist * 31 + sun * 57) * dusk + 38 * (1 - dusk)
      p[i + 2] = (60 + grey * 144 + mist * 33 + sun * 8) * dusk + 35 * (1 - dusk)
    }
  for (let i = 3; i < p.length; i += 4) p[i] = 255
  ctx.putImageData(data, 0, 0)
  const sky = texture(ctx)
  sky.mapping = T.EquirectangularReflectionMapping
  // A second equirectangular canvas includes emissive fire patches below
  // the skyline. PMREM filters these into the rough metal reflections.
  const light = canvas(1024, 512),
    rng = random(101)
  light.drawImage(ctx.canvas, 0, 0, 1024, 512)
  for (let x = 0; x < 1024; x += rng(51, 136)) {
    const y = rng(237, 275),
      radius = rng(21, 55)
    const ember = light.createRadialGradient(x, y, 0, x, y, radius)
    ember.addColorStop(0, '#ffdda2')
    ember.addColorStop(0.3, '#ff7416')
    ember.addColorStop(1, '#b52e0000')
    light.fillStyle = ember
    light.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  const env = texture(light)
  env.mapping = T.EquirectangularReflectionMapping
  return { sky, env }
}
const finish = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    shock: { value: 0 },
    vignette: { value: 0 },
    hurt: { value: 0 },
    menu: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform float shock,time,vignette,hurt,menu;
    uniform sampler2D tDiffuse;
    float grain(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
    void main(){
      vec2 uv=vUv,d=uv-.5;
      float r=dot(d,d);
      vec2 dx=d*(.0008+shock*.024)*r*3.;
      vec3 c=texture2D(tDiffuse,uv).rgb;
      c.r=texture2D(tDiffuse,uv+dx).r;
      c.b=texture2D(tDiffuse,uv-dx).b;
      float l=dot(c,vec3(.21,.72,.07));
      float fire=smoothstep(.065,.42,c.r-c.b);
      c=mix(vec3(l),c,.80+fire*.29);
      c=mix(c,c*vec3(.83,1.,1.08)+vec3(.006,.014,.018),clamp(.78-l,0.,1.)*(1.-fire));
      c+=vec3(.044,.014,-.014)*smoothstep(.42,.98,l);
      c=(c-.38)*1.085+.38;
      float edge=smoothstep(.052,.52,r);
      c*=1.-edge*(.44+.19*menu+hurt*.38);
      c*=1.-smoothstep(.09,.295,r)*vignette*.8;
      c+=shock*.087;
      float dust=grain(gl_FragCoord.xy+fract(time)*987.);
      c+=.043*(dust-.5);
      gl_FragColor=vec4(c,1.);
    }
  `,
}
export class Display {
  constructor(element) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas: element,
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    }))
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.04
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    renderer.info.autoReset = false
    const scene = (this.scene = new T.Scene()),
      camera = (this.camera = new T.PerspectiveCamera(55, 1, 0.095, 325))
    const { sky, env } = dusk(),
      pmrem = new T.PMREMGenerator(renderer)
    scene.background = sky
    scene.environment = pmrem.fromEquirectangular(env).texture
    env.dispose()
    pmrem.dispose()
    scene.environmentIntensity = 0.76
    scene.backgroundIntensity = 0.99
    scene.fog = new T.FogExp2(0x82909a, 0.0118)
    const sun = (this.sun = new T.DirectionalLight(0xffebd1, 2.05))
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -55, right: 55, bottom: -55, top: 55, near: 1, far: 193 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.025
    sun.shadow.bias = -0.00021
    scene.add(sun, sun.target, new T.HemisphereLight(0xa9d5ff, 0x7a7169, 1.39))
    this.lights = []
    for (let i = 0; i < 5; i++) {
      const l = new T.PointLight(0xff762e, 0, 16, 1.82)
      scene.add(l)
      this.lights.push(l)
    }
    const composer = (this.composer = new EffectComposer(renderer))
    composer.addPass(new RenderPass(scene, camera))
    const bloom = (this.bloom = new UnrealBloomPass(new T.Vector2(512, 320), 0.38, 0.5, 1.31))
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    this.aa = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, resolution: { value: new T.Vector2() } },
      vertexShader: finish.vertexShader,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        varying vec2 vUv;
        void main(){
          vec2 r=resolution*.63;
          vec3 c=texture2D(tDiffuse,vUv).rgb;
          vec3 a=texture2D(tDiffuse,vUv+r).rgb;
          vec3 b=texture2D(tDiffuse,vUv-r).rgb;
          vec3 d=texture2D(tDiffuse,vUv+vec2(r.x,-r.y)).rgb;
          vec3 e=texture2D(tDiffuse,vUv+vec2(-r.x,r.y)).rgb;
          float k=clamp(max(length(a-b),length(d-e))*1.64-.11,.0,.49);
          gl_FragColor=vec4(mix(c,(a+b+d+e)*.25,k),1.);
        }
      `,
    })
    composer.addPass(this.aa)
    this.grade = new ShaderPass(finish)
    composer.addPass(this.grade)
    this.scale = 1
    this.frames = 0
    this.slowFrames = 0
    this.sum = 0
    this.fps = 0
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const density = Math.min(window.devicePixelRatio, 1.6, Math.sqrt(2250000 / (w * h))) * this.scale
    const x = Math.max(2, Math.floor(w * density)),
      y = Math.max(2, Math.floor(h * density))
    this.invalid = true
    this.renderer.setSize(x, y, false)
    this.composer.setSize(x, y)
    this.bloom.setSize(Math.floor(x * 0.56), Math.floor(y * 0.56))
    this.aa.uniforms.resolution.value.set(1 / x, 1 / y)
  }
  measure(delta) {
    // Extended stalls (e.g. a software WebGL backend) need to scale down
    // quickly instead of dropping every long frame from the estimator.
    this.slowFrames = delta > 0.13 ? this.slowFrames + 1 : 0
    if (this.slowFrames >= 3 && this.scale > 0.6) {
      this.scale = 0.6
      this.resize()
      this.frames = this.sum = 0
      return
    }
    delta = Math.min(delta, 0.25)
    this.frames++
    this.sum += delta
    if (this.sum < 2) return
    this.fps = Math.round(this.frames / this.sum)
    this.sum = this.frames = 0
    const next = clamp(this.scale + (this.fps < 49 ? -0.1 : this.fps > 58 ? 0.05 : 0), 0.6, 1)
    if (next !== this.scale) {
      this.scale = next
      this.resize()
    }
  }
  draw(focus, time, shock, scope, hurt, menu) {
    const sun = this.sun
    // Snap the moving light to a shadow texel to keep facade edges still.
    const d = 110 / 2048,
      x = Math.round(focus.x / d) * d,
      z = Math.round(focus.z / d) * d
    sun.target.position.set(x, 0, z)
    sun.position.set(x + 47.6, 71.4, z - 44.8)
    const u = this.grade.uniforms
    u.time.value = time
    u.shock.value = shock
    u.vignette.value = scope
    u.hurt.value = hurt
    u.menu.value = menu ? 1 : 0
    this.renderer.info.reset()
    this.composer.render()
    this.invalid = false
  }
}
