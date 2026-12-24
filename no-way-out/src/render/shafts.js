// Sichtbare Lichtschächte unter Deckenleuchten: weiche, additive Kegel im Dunst, die mit der Leuchte flackern.
// Alle Schächte eines Levels sind ein einziges InstancedMesh; die Farbe je Instanz trägt die aktuelle Helligkeit.
import * as THREE from 'three';

const tmpC = new THREE.Color();
export class LightShafts {
  constructor(level, root) {
    const g = level.grid;
    this.list = level.lights.fixtures.filter((f) => f.shaft);
    if (!this.list.length) return;
    // Kegelstumpf: oben schmal (Leuchte), unten breit; Einheitsgröße, y von 0 (oben) bis −1 (unten)
    const geo = new THREE.CylinderGeometry(0.34, 1, 1, 22, 6, true); geo.translate(0, -0.5, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        varying float vT; varying vec3 vN, vV, vC, vP;
        void main(){
          vT = -position.y;
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(1.0);
          #endif
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vN = normalize(mat3(viewMatrix) * mat3(instanceMatrix) * normal); vV = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; varying float vT; varying vec3 vN, vV, vC, vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
        float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){
          float d = length(vV);
          float edge = pow(abs(dot(normalize(vN), vV / d)), 2.2);                 // weiche Ränder
          float fall = pow(1.0 - vT, 1.7) * smoothstep(0.0, 0.05, vT);            // nach unten auslaufend
          float near = smoothstep(0.5, 2.2, d) * smoothstep(26.0, 14.0, d);        // nicht vor der Nase, nicht endlos
          float haze = 0.55 + 0.75 * n(vP * 1.7 + vec3(uTime * 0.05, -uTime * 0.03, uTime * 0.04));
          gl_FragColor = vec4(vC * edge * fall * near * haze * 0.15, 1.0);
        }`,
    });
    const im = this.im = new THREE.InstancedMesh(geo, this.mat, this.list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    this.list.forEach((f, i) => {
      const k = g.idx(Math.floor(f.x), Math.floor(f.z)), hgt = Math.max(1.2, Math.min(5, f.y - g.floorY[k] + 0.1)), s = f.shaft, r = hgt * 0.42;
      m.compose(new THREE.Vector3(f.x, f.y - 0.05, f.z), q, new THREE.Vector3(r + s.w, hgt, r + s.d));
      im.setMatrixAt(i, m); im.setColorAt(i, tmpC.set(0, 0, 0));
    });
    im.frustumCulled = false; im.renderOrder = 4; im.name = 'shafts';
    root.add(im);
  }
  update(dt, lights) {
    if (!this.im) return;
    this.mat.uniforms.uTime.value += dt;
    this.list.forEach((f, i) => { const v = f.on && lights.powered(f) ? f.cur : 0; this.im.setColorAt(i, tmpC.copy(f.color).multiplyScalar(v * Math.min(1.6, f.intensity / 7))); });
    this.im.instanceColor.needsUpdate = true;
  }
}
