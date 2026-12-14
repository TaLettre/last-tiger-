import * as T from 'three'
import { noise } from '../assets/textures.js'
import { inRiver } from './layout.js'

// Planar highlights use the same world-space sources as the flame sprites.
// The roughness texture breaks the streaks over individual wet stones.
function wetRoad(m) {
  const sources = (m.road.userData.fires = Array.from({ length: 6 }, () => new T.Vector4()))
  m.road.onBeforeCompile = (shader) => {
    shader.uniforms.embers = { value: sources }
    shader.vertexShader =
      'varying vec3 roadPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      roadPoint = (modelMatrix * vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      'varying vec3 roadPoint; uniform vec4 embers[6];\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float moisture=1.-smoothstep(.13,.76,roughnessFactor);
      vec3 V=normalize(cameraPosition-roadPoint);
      vec2 along=normalize(V.xz+vec2(.00001));
      vec2 lateral=vec2(-along.y,along.x);
      float glow=0.;
      for(int j=0;j<6;j++){
        vec4 lamp=embers[j];
        vec2 delta=lamp.xz-roadPoint.xz;
        float scale=max(.65,lamp.w);
        float edge=dot(delta,lateral)/scale;
        float run=dot(delta,along)/scale;
        float reflection=run*V.y+max(0.,lamp.y-roadPoint.y)*length(V.xz)/scale;
        glow+=exp(-2.3*edge*edge-.33*reflection*reflection)*smoothstep(-1.,1.,-run)/(1.+.10*run*run);
      }
      outgoingLight+=vec3(1.82,.387,.048)*glow*moisture*mix(.51,1.21,1.-V.y);
      #include <opaque_fragment>
    `,
      )
  }
}
export function pavement(city) {
  const { m, scene } = city
  const ash = noise(32, 146)
  wetRoad(m)
  m.road.vertexColors = true
  for (const tex of new Set([m.road.map, m.road.bumpMap, m.road.roughnessMap])) tex.repeat.set(1, 1)
  // One metre samples, including the deformed crater floors. The index buffer ends exactly
  // at the quay, leaving the water below each arch exposed to the sky.
  for (let u = -5; u < 5; u++)
    for (let v = -5; v < 5; v++) {
      const detailed =
        u === 2 ||
        u === 3 ||
        city.pits.some((p) => Math.abs(p.x - u * 60 - 30) < 36 && Math.abs(p.z - v * 60 - 30) < 36)
      const resolution = detailed ? 60 : 10
      const plane = new T.PlaneGeometry(60, 60, resolution, resolution).rotateX(-Math.PI / 2)
      const { position: p, uv } = plane.attributes
      const colors = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + 60 * u + 30,
          z = p.getZ(i) + 60 * v + 30
        const depth = city.heightAt(x, z)
        p.setXYZ(i, x, depth, z)
        uv.setXY(i, x / 8.31, -z / 8.31)
        const shade = (1 + depth * 1.48) * (0.69 + 0.54 * ash(x / 530, z / 530))
        colors.setXYZ(i, shade, shade, shade)
      }
      if (u === 2 || u === 3) {
        const ix = plane.index.array,
          kept = []
        for (let k = 0; k < ix.length; k += 6) {
          const x = (p.getX(ix[k]) + p.getX(ix[k + 2])) * 0.5,
            z = (p.getZ(ix[k]) + p.getZ(ix[k + 3])) * 0.5
          if (!inRiver(x, z)) for (let i = 0; i < 6; i++) kept.push(ix[k + i])
        }
        plane.setIndex(kept)
      }
      plane.setAttribute('color', colors)
      plane.computeVertexNormals()
      const floor = new T.Mesh(plane, m.road)
      floor.receiveShadow = true
      scene.add(floor)
    }
}
