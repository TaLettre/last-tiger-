// A continuous loop in the local YZ plane. The upper run travels toward -Z.
// Build once per variant, then sample at fixed distances, not fixed angles.
const PI = Math.PI
const RESOLUTION = 1024
export function trackPath({front, rear, roadZ, r, sag}) {
  const points = []
  let length = 0
  function put(y,z,a) {
    const last=points.at(-1)
    if(last) length+=Math.hypot(y-last.y,z-last.z)
    points.push({y,z,a,length})
  }
  function arc(w, from, to) {
    const n = Math.max(1, Math.ceil((from-to)*48))
    for (let j=0;j<=n;j++){
      const a=from+(to-from)*j/n
      put(w.y+w.r*Math.cos(a), w.z+w.r*Math.sin(a),a)
    }
  }
  // Common lower tangent, including unequal radii at each end.
  function slope(a,b){
    const dy=b.y-a.y,dz=b.z-a.z
    return -PI-Math.atan2(dy,dz)+Math.asin((b.r-a.r)/Math.hypot(dy,dz))
  }
  const first={y:r+.114,z:-roadZ,r:r+.04}
  const last={...first,z:roadZ}
  const enter=slope(front,first),leave=slope(last,rear)
  arc(front,0,enter)
  arc(first,enter,-PI)
  arc(last,-PI,leave)
  arc(rear,leave,-2*PI)
  const top = rear.y+rear.r, dy=front.y+front.r-top, span=rear.z-front.z
  for(let i=1;i<=128;i++){
    const t=i/128
    const height=top+dy*t*t*(3-2*t)-sag*Math.sin(PI*t)**2
    const slope=(dy*6*t*(1-t)-sag*PI*Math.sin(2*PI*t))/span
    put(height,rear.z-span*t,Math.atan(slope)-2*PI)
  }
  const samples = new Float32Array(3*(RESOLUTION+1))
  for(let i=0,j=1;i<=RESOLUTION;i++){
    const distance=length*i/RESOLUTION
    while(j<points.length-1 && points[j].length<distance)j++
    const a=points[j-1], b=points[j], t=(distance-a.length)/(b.length-a.length)
    samples[3*i]=a.y+(b.y-a.y)*t
    samples[3*i+1]=a.z+(b.z-a.z)*t
    samples[3*i+2]=a.a+(b.a-a.a)*t
  }
  return {length, samples, resolution:RESOLUTION}
}

export function trackSpec(type) {
  const tiger=type==='tiger', easy=type==='elite'
  const heavy=type==='is2', soviet=heavy||type==='t34'
  const spec=heavy?{
    x:1.443,width:.71,r:.369,roadZ:2.037,count:6,sag:.059,
    front:{z:-2.983,y:.802,r:.433},rear:{z:2.946,y:.771,r:.441},
  }:soviet?{
    x:1.283,width:.579,r:.461,roadZ:1.928,count:5,sag:.043,
    front:{z:-2.783,y:.756,r:.395},rear:{z:2.762,y:.765,r:.401},
  }:tiger?{
    x:1.403, width:.78, r:.454, roadZ:1.904, count:8, sag:.088,
    front:{z:-2.794,y:.776,r:.445},rear:{z:2.737,y:.699,r:.415},
  }:{
    x:easy?1.139:1.121,width:easy?.618:.478,r:easy?.321:.312,roadZ:1.623,count:6,sag:.04,
    front:{z:-2.343,y:.702,r:.369},rear:{z:2.331,y:.678,r:.339},
  }
  const path=trackPath(spec)
  const links=Math.round(path.length/(tiger?.164:easy?.143:.152))
  const pitch=path.length/links
  const teeth=Math.round(2*PI*spec.front.r/pitch)
  // Match the pitch exactly so the rotating teeth stay at the same link gaps.
  spec.front.spinRadius=teeth*pitch/(2*PI)
  return {...spec,...path,links,pitch,teeth,tiger,easy,soviet,heavy}
}
