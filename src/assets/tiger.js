import * as T from 'three'
import { TAU, v3 } from '../core/math.js'
import { sides,half,pipe,handle,hinge,grille,spareShoe,bedroll } from './vehicle-parts.js'

export function tigerHull(h, m) {
  const a = m.sand
  h.plate(m.mud, 0, 0.945, 0.01, 2.44, 1.03, 5.84)
  h.plate(m.zimmerit, 0, 1.552, 0.08, 3.48, 0.62, 5.96)
  h.plate(m.zimmerit, 0, 1.57, -2.921, 3.39, 0.626, 0.135)
  h.box(m.mud, 0, 1.206, -3.022, 2.49, 0.15, 0.51, -0.26)
  h.plate(m.zimmerit, 0, 0.856, -3.143, 2.54, 0.54, 0.152, 0.23)
  h.box(m.steel, 0, 1.246, -2.994, 3.44, 0.048, 0.14)
  h.box(a, 0, 1.842, -0.05, 3.54, 0.11, 5.76)
  frontFittings(h,m)
  // Recessed visor, optics, towing eyes, shackles and spare links.
  h.plate(m.steel, -0.79, 1.576, -3.03, 0.722, 0.235, 0.108)
  h.box(m.black, -0.79, 1.596, -3.096, 0.5, 0.085, 0.047)
  h.plate(a, -0.79, 1.712, -3.109, 0.68, 0.114, 0.157, 0.24)
  h.plate(a, -0.79, 1.473, -3.08, 0.61, 0.071, 0.1)
  h.ball(m.steel, 0.84, 1.55, -3, 0.252, 0.236, 0.131)
  h.ball(a, 0.84, 1.55, -3.079, 0.207, 0.195, 0.132)
  h.cyl(m.soot, 0.84, 1.56, -3.31, 0.044, 0.367, 'z')
  h.cyl(m.soot, 0, 1.795, -3.116, 0.155, 0.246, 'z')
  h.cyl(a, 0, 1.795, -3.25, 0.133, 0.063, 'z')
  h.box(m.black, 0, 1.8, -3.296, 0.18, 0.032, 0.043)
  for (let i = -5; i <= 5; i++) {
    h.box(m.tracks, i * 0.186, 0.836, -3.234, 0.159, 0.528, 0.122, 0.22)
    h.box(m.steel, i * 0.186, 0.836, -3.318, 0.074, 0.475, 0.058, 0.22)
    for (const dy of [-0.156, 0.156])
      h.box(m.tracks, i * 0.186, 0.836 + dy, -3.322 + dy * 0.22, 0.136, 0.071, 0.076, 0.22)
  }
  for (let i = -7; i <= 7; i++) {
    h.cyl(m.steel, i * 0.222, 1.327, -3.007, 0.025, 0.036, 'z', 6)
    h.cyl(m.steel, i * 0.222, 1.895, -2.742, 0.022, 0.038, 'y', 6)
  }
  for (const s of sides) {
    h.plate(m.mud, s * 1.452, 1.28, -3.176, 0.772, 0.089, 0.67, -0.14)
    h.box(m.mud, s * 1.45, 1.167, -3.51, 0.75, 0.169, 0.083, -0.24)
    h.box(m.steel, s * 1.457, 1.338, -2.928, 0.78, 0.048, 0.07)
    h.box(m.mud, s * 1.159, 0.875, -3.265, 0.159, 0.432, 0.367)
    h.ring(m.steel, s * 1.159, 0.785, -3.523, 0.157, 0.04, 'z')
    h.cyl(m.silver, s * 1.159, 0.894, -3.449, 0.048, 0.282, 'x', 10)
    h.plane(m.cross, s * 1.747, 1.617, -1.222, 0.403, 0.39, 0, half * s)
    h.box(m.steel, s * 1.743, 1.81, 0.043, 0.024, 0.032, 5.672)
    for (let j = -3; j <= 3; j++) {
      h.cyl(m.steel, s * 1.752, 1.739, j * 0.764, 0.023, 0.022, 'x', 6)
    }
    sideFittings(h,m,s)
    for (let i = 0; i < 6; i++) {
      const cz = -2.415 + i * 0.99
      if (s === -1 && i === 3) continue
      h.plate(m.mud, s * 1.789, 1.263, cz, 0.056, 0.374, 0.974, 0.013 * i, 0, s * 0.16, i%3===2?0xddd1b9:0xffffff)
      h.box(m.ochre,s*1.819,1.083,cz,.037,.024,.972,.013*i,0,0,0,0xa99881)
      h.box(m.ochre,s*1.793,1.451,cz,.072,.041,.968)
      for(const q of sides) {
        h.box(m.ochre,s*1.825,1.401,cz+q*.342,.043,.117,.089)
        h.cyl(m.ochre,s*1.818,1.453,cz+q*.342,.033,.135,'z',10)
      }
      for (const q of sides) h.cyl(m.steel, s * 1.854, 1.374, cz + q * 0.342, 0.03, 0.043, 'x', 6)
    }
    rearDeck(h,m,s)
    for (let k = 0; k < 2; k++) {
      const points = [
        v3(s * 1.517, 1.953, -2.39),
        v3(s * 1.646, 1.954, -1.27),
        v3(s * 1.655, 1.976, 0.96),
        v3(s * 1.589, 1.951, 2.727),
      ]
      const tube = new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, 0.032, 6, false)
      h.add(tube, m.steel, -s * 0.071 * k, 0, 0, 1, 1, 1)
    }
    for (let k = 0; k < 6; k++) h.box(a, s * 1.586, 1.99, k * 0.9 - 2.2, 0.247, 0.055, 0.058)
    h.ring(m.steel, s * 1.49, 1.958, -2.476, 0.097, 0.027)
    h.cyl(a, s * 0.671, 1.918, -2.113, 0.419, 0.055, 'y', 24)
    h.box(m.steel, s * 0.671, 1.977, -2.092, 0.263, 0.062, 0.209)
    h.box(m.glass, s * 0.671, 1.996, -2.199, 0.19, 0.038, 0.03)
  }
}

