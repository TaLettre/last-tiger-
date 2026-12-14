import * as T from 'three'
import { TAU, v3 } from '../core/math.js'

export const sides=[-1,1]
export const half=Math.PI/2

// Fitted pipes, insulated wiring, lift handles and handrails.
export function pipe(b,mat,points,r=.018,segments=12,tint=0xffffff){
  const path=new T.CatmullRomCurve3(points.map(p=>v3(...p)))
  const g=new T.TubeGeometry(path,segments,r,6,false)
  b.add(g,mat,0,0,0,1,1,1,0,0,0,tint)
}
export function handle(b,m,x,y,z,w=.25,h=.078,axis='x',r=.016){
  const dx=axis==='x'?w/2:0,dz=axis==='z'?w/2:0
  pipe(b,m,[
    [x-dx,y,z-dz],[x-dx,y+h*.8,z-dz],[x-dx*.64,y+h,z-dz*.64],
    [x+dx*.64,y+h,z+dz*.64],[x+dx,y+h*.8,z+dz],[x+dx,y,z+dz],
  ],r,12)
}

export function hinge(b,m,paint,x,y,z,w,axis='x'){
  const dx=axis==='x'?1:0, dz=1-dx
  b.cyl(m.steel,x,y,z,.028,w,axis,10)
  for(const i of [-1,0,1]){
    b.cyl(paint,x+dx*w*i/3,y,z+dz*w*i/3,.036,w*.297,axis,10)
    const k=i===0?1:-1
    b.box(paint,x+dx*w*i/3+dz*k*.049,y-.012,z+dz*w*i/3+dx*k*.049,
      dx*w*.29+dz*.104,.022,dz*w*.29+dx*.104)
  }
}

