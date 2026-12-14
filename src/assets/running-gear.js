import * as T from 'three'
import { Batch } from './geometry.js'
import { trackSpec } from './track-path.js'
import { TAU, v3 } from '../core/math.js'

const sides = [-1, 1]
const pose = new T.Matrix4()

// Turn a cross section around X. Wheel dishes, bearing covers and rims
// have real recesses and bevels, including on the oblique camera views.
function lathe(b,material,profile,n=32,tint=0xffffff){
  const contour=profile.map(([x,r])=>new T.Vector2(r,x))
  const geo=new T.LatheGeometry(contour,n).rotateZ(-Math.PI/2)
  b.add(geo,material,0,0,0,1,1,1,0,0,0,tint)
}
function bolts(b,m,x,r,n,size,offset=0){
  for(let j=0;j<n;j++){
    const a=TAU*j/n+offset
    b.cyl(m,x,r*Math.cos(a),r*Math.sin(a),size,1.1*size,'x',6,j%5===1?0xa1937e:0xebe3cd)
  }
}
function roadWheel(m,s,paint) {
  const b = new Batch()
  const r=s.r, width=s.tiger?.069:s.easy?.103:.138
  lathe(b,m.rubber,[[-width,r*.85],[-width,r*.966],[.012-width,r],[width-.011,r],[width,r*.964],[width,r*.83]])
  // Projecting rolled lip, pressed centre and smaller raised hub.
  lathe(b,paint,[
    [-width,r*.86],[width-.008,r*.86],[width+.012,r*.855],[width+.017,r*.801],
    [width-.009,r*.774],[width-.017,r*.73],[width-.019,r*.59],
    [width+.016,r*.44],[width+.026,r*.428],[width+.027,r*.31],
    [width+.055,r*.285],[width+.072,r*.235],[width+.072,0],
  ],32)
  // Leave the dish visible over the rubber shoulder.
  b.cyl(m.tracks,-.007,0,0,r*.83,2*width-.038,'x',28)
  b.cyl(paint,width+.018,0,0,r*.46,.032,'x',24)
  b.cyl(m.steel,width+.04,0,0,r*.334,.016,'x',20)
  b.cyl(paint,width+.061,0,0,r*.302,.039,'x',18,0xe9d8b5,.847)
  b.cyl(paint,width+.086,0,0,r*.19,.023,'x',16)
  bolts(b,m.silver,width+.043,r*.431,s.tiger?10:6,.014)
  if(s.tiger) {
    bolts(b,m.steel,width-.011,r*.685,12,.012,.14)
    b.cyl(m.silver,width+.1,.048,.009,.014,.013,'x',6)
  } else {
    for(let j=0;j<6;j++){
      const a=TAU*j/6+Math.PI/6
      b.cyl(m.tracks,width-.01,r*.648*Math.cos(a),r*.648*Math.sin(a),.039,.015,'x',10)
      b.box(paint,width+.033,r*.6*Math.cos(a+.28),r*.6*Math.sin(a+.28),.025,.096,.033,a+.28)
    }
  }
  return b
}

function endWheel(m,s,paint,front){
  const b=new Batch()
  const r=(front?s.front.r:s.rear.r)-.042, w=s.width*.367
  const spokes=front?(s.tiger?8:6):(s.tiger?10:5)
  // Negative space between the spokes is real, so light reaches the inner rim.
  b.cyl(m.tracks,0,0,0,r*.37,w*2,'x',22)
  for(const x of [-w,w]){
    lathe(b,paint,[
      [x-.049,r*.766],[x-.049,r*.935],[x-.033,r*.972],
      [x+.023,r*.972],[x+.047,r*.925],[x+.047,r*.783],
      [x+.03,r*.766],[x-.049,r*.766],
    ])
    lathe(b,m.silver,[[x-.028,r*.966],[x-.021,r],[x+.015,r],[x+.022,r*.966]],32,0xa89e8b)
    if(front)for(let j=0;j<s.teeth;j++){
      const a=TAU*j/s.teeth+Math.PI/s.teeth
      b.box(m.steel,x,(r+.01)*Math.cos(a),(r+.01)*Math.sin(a),.08,.081,.062,a)
      b.box(m.silver,x,(r+.047)*Math.cos(a),(r+.047)*Math.sin(a),.074,.013,.047,a,0,0,0xb3a28b)
    }
    for(let j=0;j<spokes;j++){
      const a=TAU*j/spokes
      const y=Math.cos(a), z=Math.sin(a)
      b.box(paint,x,r*.569*y,r*.569*z,.067,r*.55,front?.093:.068,a)
      b.box(paint,x+.038,r*.548*y,r*.548*z,.042,r*.486,.029,a,0,0,0xc4b89c)
    }
    b.cyl(paint,x,0,0,r*.406,.106,'x',24)
  }
  bolts(b,m.silver,w+.049,r*.86,front?s.teeth:spokes,.015)
  b.cyl(m.steel,w+.04,0,0,r*.453,.054,'x',24)
  b.cyl(paint,w+.078,0,0,r*.422,.057,'x',24)
  bolts(b,m.silver,w+.11,r*.341,front?10:6,.019)
  b.cyl(m.steel,w+.105,0,0,.238*r,.028,'x',18)
  b.cyl(paint,w+.135,0,0,.205*r,.048,'x',12,0xdac7a6)
  b.cyl(m.silver,w+.161,.019,-.014,.018,.013,'x',6)
  // An asymmetrically worn rib makes slow rotation legible.
  b.box(m.silver,w+.059,r*.554,0,.014,r*.29,.022,0,0,0,0xc6ae8b)
  return b
}