export function tigerTurret(t, m) {
  // Flattened D silhouette with seamless curved rear.
  const p = new T.Shape()
  p.moveTo(-1.31, -1.004)
  p.lineTo(-1.31, 0.363)
  p.bezierCurveTo(-1.31, 2.04, 1.31, 2.04, 1.31, 0.363)
  p.lineTo(1.31, -1.004)
  p.lineTo(0.986, -1.374)
  p.lineTo(-0.986, -1.374)
  p.closePath()
  const shell = new T.ExtrudeGeometry(p, {
    depth: 0.92,
    bevelThickness: 0.042,
    bevelSize: 0.043,
    bevelSegments: 2,
    curveSegments: 12,
  })
  shell.rotateX(half)
  shell.translate(0, 0.506, 0)
  const pos = shell.attributes.position,
    norm = shell.attributes.normal,
    uv = shell.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i)
    if (Math.abs(norm.getY(i)) > 0.7) uv.setXY(i, x * 0.32 + 0.5, z * 0.3 + 0.49)
    else uv.setXY(i, 0.51 + Math.atan2(z, Math.abs(x) + 0.01) * 0.285, y * 0.978 + 0.43)
  }
  t.add(shell, m.zimmerit, 0, 0, 0, 1, 1, 1)
  t.cyl(m.tracks, 0, -0.447, 0, 1.289, 0.11, 'y', 36)
  t.cyl(m.sand, 0, -0.418, 0, 1.337, 0.082, 'y', 36)
  for (const s of sides) {
    t.plane(m.number, s * 1.358, 0.087, -0.226, 1.405, 0.661, 0, s * half)
    t.cyl(m.steel, s * 1.335, 0.021, 0.782, 0.259, 0.079, 'x', 24)
    t.cyl(m.sand, s * 1.391, 0.024, 0.782, 0.224, 0.061, 'x', 24)
    t.box(m.steel, s * 1.427, 0.022, 0.782, 0.074, 0.251, 0.075)
    turretFittings(t,m,s)
    for (let i = 0; i < 6; i++) {
      t.cyl(m.steel, s * 1.202, 0.56, -0.896 + i * 0.297, 0.024, 0.033, 'y', 6)
    }
    t.plate(m.sand, s * 0.712, 0.557, -0.22, 0.406, 0.064, 0.14)
    t.box(m.steel, s * 0.712, 0.599, -0.22, 0.245, 0.053, 0.082)
    t.cyl(m.steel, s * 1.324, -0.128, -1.018, 0.059, 0.094, 'x', 8)
  }
  t.plate(m.mud, 0, 0.043, 1.671, 2.086, 0.624, 0.583)
  t.box(m.tracks, 0, 0.231, 1.965, 2.02, 0.018, 0.024)
  for (const s of sides) {
    t.box(m.steel, s * 0.722, 0.192, 2.013, 0.127, 0.127, 0.064)
    t.cyl(m.silver, s * 0.722, 0.184, 2.056, 0.027, 0.036, 'z', 6)
    for (let i = 0; i < 4; i++) t.cyl(m.steel, s * (0.16 + i * 0.239), -0.208, 1.977, 0.019, 0.031, 'z', 6)
  }
  t.box(m.sand, 0, 0.36, 1.675, 2.118, 0.062, 0.601)
  for (const s of sides) t.box(m.steel, s * 0.718, 0.036, 1.979, 0.056, 0.588, 0.046)
  t.plane(m.cross, 0, 0.04, 1.971, 0.417, 0.417)
  t.cyl(m.sand, 0.582, 0.603, 0.237, 0.424, 0.111, 'y', 28)
  handle(t,m.ochre,.582,.653,.315,.23,.065)
  t.cyl(m.steel, 0.723, 0.605, -0.592, 0.185, 0.115)
  t.cyl(m.sand, 0.723, 0.665, -0.592, 0.207, 0.04)
  turretRoof(t,m)
  // Slender radio whip.
  t.cyl(m.steel, 1.014, 1.397, 0.661, 0.012, 1.775, 'y', 6, 0x564b3e, 0.19)
}