// Stack rounded cross-sections with continuous normals, including UVs that
// follow the side of the casting instead of stretching over it from above.
export function casting(b,mat,sections,segments=40){
  const vertices=[],uv=[],indices=[]
  for(let j=0;j<sections.length;j++){
    const [y,width,depth,cz,power=1]=sections[j]
    const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),power)
    for(let i=0;i<=segments;i++){
      const a=TAU*i/segments
      const x=curve(Math.sin(a))*width,z=curve(Math.cos(a))*depth+cz
      vertices.push(x,y,z)
      uv.push(i/segments*2,(y-sections[0][0])/(sections.at(-1)[0]-sections[0][0]))
      if(i && j){
        const k=j*(segments+1)+i
        indices.push(k-segments-2,k-segments-1,k-1,k-segments-1,k,k-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normal=g.attributes.normal
  for(let j=0;j<sections.length;j++){
    const a=j*(segments+1),k=a+segments
    const n=v3().fromBufferAttribute(normal,a).add(v3().fromBufferAttribute(normal,k)).normalize()
    normal.setXYZ(a,n.x,n.y,n.z)
    normal.setXYZ(k,n.x,n.y,n.z)
  }
  b.add(g,mat,0,0,0,1,1,1)
}

// Extrude the curved YZ outline of a broad panel across the vehicle.
export function crossPanel(b,material,profile,width,x=0,y=0,z=0,bevel=.018){
  const shape=new T.Shape(profile.map(([py,pz])=>new T.Vector2(-pz,py)))
  const g=new T.ExtrudeGeometry(shape,{depth:width-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2})
  g.translate(0,0,-width/2+bevel)
  g.rotateY(half)
  const {position:p,uv,normal:n}=g.attributes
  for(let i=0;i<p.count;i++){
    const sx=p.getX(i),sy=p.getY(i),sz=p.getZ(i)
    const a=Math.abs(n.getX(i)),c=Math.abs(n.getY(i))
    const u=a>.65?sz*.304+.528:sx*.287+.513
    const v=c>.72?sz*.278+.46:sy*.84+.472
    uv.setXY(i,u,v)
  }
  b.add(g,material,x,y,z,1,1,1)
}

// Rolled fabric with gathered ends, band compression, visible spiral folds
// and irregular longitudinal creases. Each roll is baked with its straps.
export function bedroll(b,m,x,y,z,length,r,alongZ=false,tint=0xffffff){
  const g=new T.CylinderGeometry(r,r,length,26,22)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    const a=Math.atan2(pos.getZ(i),pos.getX(i)),u=pos.getY(i)/length
    const crease=.036*Math.sin(8*a+u*2.8)+.017*Math.sin(17*a+u*4.2)
    const pinch=.089*Math.exp(-((Math.abs(u)-.309)**2)/.0017)
    const k=1+crease-pinch+.045*Math.cos(u*11)
    pos.setXYZ(i,pos.getX(i)*k,pos.getY(i)+r*.034*Math.sin(5*a),pos.getZ(i)*k+r*.042*Math.sin(12*u))
  }
  g.computeVertexNormals()
  const axis=alongZ?'z':'x',dx=alongZ?0:1,dz=1-dx
  b.add(g,m.fabric,x,y,z,1,1,1,alongZ?half:0,0,alongZ?0:half,tint)
  for(const sign of sides){
    const u=sign*length*.31
    b.cyl(m.rubber,x+dx*u,y,z+dz*u,r*1.021,.055,axis,20)
    b.box(m.silver,x+dx*u,y+r*.99,z+dz*u,.076,.021,.078,0,0,0,0xc3a873)
    b.box(m.rubber,x+dx*u,y+r*1.05,z+dz*u,.042,.012,.043)
    for(const f of [.38,.73]){
      const v=sign*(length*.5+.003)
      const loop=new T.TorusGeometry(r*f,.009,4,20)
      b.add(loop,m.fabric,x+dx*v,y,z+dz*v,1,1,1,0,dx*half,0,0xbaac8d)
    }
  }
}

export function can(b,m,paint,x,y,z){
  b.plate(paint,x,y,z,.292,.424,.196)
  for (const sign of sides){
    b.box(paint,x,y+sign*.168,z,.308,.027,.208)
    b.box(paint,x,y,z+.099,.025,.347,.016,0,0,sign*.567,0xbbb7a4)
    handle(b,m.steel,x+.024,y+.207,z+sign*.038,.135,.052,'x',.011)
  }
  b.box(m.tracks,x,y,z,.052,.461,.217)
  b.cyl(m.steel,x-.103,y+.214,z,.033,.041,'y',8)
}

export function spareShoe(b,m,x,y,z,angle=0,w=.225,h=.563){
  const part=(mat,dx,dy,dz,sx,sy,sz,tint)=>{
    b.box(mat,x+Math.cos(angle)*dx+Math.sin(angle)*dz,y+dy,
      z-Math.sin(angle)*dx+Math.cos(angle)*dz,sx,sy,sz,0,angle,0,tint)
  }
  part(m.tracks,0,0,0,w*.863,h,.082,0xc1af95)
  part(m.steel,0,0,.065,w*.253,h*.96,.05,0xe3c99e)
  for(const sign of sides){
    part(m.tracks,0,sign*h*.38,.045,w*.96,h*.135,.074)
    part(m.silver,0,sign*h*.32,.084,w*.561,h*.034,.012,0x8e8670)
    part(m.steel,sign*w*.408,sign*h*.179,.024,w*.224,h*.319,.059)
    part(m.silver,0,sign*h*.457,.087,w*.249,.024,.018,0xc0b29c)
  }
}

// Perforated sheet-metal grille with a recessed backing and rigid frame.
export function grille(b,m,paint,x,y,z,w,d,n){
  b.box(m.black,x,y,z,w,.04,d)
  for(let i=0;i<n;i++)
    b.box(m.steel,x,y+.03,z+(i+.5-n/2)*d/n,w-.019,.025,d/n*.484,.23)
  for(const side of sides){
    b.box(paint,x+side*w*.488,y+.042,z,.035,.036,d)
    b.box(paint,x,y+.042,z+side*d*.48,w,.036,.033)
    b.box(paint,x+side*w*.259,y+.041,z,.023,.027,d)
    for(const q of sides)b.cyl(m.silver,x+side*w*.446,y+.055,z+q*d*.443,.014,.018,'y',6)
  }
  for(let j=-6;j<=6;j++)b.box(m.rubber,x+j*w*.073,y+.043,z,.009,.008,d)
}