function trackLink(m,s){
  const b=new Batch(), w=s.width,p=s.pitch
  b.box(m.tracks,0,0,0,w*.951,.08,p*.89)
  for (const sign of sides){
    b.box(m.tracks,sign*w*.222,.043,0,w*.453,.043,p*.74)
    b.box(m.steel,sign*w*.219,.057,0,w*.47,.038,.046,0,s.tiger?0:-sign*.27)
    b.box(m.silver,sign*w*.217,.076,0,w*.407,.006,.028,0,s.tiger?0:-sign*.27,0x948775)
    b.box(m.tracks,sign*w*.453,.031,.002,.066,.079,p*.84)
    b.box(m.tracks,sign*w*.125,-.072,.002,.034,.102,p*.478)
    b.cyl(m.steel,sign*w*.36,0,p*.455,.038,w*.271,'x',8)
    b.cyl(m.silver,sign*w*.494,0,p*.455,.021,.018,'x',6,0xb6a491)
  }
  return b
}

function returnRoller(m,s,paint){
  const b=new Batch()
  b.cyl(m.rubber,0,0,0,.103,s.width*.63,'x',16)
  b.cyl(paint,s.width*.323,0,0,.078,.04,'x',16)
  b.cyl(m.steel,s.width*.368,0,0,.039,.04,'x',6)
  return b
}

function suspension(m,s,paint){
  const fixed=new Batch()
  for (const side of sides) {
    const x=side*s.x
    fixed.box(m.black,x-side*s.width*.23,.698,0,.124,.597,s.roadZ*2+.38)
    if(s.tiger || s.soviet){
      for(let i=0;i<s.count;i++){
        const z=-s.roadZ+i*2*s.roadZ/(s.count-1)
        fixed.cyl(m.tracks,x-side*.151,.568,z,.112,.481,'x',12)
        fixed.box(m.steel,x-side*.245,.65,z+.13,.103,.117,.473,.511)
      }
      continue
    }
    for(let j=-1;j<=1;j++){
      const z=j*1.272, dx=x+side*(s.easy?.226:.182)
      fixed.box(m.steel,x,.754,z,s.width*.8,.247,.48)
      fixed.plate(paint,dx,.747,z,.114,.303,s.easy?.76:.504)
      for(const sign of sides) {
        fixed.box(paint,dx+side*.082,.613,z+sign*.243,.089,.447,.105,-sign*.523)
        fixed.cyl(m.steel,dx+side*.126,.699,z+sign*.173,.049,.04,'x',8)
        fixed.cyl(paint,dx+side*.064,.436,z+sign*.351,.107,.106,'x',14)
        if(s.easy) {
          fixed.cyl(m.steel,dx+side*.099,.834,z+sign*.147,.067,.279,'z',12)
          for(let k=0;k<5;k++)fixed.cyl(paint,dx+side*.099,.834,z+sign*(.03+.051*k),.081,.029,'z',12)
        } else {
          fixed.box(paint,dx+side*.066,.779,z+sign*.134,.053,.206,.044)
          fixed.cyl(m.silver,dx+side*.106,.821,z+sign*.161,.019,.013,'x',6)
        }
      }
      fixed.cyl(paint,dx+side*.075,.671,z,.125,.092,'x',16)
      fixed.cyl(m.steel,dx+side*.139,.671,z,.062,.038,'x',8)
    }
  }
  return fixed
}