function frontFittings(h,m){
  // Small fittings on the silhouette are visible even at the menu distance.
  const a=m.ochre
  for(const s of sides){
    const x=s*1.452
    hinge(h,m,a,x,1.363,-2.932,.649)
    for(const k of sides){
      h.box(a,x+k*.289,1.329,-3.192,.032,.029,.553,-.139)
      h.box(a,x+k*.302,1.177,-3.551,.035,.154,.029,-.25)
      h.cyl(m.silver,x+k*.289,1.335,-3.291,.017,.014,'y',6)
      h.cyl(a,-.79+.326*s,1.581+k*.064,-3.092,.022,.032,'z',6)
      h.cyl(m.steel,s*1.516,1.564+k*.163,-3.001,.031,.031,'z',8)
    }
    h.box(a,x,1.56,-2.998,.047,.507,.036)
    const cx=s*.671
    h.ring(m.steel,cx,1.923,-2.113,.422,.013)
    hinge(h,m,a,cx,1.961,-1.765,.209)
    handle(h,a,cx+s*.206,1.943,-2.152,.176,.068,'z')
    h.plate(a,cx,2.015,-2.092,.306,.051,.237)
    h.box(m.glass,cx,1.99,-2.217,.187,.046,.018)
    handle(h,a,s*1.247,1.891,-2.601,.192,.118,'z',.031)
    h.box(m.steel,s*.947,1.017,-3.318,.067,.157,.11,.212)
    h.cyl(a,s*.947,1.027,-3.384,.026,.041,'z',6)
  }
  h.box(m.steel,0,.648,-3.385,2.047,.066,.038)
  h.cyl(a,0,1.786,-3.218,.162,.026,'z',24)
  pipe(h,m.steel,[[.088,1.898,-3.181],[.104,1.947,-2.94],[.262,1.912,-2.718],[.331,1.913,-2.452]],.014)
  h.box(m.glass,-.79,1.605,-3.124,.43,.047,.009)
  // A loose length of chain with interlocking links across the front rack.
  const loop=new T.TorusGeometry(.05,.009,4,12)
  for(let i=0;i<=25;i++){
    const x=(i-12.5)*.077
    h.add(loop,i%3===1?m.silver:m.steel,x,.824+x*x*.209,-3.411,1.09,.698,1,i%2?1.214:0,0,x*.383,0xa28d71)
  }
}

