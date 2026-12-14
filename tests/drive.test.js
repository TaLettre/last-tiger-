import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Tank } from '../src/entities/tank.js'
import { Input } from '../src/core/input.js'
import { trackSpec } from '../src/assets/track-path.js'

const materials=new Proxy({},{
  get(t,k){
    return t[k]??=new T.MeshStandardMaterial()
  }
})
const scene=new T.Scene()
const empty={world:{heightAt:()=>0,blocks:[]},units:[],fx:{emit(){}}}
const input=Object.create(Input.prototype)
const types=['tiger','sherman','elite','t34','is2']
const units=types.map(type=>new Tank(scene,materials,type))
const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<eps,`${x} vs ${y}`)
const temp=new T.Matrix4()
function check(part,i,a,x,y,z){
  for(const mesh of part){
    mesh.getMatrixAt(i,temp)
    near(temp.elements[5],Math.cos(a))
    near(temp.elements[6],Math.sin(a))
    near(temp.elements[12],x)
    near(temp.elements[13],y)
    near(temp.elements[14],z)
    near(temp.determinant(),1)
  }
  assert.ok(part.length)
}

test('S+A backs left, S+D backs right, W and stationary pivot retain their original directions',()=>{
  const u=units[0]
  for(const side of [-1,1])for(const motion of [-1,0,1]){
    u.reset(0,0,0)
    input.keys=new Set([side<0?'KeyA':'KeyD',motion<0?'KeyS':motion>0?'KeyW':''])
    for(let i=0;i<72;i++)u.drive(input.forward,input.steering,1/60,empty)
    assert.ok(u.yaw*side*(motion||1)>.45)
    if(motion===0)near(u.pos.length(),0)
    else {
      assert.ok(u.pos.x*side>.32)
      assert.ok(u.pos.z*motion< -1.75)
    }
  }
  input.keys=new Set(['KeyA','KeyD','KeyS'])
  assert.equal(input.steering,0)
})

test('AI steering already specifies a yaw direction, including during retreat',()=>{
  for(const u of units.slice(1)){
    u.reset(0,0,0)
    for(let i=0;i<45;i++)u.drive(-.7,1,1/60,empty)
    assert.ok(u.yaw>0 && u.speed<0)
  }
})

test('both end wheels, hubs and all road wheels use their own track distance in both directions',()=>{
  for(const u of units){
    const {gear:g,spec:s}=u.model
    u.reset(0,0,2.19)
    for(const [travel,turn] of [[0,0],[.226,0],[-.339,0],[.918,.43],[0,-.312],[0,.751],[137.213,-9.117]]){
      u.model.roll(travel,turn)
      for(let j=0;j<2;j++){
        const sign=2*j-1,x=sign*s.x,d=travel-x*turn
        check(g.driveWheel,j,-d/s.front.spinRadius,x,s.front.y,s.front.z)
        check(g.idlerWheel,j,-d/s.rear.r,x,s.rear.y,s.rear.z)
        const rows=s.tiger?2:1
        for(let k=0;k<s.count*rows;k++){
          const index=j*s.count*rows+k
          const a=-d/s.r+Math.floor(k/rows)*.47
          for(const wheel of g.wheel){
            wheel.getMatrixAt(index,temp)
            near(temp.elements[5],Math.cos(a))
            near(temp.elements[6],Math.sin(a))
          }
        }
        for(const group of Object.values(g))for(const mesh of group){
          assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
        }
      }
    }
  }
})

test('links wrap continuously and both rows follow the lower road tangent',()=>{
  for(const type of types){
    const spec=trackSpec(type), {samples:buf,length,resolution}=spec
    near(buf[0],buf.at(-3)); near(buf[1],buf.at(-2))
    near(buf[2]-buf.at(-1),2*Math.PI)
    near(spec.front.spinRadius*2*Math.PI,spec.pitch*spec.teeth)
    let floor=Infinity
    for(let k=3;k<buf.length;k+=3){
      floor=Math.min(floor,buf[k])
      const dy=buf[k]-buf[k-3],dz=buf[k+1]-buf[k-2],a=(buf[k+2]+buf[k-1])/2
      near(Math.hypot(dy,dz),length/resolution,.00005)
      near(Math.cos(a)*dy+Math.sin(a)*dz,0,.0001)
    }
    near(floor,.074)
  }
})

test('a stopped hull, a reset and a pooled clone cannot leave stale wheel phases',()=>{
  for(const u of units){
    const sibling=new Tank(scene,materials,u.type)
    const frozen=sibling.model.gear.driveWheel[0].instanceMatrix.array.slice()
    u.reset(0,0,2.94)
    const initial=u.model.shoes[0].instanceMatrix.array.slice()
    u.drive(.8,-.51,1/30,empty)
    assert.notDeepEqual(initial,u.model.shoes[0].instanceMatrix.array)
    assert.deepEqual(sibling.model.gear.driveWheel[0].instanceMatrix.array,frozen)
    u.reset(0,0,-1.8)
    assert.deepEqual(initial,u.model.shoes[0].instanceMatrix.array)
    const version=u.model.gear.driveWheel[0].instanceMatrix.version
    u.drive(0,0,1/30,empty)
    assert.equal(u.model.gear.driveWheel[0].instanceMatrix.version,version)
  }
})