export function runningGear(root,m,type){
  const s=trackSpec(type),paint=s.tiger?m.ochre:s.soviet?m.guards:m.olive
  suspension(m,s,paint).build(root)
  function parts(batch, name, n) {
    const model=batch.build()
    for (const part of model.children) {
      const mesh=new T.InstancedMesh(part.geometry, part.material,n)
      mesh.name=name
      mesh.castShadow=part.material!==m.silver && name!=='returnRoller'
      mesh.receiveShadow=true
      mesh.boundingSphere=new T.Sphere(v3(),4.2)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      const tint=new T.Color()
      for(let i=0;i<n;i++){
        const shade=.85+.15*Math.sin(17.333*i+7.32)
        mesh.setColorAt(i,tint.setRGB(shade,shade*.983,shade*.947))
      }
      root.add(mesh)
    }
  }
  parts(roadWheel(m,s,paint),'wheel',s.count*(s.tiger?4:2))
  parts(endWheel(m,s,paint,true),'driveWheel',2)
  parts(endWheel(m,s,paint,false),'idlerWheel',2)
  if(!s.tiger && type!=='t34') parts(returnRoller(m,s,paint),'returnRoller',6)
  parts(trackLink(m,s),'shoe',s.links*2)
  return s
}

function setPose(meshes,index,side,x,y,z,angle){
  const c=Math.cos(angle), s=Math.sin(angle)
  // Rotate in chassis coordinates, then put each outer face on its own side.
  pose.set(side,0,0,x, 0,c,-side*s,y, 0,s,side*c,z, 0,0,0,1)
  for(const mesh of meshes) mesh.setMatrixAt(index,pose)
}

export function bindGear(vehicle){
  const {spec:s, root}=vehicle
  const parts={wheel:[],driveWheel:[],idlerWheel:[],returnRoller:[],shoe:[]}
  const all=[]
  root.traverse(o=>{
    if(o.isInstancedMesh && Object.hasOwn(parts,o.name)){
      o.instanceMatrix.setUsage(T.DynamicDrawUsage)
      parts[o.name].push(o)
      all.push(o)
    } else if(o.name)vehicle[o.name]=o
  })
  vehicle.gear=parts
  vehicle.wheels=parts.wheel
  vehicle.shoes=parts.shoe
  vehicle.roll=(travel,spin)=>{
    let j=0,k=0
    for (let index=0;index<2;index++){
      const side=sides[index], x=side*s.x
      // Positive yaw turns right, so the right run takes the shorter path.
      const distance=travel-x*spin
      setPose(parts.driveWheel,index,side,x,s.front.y,s.front.z,-distance/s.front.spinRadius)
      setPose(parts.idlerWheel,index,side,x,s.rear.y,s.rear.z,-distance/s.rear.r)
      for(let i=0;i<s.count;i++){
        const z=s.tiger||s.soviet?-s.roadZ+i*(2*s.roadZ/(s.count-1)): -1.272+Math.floor(i/2)*1.272+(i%2-.5)*.702
        const dx=s.tiger?.039+(i%2)*.176:s.soviet?.081:s.easy?.064:.028
        const angle=-distance/s.r+.47*i
        setPose(parts.wheel,j++,side,x+side*dx,s.r+.114,z,angle)
        if(s.tiger)setPose(parts.wheel,j++,side,x+side*(dx-.354),s.r+.114,z,angle)
      }
      if(parts.returnRoller.length)for(let i=-1;i<=1;i++){
        const z=i*1.272-.124
        const t=(s.rear.z-z)/(s.rear.z-s.front.z)
        const dy=s.front.y+s.front.r-s.rear.y-s.rear.r
        const top=s.rear.y+s.rear.r+dy*t*t*(3-2*t)-s.sag*Math.sin(Math.PI*t)**2
        setPose(parts.returnRoller,index*3+i+1,side,x,top-.144,z,-distance/.103)
      }
      const phase=distance/s.length-Math.floor(distance/s.length)
      const path=s.samples
      for(let i=0;i<s.links;i++){
        const u=i/s.links+phase
        const pos=(u-Math.floor(u))*s.resolution
        const floor=Math.floor(pos), b=3*floor, t=pos-floor
        const y=path[b]+t*(path[b+3]-path[b])
        const z=path[b+1]+t*(path[b+4]-path[b+1])
        const angle=path[b+2]+t*(path[b+5]-path[b+2])
        setPose(parts.shoe,k++,1,x,y,z,angle)
      }
    }
    for(const mesh of all)mesh.instanceMatrix.needsUpdate=true
  }
  vehicle.roll(0,0)
}