function sideFittings(h,m,s){
  const a=m.ochre, sx=s*1.785
  // Bowed cable run with ferrules and clips.
  for(const q of [0,.047]){
    pipe(h,m.steel,[[sx,1.691+q,-2.641],[sx+s*.013,1.594+q,-2.22],
      [sx,1.607+q,-1.761],[sx,1.713+q,-1.56]],.019,12)
  }
  for(const z of [-2.69,-1.542]){
    h.cyl(a,sx,1.724,z,.044,.16,'z',8)
    h.cyl(m.steel,sx+s*.023,1.725,z,.017,.081,'x',6)
  }
  const toolX=s*1.8
  for(const z of [.931,2.146]){
    h.box(m.steel,toolX,1.609,z,.117,.194,.057)
    h.box(a,s*1.868,1.605,z,.017,.141,.073)
    h.cyl(m.silver,s*1.88,1.61,z,.015,.019,'x',6)
  }
  h.cyl(m.wood,toolX,1.616,1.529,.036,1.955,'z',10,0xbfa681)
  h.cyl(m.steel,toolX,1.616,2.367,.052,.245,'z',10)
  if(s<0){
    h.plate(m.tracks,toolX,1.616,2.614,.06,.251,.384)
    h.box(m.steel,s*1.833,1.616,2.563,.029,.055,.347)
    h.box(m.silver,s*1.812,1.616,2.788,.058,.231,.028,0,0,0,0x9a9487)
    h.ring(m.steel,toolX,1.612,.519,.089,.019,'x')
  }else{
    h.box(m.steel,toolX,1.637,2.492,.071,.256,.128,.188)
    h.box(m.silver,toolX,1.524,2.516,.076,.051,.181,.188,0,0,0x9b9786)
  }
  for(let i=0;i<4;i++){
    const z=-.75+i*.338
    h.box(a,s*1.759,1.661,z,.05,.144,.117)
    h.cyl(m.steel,s*1.807,1.664,z,.022,.06,'x',6)
  }
  for(const y of [1.624,1.688])h.cyl(m.steel,s*1.813,y,-.229,.019,1.22,'z',6)
}

