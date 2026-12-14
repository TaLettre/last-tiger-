import { shermanHull,shermanTurret } from './sherman.js'
import { sides,half,handle,hinge,crossPanel } from './vehicle-parts.js'
import {tigerHull,tigerTurret} from './tiger.js'
import { runningGear, bindGear } from './running-gear.js'
import { guardsHull, guardsTurret, guardsGun } from './guards.js'
import * as T from 'three'
import { Batch, group } from './geometry.js'
import { TAU } from '../core/math.js'

const cache = new Map()

function buildModel(m, type) {
  const tiger = type === 'tiger',
    easy = type === 'elite',
    heavy = type === 'is2', soviet = heavy || type === 't34',
    a = tiger ? m.sand : soviet ? m.guards : m.olive
  const root = new T.Group()
  const shade=new Batch()
  shade.plane(m.shade,0,.018,0,tiger||heavy?6.59:5.37,9.8,-half)
  for (const s of sides) {
    for(const z of [-1.24,1.24])shade.plane(m.shade,s*(tiger?1.39:1.116),.019,z,tiger?1.82:1.48,4.3,-half)
  }
  shade.build(root,false,false)
  const body = group(root)
  body.name = 'body'
  const h = new Batch()
  if (tiger) tigerHull(h, m)
  else if (soviet) guardsHull(h, m, heavy)
  else shermanHull(h, m, easy)
  h.build(body)
  const spec = runningGear(root, m, type)
  spec.turretZ = tiger ? -0.31 : heavy ? -0.23 : soviet ? -0.5 : -0.13
  const turret = group(body, 0, 2.37, spec.turretZ)
  turret.name = 'turret'
  const t = new Batch()
  if (tiger) tigerTurret(t, m)
  else if (soviet) guardsTurret(t, m, heavy)
  else shermanTurret(t,m,easy)
  t.build(turret)
  const cup = group(turret, tiger?-.535:-.412, tiger?.533:.583, tiger?.453:.238)
  if(!tiger)cup.scale.set(.875,.823,.875)
  cup.name = 'cup'
  const c = new Batch()
  c.cyl(m.steel, 0, 0.042, 0, 0.485, 0.091, 'y', 28)
  c.cyl(a, 0, 0.164, 0, 0.444, 0.253, 'y', 28)
  for (let i = 0; i < 8; i++) {
    const q = (i * TAU) / 8,
      x = Math.sin(q),
      z = Math.cos(q)
    c.plate(a, x * 0.415, 0.222, z * 0.415, 0.223, 0.181, 0.102, 0, q)
    c.box(m.glass, x * 0.468, 0.231, z * 0.468, 0.164, 0.083, 0.023, 0, q)
  }
  // Separate the original lid and fittings at the hinge for the opening.
  const lid = tiger ? new Batch() : c
  if (tiger) c.cyl(m.black, 0, 0.334, 0, 0.393, 0.014, 'y', 30)
  lid.cyl(a, 0, 0.344, 0, 0.41, 0.087, 'y', 30)
  c.ring(m.steel, 0, 0.414, 0, 0.462, 0.024)
  lid.ring(a,0,.388,0,.362,.016)
  c.cyl(m.steel,0,.315,0,.418,.031,'y',36)
  for(let i=0;i<8;i++){
    const q=i*TAU/8,x=Math.sin(q),z=Math.cos(q)
    c.box(a,x*.438,.299,z*.438,.228,.033,.136,0,q)
    lid.cyl(m.steel,x*.311,.391,z*.311,.021,.028,'y',6)
    if(i%2===1)c.cyl(a,x*.459,.374,z*.459,.024,.088,'y',8)
  }
  handle(lid,tiger?m.ochre:a,0,.389,-.092,.245,.077,'x',.019)
  hinge(c,m,a,0,.391,.331,.245)
  lid.box(a,.291,.447,.168,.175,.077,.114)
  lid.cyl(m.steel,.293,.496,.169,.051,.035,'y',8)
  c.build(cup)
  if (tiger) {
    const hatch = group(cup, 0, 0.391, 0.331)
    hatch.name = 'hatch'
    lid.build(group(hatch, 0, -0.391, -0.331))
  }
  if (soviet) {
    cup.position.set(-.477,.612,.363)
    guardsGun(turret,m,heavy)
    return {root,spec}
  }
  const pivot = group(turret, 0, 0.016, tiger ? -1.163 : -0.868)
  pivot.name = 'pivot'
  const mount = new Batch()
  const width=tiger?1.966:easy?1.538:1.381
  const finish=tiger?m.ochre:a
  crossPanel(mount,a,[
    [-.419,-.167],[-.393,-.319],[-.311,-.409],[-.191,-.461],[.012,-.501],
    [.193,-.473],[.343,-.418],[.422,-.296],[.433,-.079],[.208,.037],[-.344,.013]
  ],width,0,0,0,tiger?.035:.059)
  for (const sign of sides) {
    const x=sign*(width/2-.093)
    mount.box(finish,x,.009,-.472,.061,.446,.058)
    for(const y of [-.234,.237])mount.cyl(m.steel,x,y,-.463,.024,.055,'z',6)
    mount.cyl(a,sign*width/2,0,-.186,.211,.051,'x',24)
    mount.cyl(m.steel,sign*(width/2+.038),0,-.186,.133,.041,'x',22)
  }
  mount.ring(finish,0,0,-.541,.394,.022,'z')
  mount.ring(a,0,0,-.852,.252,.026,'z')
  mount.plate(a,tiger?-.636:-.503,.043,-.48,.323,.186,.098)
  mount.ring(finish,.569,0,-.503,.063,.023,'z')
  mount.cyl(a, 0, 0, -0.462, 0.406, 0.192, 'z', 26)
  mount.cyl(m.steel, 0, 0, -0.572, 0.302, 0.128, 'z', 26)
  mount.cyl(a, 0, 0, -0.706, 0.267, 0.341, 'z', 24, 0xffffff, 0.863)
  mount.cyl(m.soot, 0.569, 0, -0.628, 0.041, 0.388, 'z', 12)
  for (let i = 0; i < 10; i++) {
    const angle = (i * TAU) / 10
    mount.cyl(m.steel, 0.345 * Math.cos(angle), 0.345 * Math.sin(angle), -0.563, 0.032, 0.056, 'z', 6)
  }
  for (let j = 0; j < 2; j++) mount.cyl(m.glass, (tiger?-.708:-.566) + j * 0.135, 0.04, -0.535, 0.045, 0.044, 'z')
  mount.build(pivot)
  const gun = group(pivot)
  gun.name = 'gun'
  const barrel = new Batch(),
    end = tiger ? 4.625 : easy ? 4.134 : 3.018,
    rad = tiger ? 0.121 : 0.094
  barrel.cyl(a, 0, 0, -(end + 0.67) / 2, rad, end - 0.67, 'z', 24, 0xffffff, 1.27)
  barrel.cyl(a, 0, 0, -1.125, rad * 1.46, 0.56, 'z', 24)
  barrel.cyl(m.steel, 0, 0, -1.413, rad * 1.42, 0.056, 'z', 24)
  barrel.cyl(m.soot, 0, 0, -end + 0.143, rad * 1.127, 0.384, 'z', 24)
  if (tiger || easy) {
    for (let i = 0; i < 3; i++) {
      barrel.cyl(i === 1 ? m.steel : m.soot, 0, 0, -end - i * 0.283, 0.197 - i * 0.009, 0.123, 'z', 24)
      if (i < 2)
        for (const s of sides)
          barrel.plate(m.steel, 0, s * 0.131, -end - 0.141 - i * 0.283, 0.235, 0.114, 0.291)
    }
    barrel.ring(m.steel, 0, 0, -end - 0.642, 0.134, 0.029, 'z')
    barrel.cyl(m.black, 0, 0, -end - 0.632, 0.109, 0.028, 'z')
    barrel.ring(m.silver, 0, 0, -end - 0.66, 0.107, 0.009, 'z')
    barrel.cyl(m.steel, 0, 0, -end + 0.131, 0.148, 0.051, 'z', 24)
  }
  if(!tiger && !easy){
    barrel.ring(m.steel,0,0,-end-.044,.081,.022,'z')
    barrel.cyl(m.black,0,0,-end-.058,.061,.012,'z',24)
  }
  barrel.build(gun)
  const muzzle = group(gun, 0, 0, -end - (tiger || easy ? 0.665 : 0.046))
  muzzle.name = 'muzzle'
  return { root, spec }
}

export function vehicleModel(m, type) {
  if (!cache.has(type)) cache.set(type, buildModel(m, type))
  const template = cache.get(type),
    root = template.root.clone(true)
  const vehicle = { root, spec: template.spec }
  bindGear(vehicle)
  return vehicle
}

// Bake once during loading so the first transition never merges geometry mid-shot.
export function prepareGuards(m) {
  for (const type of ['t34','is2']) if (!cache.has(type)) cache.set(type,buildModel(m,type))
}