function rearDeck(h,m,s){
  const a=m.ochre,x=s*.745
  // Twin spaced, open shrouds over the rear stacks. The vents continue up
  // into the rim and cap instead of terminating in solid cylinders.
  h.cyl(m.soot,x,1.55,3.22,.143,.947,'y',24)
  h.cyl(m.tracks,x,1.14,3.21,.233,.402,'y',22)
  for(const y of [1.091,1.333,1.936])h.cyl(m.steel,x,y,3.22,y<1.4?.239:.169,.047,'y',24)
  const shell=new T.CylinderGeometry(.237,.251,.677,24,1,true,-1.89,3.78)
  h.add(shell,m.mud,x,1.57,3.222,1,1,1)
  const inner=shell.clone().scale(-.939,.987,.939)
  h.add(inner,m.soot,x,1.57,3.222,1,1,1)
  for (const q of sides) {
    const d=x+q*.226
    h.box(a,d,1.55,3.118,.075,.719,.095)
    for(const y of [1.283,1.775])
      h.cyl(m.steel,d,y,3.181,.026,.051,'z',6)
    h.cyl(m.ochre,x+q*.247,1.078,3.111,.049,.167,'z',6)
  }
  h.cyl(m.soot,x,2.005,3.22,.169,.031,'y',24)
  for(let i=0;i<5;i++){
    const angle=i*TAU/5
    h.cyl(m.steel,x+Math.cos(angle)*.123,2.068,3.22+Math.sin(angle)*.123,.019,.117,'y',7)
  }
  h.cyl(m.tracks,x,2.127,3.22,.181,.041,'y',24)
  h.cyl(m.soot,x,2.157,3.22,.142,.023,'y',24,0xc6b29f,.58)
  for(const y of [1.276,1.783]){
    for(let k=0;k<5;k++){
      const a=(k-2)*.521
      h.cyl(m.steel,x+Math.sin(a)*.232,y,3.22+Math.cos(a)*.234,.02,.039,'z',6)
    }
  }
  for (const z of [1.86,2.555]) grille(h,m,a,s*.951,1.919,z,1.062,.637,11)
  h.box(m.steel,s*.406,1.908,2.2,.028,.021,1.336)
  h.plate(m.sand,s*1.471,1.241,3.119,.753,.062,.66,.268)
  h.box(m.mud,s*1.471,1.049,3.429,.763,.271,.043,.163,0,s*.038)
  hinge(h,m,a,s*1.482,1.307,3.019,.596)
  h.box(m.ochre,s*1.477,1.28,3.089,.553,.026,.08)
  h.plate(m.ochre,s*1.413,1.639,3.09,.242,.226,.107)
  h.cyl(m.steel,s*1.413,1.654,3.155,.078,.041,'z',16)
  h.cyl(m.glass,s*1.413,1.654,3.188,.058,.031,'z',14,0xff8857)
  // Recessed lower rear plate, hatch, brackets and towed hardware.
  h.box(m.mud,s*1.071,.806,3.067,.132,.471,.369)
  h.ring(m.tracks,s*1.062,.704,3.26,.117,.039,'z')
  h.cyl(m.silver,s*1.062,.818,3.226,.044,.23,'x',8,0xaa9478)
  for(let j=0;j<5;j++)h.cyl(m.steel,s*(.147+j*.185),.561,2.97,.024,.044,'z',6)
  if(s>0)return
  h.plate(m.mud,0,.945,2.884,2.333,.947,.131)
  h.box(m.ochre,0,1.915,2.205,.781,.029,1.354,0,0,0,0xd7c5a4)
  for(const sign of sides){
    h.cyl(m.steel,sign*.181,1.936,2.445,.139,.047,'y',20)
    h.cyl(a,sign*.181,1.964,2.445,.12,.029,'y',20)
    h.box(m.tracks,sign*.181,1.988,2.445,.127,.032,.041)
    hinge(h,m,a,sign*.222,1.954,2.825,.265)
    h.box(a,sign*.257,1.58,3.139,.094,.524,.078)
    h.cyl(m.steel,sign*.257,1.733,3.195,.043,.118,'z',8)
  }
  handle(h,a,0,1.941,1.987,.238,.08)
  h.plate(m.steel,0,.886,2.979,.703,.522,.055)
  h.plate(a,0,.887,3.013,.651,.463,.056)
  h.cyl(m.tracks,0,.876,3.081,.174,.121,'z',18)
  h.ring(m.ochre,0,.876,3.159,.173,.026,'z')
  h.cyl(m.steel,0,.876,3.153,.089,.045,'z',8)
  h.cyl(m.steel,0,1.507,3.157,.069,.919,'x',12)
  h.box(m.ochre,.067,1.524,3.163,.576,.206,.127)
  h.cyl(a,0,1.416,3.234,.029,.643,'x',10)
  h.box(m.tracks,-.355,1.524,3.169,.096,.328,.205)
}

function turretFittings(t,m,s){
  const a=m.ochre
  t.ring(a,s*1.417,.024,.782,.206,.017,'x')
  for(const dz of [-.127,.127]){
    t.cyl(m.steel,s*1.431,.022,.782+dz,.029,.052,'x',6)
    t.cyl(a,s*1.384,.016+dz,.584,.037,.115,'y',9)
  }
  pipe(t,a,[[s*1.256,.371,.525],[s*1.408,.389,.561],[s*1.421,.392,.864],[s*1.269,.371,.959]],.017)
  // Individual spare shoes sit tangent to the curved bustle.
  for(let i=0;i<3;i++){
    const a0=1.079-.163*i
    const x=Math.sin(a0)*1.37,z=.355+Math.cos(a0)*1.345
    spareShoe(t,m,s*x,.097,z,s*a0,.209,.557)
    t.box(m.ochre,s*x,.394,z,.074,.068,.183,0,s*a0)
    t.cyl(m.steel,s*x,.43,z,.019,.032,'y',6)
  }
  t.box(a,s*1.335,.36,-.976,.081,.123,.372)
  for(let j=0;j<3;j++){
    const z=-1.1+j*.122
    t.cyl(m.ochre,s*1.394,.378,z,.058,.233,'y',10)
    t.cyl(m.soot,s*1.394,.502,z,.043,.022,'y',10)
  }
  // Catchlights on roof seam, lifting eyes and drip rail.
  t.box(a,s*1.339,.495,-.262,.032,.031,1.377)
  t.box(m.ochre,s*1.345,-.318,-.308,.026,.034,1.378,0,0,0,0xa1927b)
  for(const z of [-.943,.473]){
    t.box(a,s*1.172,.552,z,.153,.054,.205)
    handle(t,a,s*1.172,.564,z,.148,.114,'z',.027)
  }
  t.box(m.steel,s*.775,.552,-1.101,.403,.019,.179)
  t.plate(a,s*.775,.592,-1.101,.378,.069,.147)
  for (const dx of [-.123,.123])t.cyl(m.silver,s*.775+dx,.638,-1.101,.017,.024,'y',6)
  t.box(m.ochre,s*1.024,.051,1.968,.057,.581,.055)
  hinge(t,m,a,s*.761,.392,1.883,.244)
}

function turretRoof(t,m){
  const a=m.ochre
  t.ring(m.steel,.582,.573,.237,.434,.016)
  t.ring(a,.582,.653,.237,.394,.012)
  hinge(t,m,a,.582,.667,.592,.294)
  for(const z of [-.346,-.791]){
    t.box(m.steel,-.514,.565,z,.248,.072,.143)
    t.plate(a,-.514,.614,z,.325,.064,.183)
    t.box(m.glass,-.514,.587,z-.072,.191,.035,.025)
  }
  t.box(m.ochre,0,.555,-.958,1.976,.019,.034)
  t.cyl(a,.038,.565,-.45,.239,.027,'y',24)
  t.cyl(m.steel,.038,.588,-.45,.182,.033,'y',24)
  t.cyl(a,.038,.621,-.45,.161,.041,'y',24)
  for(let i=0;i<8;i++){
    const a=i*TAU/8
    t.cyl(m.steel,.038+Math.sin(a)*.205,.59,-.45+Math.cos(a)*.205,.014,.018,'y',6)
  }
  t.cyl(a,1.014,.622,.661,.09,.148,'y',12)
  for(let i=0;i<7;i++)t.cyl(m.steel,1.014,.696+i*.021,.661,.049-i*.004,.016,'y',10)
  bedroll(t,m,-.036,.562,1.763,1.696,.172,false,0xc5bd95)
  for(const s of sides){
    t.box(a,s*.751,-.246,1.977,.226,.051,.055)
    t.box(m.steel,s*.726,.226,2.076,.088,.023,.036)
    t.cyl(m.silver,s*.724,.254,2.046,.017,.039,'z',6)
  }
}
