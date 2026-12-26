// Materialbibliothek + "Grid-Shadow"-Shader-Patch: Punktlichter werden im Fragment-Shader
// über das Weltraster gegen Wände/geschlossene Türen geprüft – kein Licht dringt durch Wände.
import * as THREE from 'three';
import { getTex } from './textures.js';
import { SURF, getPhoto, photoInfo } from './photo.js';

export const GRID_UNIFORMS = {
  uGridTex: { value: null },
  uGridSize: { value: new THREE.Vector2(1, 1) },
  uCamWorld: { value: new THREE.Matrix4() },
  uGridOn: { value: 1 },
  uAmbTex: { value: null },
  uAmbScale: { value: 2.9 },
  uOccTex: { value: null },
  // Bodenspiegelung (mirror.js): x Höhe der Ebene, y Stärke, z gröbste Unschärfestufe, w Helligkeit
  uMirTex: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMir: { value: new THREE.Vector4(0, 0, 4, 1) },
  uTime: { value: 0 },
  uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) },   // Wellenringe: x, z, Startzeit, Stärke
};
let ripN = 0;
// Wellenring auf dem Wasser (Schritte, Einschläge)
export function ripple(x, z, amp = 1) { GRID_UNIFORMS.uRip.value[ripN++ % 8].set(x, z, GRID_UNIFORMS.uTime.value, amp); }

const GLSL_FUNC = /* glsl */`
uniform sampler2D uGridTex;
uniform vec2 uGridSize;
uniform mat4 uCamWorld;
uniform float uGridOn;
uniform sampler2D uAmbTex;
uniform float uAmbScale;
float nwoR = 1.0;     // Faktor auf die Rauheit (Abnutzung, Feuchtigkeit)
float nwoWet = 0.0;   // Pfütze: glatt und spiegelnd
#if NWO_Q > 0
uniform sampler2D uMaskW;
uniform sampler2D uEnvTex;
uniform float uEnvGain;
uniform float uGrime;
uniform sampler2D uOccTex;
// Umgebungsbild (Mittelwert 1) in Blickrichtung d, unscharf je nach Rauheit
vec3 nwoEnv( vec3 d, float lod ) {
  vec2 uv = vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, asin( clamp( d.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 );
  vec3 c = textureLod( uEnvTex, uv, lod ).rgb;
  return c * c * 12.0;
}
#endif
vec3 nwoAmbAt( vec2 p ) { vec3 a = texture2D( uAmbTex, p / uGridSize ).rgb; return a * a * uAmbScale; }
vec3 nwoAmbient( vec3 posView, vec3 nrmView ) {
  vec3 pw = ( uCamWorld * vec4( posView, 1.0 ) ).xyz;
  vec3 nw = normalize( mat3( uCamWorld ) * nrmView );
  vec3 a = nwoAmbAt( pw.xz + nw.xz * 0.45 );
  float up = nw.y > 0.5 ? 1.0 : ( nw.y < -0.5 ? 0.7 : 0.85 );
#if NWO_Q > 0
  return a * up * mix( vec3( 1.0 ), nwoEnv( nw, 6.0 ), 0.45 );   // Raumlicht mit Richtung statt flacher Aufhellung
#else
  return a * up;
#endif
}
#if NWO_Q > 0
// Spiegelung der Umgebung, gefärbt und gedimmt mit dem Licht, das am gespiegelten Ort wirklich brennt
vec3 nwoReflect( vec3 posView, vec3 nrmView, vec3 viewDir, float rough ) {
  vec3 pw = ( uCamWorld * vec4( posView, 1.0 ) ).xyz;
  vec3 r = mat3( uCamWorld ) * reflect( - viewDir, nrmView );
  return nwoEnv( r, sqrt( rough ) * 6.0 ) * nwoAmbAt( pw.xz + r.xz * 1.6 ) * 0.42 * uEnvGain;
}
#if defined( NWO_WORLD ) || defined( NWO_WATER )
uniform sampler2D uMirTex;
uniform mat4 uMirM;
uniform vec4 uMir;
// Gespiegelte Szene statt des allgemeinen Umgebungsbilds, je rauer der Boden, desto verwaschener (senkrecht gestreckt)
vec3 nwoMirror( vec3 rad, vec3 posView, vec3 nrmView, float rough ) {
  if ( uMir.y <= 0.0 ) return rad;
  vec3 pw = ( uCamWorld * vec4( posView, 1.0 ) ).xyz, nw = mat3( uCamWorld ) * nrmView;
  float k = uMir.y * ( 1.0 - smoothstep( 0.4, 0.92, rough ) );
  if ( abs( pw.y - uMir.x ) > 0.05 || nw.y < 0.6 || k < 0.01 ) return rad;
  vec4 q = uMirM * vec4( pw, 1.0 ); vec2 uv = q.xy / q.w + nw.xz * vec2( 0.05, 0.09 );
  float lod = sqrt( rough ) * uMir.z * 0.8, s = rough * 0.045;
  vec3 m = textureLod( uMirTex, uv, lod ).rgb * 0.34;
  m += ( textureLod( uMirTex, uv + vec2( s * 0.3, s ), lod ).rgb + textureLod( uMirTex, uv - vec2( s * 0.3, s ), lod ).rgb ) * 0.21;
  m += ( textureLod( uMirTex, uv + vec2( - s * 0.4, s * 2.2 ), lod + 0.4 ).rgb + textureLod( uMirTex, uv - vec2( - s * 0.4, s * 2.2 ), lod + 0.4 ).rgb ) * 0.12;
  return mix( rad, min( m, vec3( 9.0 ) ) * uMir.w, k );
}
#endif
#ifdef NWO_WATER
uniform float uTime;
uniform vec4 uRip[ 8 ];
float nwoWave( vec2 p ) { return texture2D( uMaskW, p * 0.19 + uTime * vec2( 0.011, 0.007 ) ).a * 0.6 + texture2D( uMaskW, p.yx * 0.43 - uTime * vec2( 0.017, 0.013 ) ).a * 0.4; }
// Wasseroberfläche: langsam ziehende Kräuselung und Ringe um Schritte
vec3 nwoWaterN( vec3 p ) {
  vec2 e = vec2( 0.09, 0.0 ); float h = nwoWave( p.xz );
  vec2 g = vec2( nwoWave( p.xz + e ) - h, nwoWave( p.xz + e.yx ) - h ) * 1.1;
  for ( int i = 0; i < 8; i ++ ) {
    vec4 r = uRip[ i ]; float a = uTime - r.z; if ( a > 3.5 || r.w <= 0.0 ) continue;
    vec2 d = p.xz - r.xy; float l = length( d ) + 0.001, w = l - a * 1.15;
    g += d / l * sin( w * 21.0 ) * exp( - w * w * 13.0 ) * exp( - a * 1.35 ) * r.w * 0.5;
  }
  return normalize( vec3( - g.x, 1.0, - g.y ) );
}
#endif
#ifdef NWO_WORLD
uniform float uDirt;
// Schmutz, Laufspuren, Nässe – im Weltraum, damit sich nichts sichtbar wiederholt. vColor: r = Ecken-Verdunklung,
// Wände: g = Höhe über dem Boden, b = Abstand zur Decke; Böden: b = Nässe
void nwoGrime( inout vec3 c ) {
  vec3 p = ( uCamWorld * vec4( - vViewPosition, 1.0 ) ).xyz;
  vec3 n = mat3( uCamWorld ) * normalize( vNormal );
  float k = uGrime * uDirt;
  if ( n.y > 0.5 ) {
    float a = texture2D( uMaskW, p.xz * 0.083 ).a, b = texture2D( uMaskW, p.zx * 0.31 + 0.37 ).a, m = a * 0.62 + b * 0.38;
    c *= mix( 1.0, 0.6 + 0.68 * m, k );
    c *= mix( vec3( 1.0 ), vec3( 0.62, 0.56, 0.47 ), smoothstep( 0.58, 0.86, b ) * k * 0.6 );
    nwoR = mix( 1.0, 1.22 - 0.55 * b, k );
    c *= 1.0 - 0.72 * texture2D( uOccTex, p.xz / uGridSize ).r;
    float w = vColor.b;
    if ( w > 0.0 ) { nwoWet = smoothstep( 0.74 - w * 0.2, 0.8 - w * 0.2, m ) * w; c *= 1.0 - 0.42 * max( nwoWet, w * 0.45 ); nwoR *= 1.0 - 0.3 * w; }
  } else if ( n.y < - 0.5 ) {
    float a = texture2D( uMaskW, p.xz * 0.071 + 0.21 ).a, b = texture2D( uMaskW, p.zx * 0.23 ).a;
    float ring = smoothstep( 0.62, 0.7, a ) * ( 1.0 - 0.55 * smoothstep( 0.72, 0.84, a ) );
    c *= mix( vec3( 1.0 ), vec3( 0.66, 0.53, 0.35 ), ring * k * 0.75 );
    c *= mix( 1.0, 0.78 + 0.34 * b, k );
  } else {
    bool ax = abs( n.x ) > 0.5; float u = ax ? p.z : p.x, q = ax ? p.x : p.z, hF = vColor.g, hC = vColor.b;
    float sel = texture2D( uMaskW, vec2( u * 0.052, q * 0.137 + 0.5 ) ).a;
    float reach = 0.7 + 2.3 * texture2D( uMaskW, vec2( u * 0.19 + 0.13, q * 0.07 ) ).a;   // jede Laufspur endet woanders
    float run = texture2D( uMaskW, vec2( u * 0.41, 1.0 - hC * 0.34 ) ).r * ( 1.0 - smoothstep( reach * 0.45, reach, hC ) ) * smoothstep( 0.54, 0.84, sel );
    float rise = texture2D( uMaskW, vec2( u * 0.5, hF * 0.6 ) ).b * ( 1.0 - smoothstep( 0.4, 1.5, hF ) );
    float cl = texture2D( uMaskW, vec2( u, p.y ) * 0.21 + q * 0.071 ).a;
    c *= mix( 1.0, 0.74 + 0.44 * cl, k );
    c *= mix( vec3( 1.0 ), vec3( 0.33, 0.265, 0.18 ), clamp( run * 1.05, 0.0, 0.85 ) * k );
    c *= mix( vec3( 1.0 ), vec3( 0.32, 0.285, 0.23 ), rise * 0.75 * k );
    nwoR = 1.0 - 0.4 * run * k;
    if ( hF < 1.6 ) c *= 1.0 - 0.6 * texture2D( uOccTex, ( p.xz + n.xz * 0.16 ) / uGridSize ).r * ( 1.0 - smoothstep( 0.5, 1.6, hF ) );
  }
}
#endif
#ifdef NWO_PROP
uniform sampler2D uMaskP;
uniform vec2 uWear;   // x Staub/Schmutz, y Kratzer
varying vec3 vNwoP;
varying vec3 vNwoN;
void nwoWearF( inout vec3 c ) {
  vec3 a = abs( vNwoN ); vec2 q = a.y > max( a.x, a.z ) ? vNwoP.xz : ( a.x > a.z ? vNwoP.zy : vNwoP.xy );
  vec4 m = texture2D( uMaskP, q * 0.85 + 0.13 ); float cl = texture2D( uMaskP, q * 0.31 + 0.47 ).a;
  float d = m.r * smoothstep( 0.3, 0.8, cl + ( a.y > 0.7 ? 0.12 : 0.0 ) );
  c *= mix( vec3( 1.0 ), vec3( 0.5, 0.45, 0.38 ), clamp( d * uWear.x, 0.0, 0.9 ) );
  c = mix( c, c * 1.55 + 0.02, m.g * smoothstep( 0.45, 0.75, 1.0 - cl ) * uWear.y );
  nwoR = 1.0 + ( m.b - 0.35 ) * 0.45 + d * 0.35;
}
#endif
#endif
#if defined( NWO_FACADE ) && !( defined( NWO_WATER ) && NWO_Q > 0 )
uniform float uTime;
#endif
#ifdef NWO_PACKED
uniform vec4 uPk;     // x Relief-Faktor, y/z Rauheit von/bis, w Reliefstärke
#endif
#ifdef NWO_DETAIL
uniform sampler2D uDetC;
uniform sampler2D uDetN;
uniform vec3 uDetM;   // 1 / mittlere Farbe
uniform vec4 uDetS;   // xy Maßstab, z Stärke Farbe, w Reliefstärke
uniform vec3 uDetR;   // x Mittel, y Spanne der Rauheit, z Stärke
#endif
float nwoGridVis( vec3 posView, vec3 nrmView, vec3 lightView ) {
  if ( uGridOn < 0.5 ) return 1.0;
  vec3 pw = ( uCamWorld * vec4( posView, 1.0 ) ).xyz;
  vec3 nw = normalize( mat3( uCamWorld ) * nrmView );
  vec3 lw = ( uCamWorld * vec4( lightView, 1.0 ) ).xyz;
  vec2 a = pw.xz + nw.xz * 0.07;
  vec2 d = lw.xz - a;
  float len = length( d );
  if ( len < 0.05 ) return 1.0;
  float steps = min( ceil( len * 2.6 ), 40.0 );
  vec2 inc = d / steps;
  vec2 p = a + inc * 0.5;
  for ( int s = 0; s < 40; s ++ ) {
    if ( float( s ) >= steps - 0.5 ) break;
    float occ = texture2D( uGridTex, ( floor( p ) + 0.5 ) / uGridSize ).r;
    if ( occ > 0.5 ) return 0.0;
    p += inc;
  }
  return 1.0;
}
`;

let SURF_Q = 1;
const patched = new Set();
// Stufe der Oberflächeneffekte: 0 = aus (Qualität „Niedrig“), 1 = an
export function setSurfaceQuality(q) {
  if (q === SURF_Q) return;
  SURF_Q = q;
  for (const r of patched) { const m = r.deref(); if (!m) { patched.delete(r); continue; } m.defines.NWO_Q = q; m.needsUpdate = true; }
}
export const trackSurface = (m) => patched.add(new WeakRef(m));
const MAP_N = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
export function patchGrid(mat, extra = null, defs = null) {
  if (mat.userData.nwoPatched) return mat;
  mat.userData.nwoPatched = true;
  mat.defines = { ...(mat.defines || {}), NWO_Q: SURF_Q, ...(defs || {}) };
  patched.add(new WeakRef(mat));
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    if (prev) prev(shader, r);
    Object.assign(shader.uniforms, GRID_UNIFORMS, SURF, extra || {});
    if (defs && defs.NWO_PROP !== undefined) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNwoP; varying vec3 vNwoN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNwoP = position; vNwoN = normal;');
    }
    shader.fragmentShader = '#ifndef NWO_Q\n#define NWO_Q 0\n#endif\n' + shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + GLSL_FUNC)
      .replace('#include <color_fragment>', `
#ifdef USE_COLOR
  #ifdef NWO_WORLD
  diffuseColor.rgb *= vColor.r;
  #else
  diffuseColor.rgb *= vColor;
  #endif
#endif
#ifdef NWO_DETAIL
  diffuseColor.rgb *= mix( vec3( 1.0 ), texture2D( uDetC, vMapUv * uDetS.xy ).rgb * uDetM, uDetS.z );
#endif
#if NWO_Q > 0
  #ifdef NWO_WORLD
  nwoGrime( diffuseColor.rgb );
  #endif
  #ifdef NWO_PROP
  nwoWearF( diffuseColor.rgb );
  #endif
#endif`)
      .replace('#include <roughnessmap_fragment>', `
float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  #ifdef NWO_PACKED
  roughnessFactor *= mix( uPk.y, uPk.z, texture2D( roughnessMap, vRoughnessMapUv ).b );
  #else
  roughnessFactor *= texture2D( roughnessMap, vRoughnessMapUv ).g;
  #endif
#endif
#ifdef NWO_DETAIL
  roughnessFactor *= 1.0 + ( texture2D( uDetN, vMapUv * uDetS.xy ).b - uDetR.x ) * uDetR.z;
#endif
roughnessFactor = mix( clamp( roughnessFactor * nwoR, 0.045, 1.0 ), 0.06, nwoWet );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef NWO_FACADE
  { vec2 fw = floor( vEmissiveMapUv * vec2( 2.0, 4.0 ) ); vec3 fh = fract( sin( vec3( dot( fw, vec2( 12.9898, 78.233 ) ), dot( fw, vec2( 39.346, 11.135 ) ), dot( fw, vec2( 73.156, 52.235 ) ) ) ) * 43758.5453 );
  vec3 fc = fh.y < 0.7 ? vec3( 1.0, 0.66, 0.34 ) : fh.y < 0.86 ? vec3( 1.0, 0.84, 0.62 ) : vec3( 0.42, 0.6, 1.0 ) * ( 0.62 + 0.38 * sin( uTime * 7.0 + fh.z * 40.0 ) * sin( uTime * 2.3 + fh.x * 60.0 ) );
  totalEmissiveRadiance *= step( fh.x, NWO_FACADE ) * fc * ( 0.4 + 0.75 * fh.z ); }
#endif`)
      .replace('#include <metalnessmap_fragment>', `
float metalnessFactor = metalness;
#ifdef NWO_METALT
  metalnessFactor *= texture2D( roughnessMap, vRoughnessMapUv ).a;
#endif`)
      // Entartete Dreiecke liefern Normalen der Länge 0; ohne diesen Schutz entstünden ungültige Bildpunkte
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
if ( ! ( dot( normal, normal ) > 0.5 ) ) { normal = vec3( 0.0, 0.0, 1.0 ); nonPerturbedNormal = normal; }`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(MAP_N, `
#ifdef NWO_PACKED
  vec3 mapN = vec3( ( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0 ) * uPk.x * uPk.w, 1.0 );
  mapN.z = sqrt( max( 0.08, 1.0 - dot( mapN.xy, mapN.xy ) ) );
#else
  ${MAP_N}
#endif
#ifdef NWO_DETAIL
  mapN.xy += ( texture2D( uDetN, vMapUv * uDetS.xy ).xy * 2.0 - 1.0 ) * uDetS.w;
#endif
`) + `
normal = normalize( mix( normal, nonPerturbedNormal, nwoWet * 0.93 ) );
#if defined( NWO_WATER ) && NWO_Q > 0
normal = normalize( ( viewMatrix * vec4( nwoWaterN( ( uCamWorld * vec4( - vViewPosition, 1.0 ) ).xyz ), 0.0 ) ).xyz );
#endif`)
      .replace(
        '#include <lights_fragment_begin>',
        // Zurückgeworfenes Licht der Lampe (erkennbar am Abfall 1,5) hellt nur auf, es darf keinen Glanzpunkt setzen
        'vec3 nwoSpec;\n' + THREE.ShaderChunk.lights_fragment_begin.replace(
          'getPointLightInfo( pointLight, geometryPosition, directLight );',
          'getPointLightInfo( pointLight, geometryPosition, directLight );\n\t\tdirectLight.color *= nwoGridVis( geometryPosition, geometryNormal, pointLight.position );\n\t\tnwoSpec = reflectedLight.directSpecular;'
        ).replace(/(pointLightShadow[\s\S]*?RE_Direct\( directLight[^;]*;)/, '$1\n\t\tif ( pointLight.decay < 1.6 ) reflectedLight.directSpecular = nwoSpec;')
      )
      .replace('#include <lights_fragment_end>', `
#if defined( RE_IndirectDiffuse )
  irradiance += nwoAmbient( geometryPosition, geometryNormal );
#endif
#if defined( RE_IndirectSpecular ) && NWO_Q > 0
  radiance += nwoReflect( geometryPosition, geometryNormal, geometryViewDir, material.roughness );
  #if defined( NWO_WORLD ) || defined( NWO_WATER )
  radiance = nwoMirror( radiance, geometryPosition, geometryNormal, material.roughness );
  #endif
#endif
#include <lights_fragment_end>`);
  };
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => prevKey() + '|nwoGrid3';
  return mat;
}

const lib = new Map();

function std(params, extra = null, defs = null) {
  const m = new THREE.MeshStandardMaterial(params);
  return patchGrid(m, extra, defs);
}
function texMat(kind, topts, params = {}, repeat = [1, 1], extra = null, defs = null) {
  const t = getTex(kind, topts);
  const p = { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, ...params };
  if (t.emissiveMap && params.emissiveOn) { p.emissiveMap = t.emissiveMap; p.emissive = new THREE.Color(0xffffff); p.emissiveIntensity = params.emissiveIntensity ?? 1; }
  delete p.emissiveOn;
  const dn = detailNow;
  const m = std(p, dn ? { ...(extra || {}), ...dn[0] } : { uDirt: { value: 0.8 }, ...(extra || {}) }, dn ? { ...(defs || {}), ...dn[1] } : defs);
  if (repeat[0] !== 1 || repeat[1] !== 1) {
    // Texturen sind gemeinsam genutzt: Wiederholung über UV-Skalierung im Geometriebau, hier nur Info
    m.userData.repeat = repeat;
  }
  return m;
}
// Wasser: dunkel, glatt, spiegelt den Raum, mit Kräuselung und Schrittringen
export function waterMat(color) {
  const m = std({ color, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.88, depthWrite: false }, null, { NWO_WATER: '' });
  m.name = 'water';
  m.emissive = new THREE.Color(color); m.emissiveIntensity = SURF_Q ? 0.16 : 0.45;   // bleibt auch im Dunkeln als Wasser lesbar
  return m;
}
// Material eines 3D-Modells: Farbe, gepacktes Relief (x, y, Rauheit, Metall) und die gemeinsame Raumbeleuchtung
export function modelMaterial(tex, d, o = {}) {
  const m = std({ map: tex.c, normalMap: tex.n, roughnessMap: tex.n, color: o.tint ?? 0xffffff, roughness: o.rough ?? 1, metalness: d.mt === 't' ? 1 : d.mt, ...(d.al ? { alphaTest: 0.42, side: THREE.DoubleSide } : {}) },
    { uPk: { value: new THREE.Vector4(d.nk, d.rr[0], d.rr[1], o.relief ?? 1) } }, d.mt === 't' ? { NWO_PACKED: '', NWO_METALT: '' } : { NWO_PACKED: '' });
  if (o.glow) { m.emissive = new THREE.Color(o.glow); m.emissiveIntensity = o.glowK ?? 1; m.emissiveMap = tex.c; }
  return m;
}
const wear = (d = 1, k = 0.6) => ({ uWear: { value: new THREE.Vector2(d, k) } });

// Oberflächen, die ganz aus einem Foto bestehen: [Foto, Zielfarbe (Mittel) oder null, Rauheit-Faktor, Reliefstärke, Schmutz, Meter je Kachel]
const FULL = {
  h_floor: ['vinyl', '#7f8a82', 0.6, 0.55, 0.9], h_floor2: ['vinyl', '#8c8375', 0.6, 0.55, 0.9],
  h_tile_floor: ['tilefloor', '#8d9390', 0.62, 0.9, 0.9, 1.5, 1.7], l_floor: ['vinyl', '#a3aab0', 0.36, 0.35, 0.5, 2.6],
  h_tile_wall: ['tilewhite', '#c9d1cd', 3.2, 0.9, 0.85], h_ceil: ['ceiling', '#aeada2', 1.1, 1, 0.8], l_ceil: ['ceiling', '#bfc4c8', 1, 1, 0.35],
  concrete: ['conc', '#83817a', 1, 1, 0.9], concrete_wall: ['concform', '#8a8880', 1, 0.55, 1], concrete_floor: ['concfloor', '#73716b', 1.05, 1, 1], concrete_dark: ['concrust', '#55534e', 1, 0.8, 0.8],
  s_wall_tile: ['metro', '#b29a62', 0.9, 0.6, 1], s_wall_tile2: ['metro', '#6b8d97', 0.9, 0.6, 1], s_floor: ['tiledirty', '#6a675f', 0.95, 1, 0.8, 2.4],
  gravel: ['ballast', '#5b564e', 1.25, 0.6, 0.8], tunnel: ['concdirty', '#524f49', 1, 1, 1], asphalt: ['asphalt', '#3c3e42', 0.95, 1, 0.8], pavement: ['pavers', '#6d6962', 0.95, 0.7, 0.9],
  brick: ['brick', null, 1.3, 0.8, 0.8], plaster: ['wornwall', '#8a8274', 0.95, 0.9, 0.7],
  terrazzo: ['terrazzo', '#a59e8f', 0.95, 1, 0.9], parquet: ['parquet', '#7a5a3a', 3.6, 1, 0.8], roofing: ['roofing', '#3a3b3d', 0.95, 1, 1], home_ceil: ['paint', '#b9b4a6', 1.4, 0.8, 0.9],
  wood: ['woodfine', '#6a4a30', 0.75, 1.5, 0], wood_light: ['plywood', '#a88a62', 0.85, 1.5, 0], metal_rust: ['rust', null, 1, 0.8, 0.5],
};
// Oberflächen, deren gerechnete Zeichnung (Sockel, Fugen, Muster) bleibt; das Foto liefert Putz, Abnutzung und Relief:
// [Foto, Stärke Farbe, Reliefstärke, Schmutz, Rauheit-Spiel]
const DETAIL = {
  h_wall: ['paint', 1, 0.5, 0.85, 0.5], h_wall_green: ['paint', 1, 0.5, 0.85, 0.5], h_wall_dirty: ['peel', 0.8, 0.8, 1, 0.5], stair_wall: ['paint', 1, 0.5, 0.95, 0.5],
  l_wall: ['paint', 0.5, 0.12, 0.3, 0.3], l_wall_dark: ['paint', 0.5, 0.15, 0.4, 0.3], home_wall: ['oldpaper', 0.7, 0.8, 0.8, 0.4], home_wall2: ['oldpaper', 0.7, 0.8, 0.8, 0.4], home_wall3: ['oldpaper', 0.55, 0.8, 0.8, 0.4],
  facade1: ['wornwall', 0.75, 0.6, 0.9, 0.3], facade2: ['wornwall', 0.65, 0.6, 0.9, 0.3], facade3: ['wornwall', 0.75, 0.6, 0.9, 0.3], train_ext: ['chips', 0.5, 0.3, 0.5, 0.4], train_int: ['chips', 0.35, 0.2, 0.4, 0.4],
  door_h: ['chips', 0.6, 0.5, 0, 0.5], door_h_blood: ['chips', 0.6, 0.5, 0, 0.5], door_metal: ['chips', 0.7, 0.5, 0, 0.5], door_lab: ['chips', 0.35, 0.3, 0, 0.4], metal: ['chips', 0.7, 0.4, 0.7, 0.5], metal_dark: ['chips', 0.7, 0.4, 0.7, 0.5], military: ['chips', 0.7, 0.5, 0, 0.5],
};
for (const c of ['mattress', 'mattress_blood', 'sheet', 'sheet_blood', 'curtain', 'fabric_dark', 'scrubs', 'labcoat', 'soldier', 'gown', 'fabric_seat', 'sandbag']) DETAIL[c] = ['linen', 0, 1.6, 0, 0.2];
const lin = (hex) => new THREE.Color(hex);   // three rechnet Hex-Farben selbst in lineares Licht um
function photoMat(name) {
  const f = FULL[name]; if (!f) return null;
  const ph = getPhoto(f[0]), i = photoInfo(f[0]); if (!ph) return null;
  const color = new THREE.Color(1, 1, 1);
  if (f[1]) { const t = lin(f[1]); color.setRGB(t.r / i.c[0], t.g / i.c[1], t.b / i.c[2]); }
  const m = f[5] || i.m;
  UV_SCALE[name] = [m, m * i.a];
  return std({ map: ph.c, normalMap: ph.n, roughnessMap: ph.n, color, roughness: f[2], metalness: name === 'metal_rust' ? 0.35 : 0 },
    { uPk: { value: new THREE.Vector4(i.n * (f[6] || 1), i.rr[0], i.rr[1], f[3]) }, uDirt: { value: f[4] } }, { NWO_PACKED: '' });
}
function detailOf(name) {
  const d = DETAIL[name]; if (!d) return null;
  const ph = getPhoto(d[0]), i = photoInfo(d[0]); if (!ph) return null;
  const su = UV_SCALE[name] || [2, 2], sv = V_FULL[name] || su[1], k = 1;
  return [{ uDetC: { value: ph.c }, uDetN: { value: ph.n }, uDetM: { value: new THREE.Vector3(k / i.c[0], k / i.c[1], k / i.c[2]) }, uDetS: { value: new THREE.Vector4(su[0] / i.m, sv / (i.m * i.a), d[1], i.n * d[2]) },
    uDetR: { value: new THREE.Vector3((i.r - i.rr[0]) / (i.rr[1] - i.rr[0]), 0, d[4]) }, uDirt: { value: d[3] } }, { NWO_DETAIL: '' }];
}

// Stoffrelief für Figuren: w, h = Größe der Fläche in Metern, die eine UV-Einheit abdeckt
export function clothDetail(w = 0.9, h = 0.6, relief = 1.1) {
  const ph = getPhoto('linen'), i = photoInfo('linen'); if (!ph) return [];
  return [{ uDetC: { value: ph.c }, uDetN: { value: ph.n }, uDetM: { value: new THREE.Vector3(1, 1, 1) }, uDetS: { value: new THREE.Vector4(w / i.m, h / (i.m * i.a), 0, i.n * relief) }, uDetR: { value: new THREE.Vector3((i.r - i.rr[0]) / (i.rr[1] - i.rr[0]), 0, 0.2) }, uDirt: { value: 0 } }, { NWO_DETAIL: '' }];
}

// Definitionen: uvScale = Meter pro Texturwiederholung [u, v]; vFull = Textur deckt volle Wandhöhe ab
export const MATERIAL_DEFS = {
  // Krankenhaus
  h_floor: () => texMat('lino', { color: '#8e9890' }),
  h_floor2: () => texMat('lino', { color: '#9a9184' }),
  h_wall: () => texMat('wallPaint', { color: '#cfcdc2', base: '#4f5552' }),
  h_wall_green: () => texMat('wallPaint', { color: '#a9b8a6', base: '#3e4a42' }),
  h_wall_dirty: () => texMat('wallPaint', { color: '#b8b3a3', base: '#45403a', scuffs: 30, stains: 14 }),
  h_ceil: () => texMat('ceilingTiles', {}),
  h_tile_wall: () => texMat('tiles', { count: 10, color: '#d7dcd8', grout: '#9da29f', rough: 0.18 }),
  h_tile_floor: () => texMat('tiles', { count: 8, color: '#a7aca8', grout: '#5d605e', dirt: true }),
  // Labor
  l_floor: () => texMat('tiles', { count: 4, color: '#b9bec2', grout: '#7c8186', rough: 0.3, jitter: 4 }),
  l_wall: () => texMat('panel', { color: '#e3e6e9' }),
  l_wall_dark: () => texMat('panel', { color: '#8d959c', base: '#3a4046' }),
  l_ceil: () => texMat('metal', { color: '#c9cdd1', rough: 0.6, scratches: 4 }),
  // Beton / Parkhaus
  concrete: () => texMat('concrete', {}),
  concrete_wall: () => texMat('concrete', { color: '#9a9890', formwork: true, cracks: 2 }),
  concrete_floor: () => texMat('concrete', { color: '#7e7d78', stains: 12, stainColor: 'rgba(20,18,14,0.45)', cracks: 4 }),
  concrete_dark: () => texMat('concrete', { color: '#5e5d59', stains: 10 }),
  // U-Bahn
  s_wall_tile: () => texMat('tiles', { count: 16, aspect: 2, offsetRows: true, color: '#c9b37a', grout: '#5a5040', rough: 0.15, dirt: true }),
  s_wall_tile2: () => texMat('tiles', { count: 16, aspect: 2, offsetRows: true, color: '#7f9fa8', grout: '#3e4a4c', rough: 0.15, dirt: true }),
  train_ext: () => texMat('panel', { color: '#d4d6d2', base: '#b0261c' }),
  train_int: () => texMat('panel', { color: '#c8ccc6', base: '#3a4a5a' }),
  s_floor: () => texMat('tiles', { count: 6, color: '#6f6c66', grout: '#3a3834', rough: 0.5, dirt: true }),
  gravel: () => texMat('gravel', {}),
  tunnel: () => texMat('concrete', { color: '#55534e', stains: 16, stainColor: 'rgba(15,14,10,0.5)', cracks: 6 }),
  // Stadt
  asphalt: () => texMat('asphalt', { wet: true }),
  pavement: () => texMat('tiles', { count: 8, color: '#7d7a74', grout: '#4a4844', rough: 0.55, dirt: true }),
  facade1: () => texMat('facade', { color: '#8f877a'  }, { emissiveOn: true, emissiveIntensity: 1.5 }, [1, 1], null, { NWO_FACADE: '0.12' }),
  facade2: () => texMat('facade', { color: '#6f7377'  }, { emissiveOn: true, emissiveIntensity: 1.5 }, [1, 1], null, { NWO_FACADE: '0.08' }),
  facade3: () => texMat('facade', { color: '#9a8064', shop: true  }, { emissiveOn: true, emissiveIntensity: 1.5 }, [1, 1], null, { NWO_FACADE: '0.18' }),
  // Hochhaus
  stair_wall: () => texMat('wallPaint', { color: '#cfc7b0', dado: 'rgba(116,98,62,0.92)', base: '#4a3d28', scuffs: 22, stains: 8 }),
  terrazzo: () => texMat('terrazzo', {}),
  home_wall: () => texMat('wallpaper', { color: '#bfb291', alt: '#a89a76', kind: 'stripes' }),
  home_wall2: () => texMat('wallpaper', { color: '#93a08a', alt: '#74836c', kind: 'floral' }),
  home_wall3: () => texMat('wallpaper', { color: '#a9bccb', alt: '#dfe6ea', kind: 'dots', skirt: '#d8d4c8' }),
  home_ceil: () => texMat('plaster', { color: '#c9c4b6' }),
  parquet: () => texMat('parquet', {}),
  roofing: () => texMat('roofing', {}),
  brick: () => texMat('brick', {}),
  plaster: () => texMat('plaster', {}),
  // Requisiten
  metal: () => texMat('metal', {}, { metalness: 0.6 }),
  metal_dark: () => texMat('metal', { color: '#3c4044', rough: 0.55 }, { metalness: 0.5 }),
  metal_rust: () => texMat('metal', { color: '#6a5a4c', rust: true, rough: 0.7 }, { metalness: 0.3 }),
  steel: () => texMat('metal', { color: '#b8bcc0', brushed: true, rough: 0.3 }, { metalness: 0.85 }),
  chrome: () => std({ color: 0xcfd3d6, metalness: 1, roughness: 0.18 }, wear(), { NWO_PROP: '' }),
  plastic_white: () => std({ color: 0xdedcd6, roughness: 0.45 }, wear(), { NWO_PROP: '' }),
  plastic_grey: () => std({ color: 0x8a8d90, roughness: 0.5 }, wear(), { NWO_PROP: '' }),
  plastic_dark: () => std({ color: 0x2a2c2e, roughness: 0.55 }, wear(), { NWO_PROP: '' }),
  plastic_blue: () => std({ color: 0x3f6c8f, roughness: 0.5 }, wear(), { NWO_PROP: '' }),
  plastic_yellow: () => std({ color: 0xd8b02a, roughness: 0.5 }, wear(), { NWO_PROP: '' }),
  plastic_red: () => std({ color: 0xa02a22, roughness: 0.5 }, wear(), { NWO_PROP: '' }),
  rubber: () => std({ color: 0x111111, roughness: 0.9 }, wear(), { NWO_PROP: '' }),
  mattress: () => texMat('cloth', { color: '#8aa6b8', dirt: 4 }),
  mattress_blood: () => texMat('cloth', { color: '#8aa6b8', dirt: 6, blood: 3 }),
  sheet: () => texMat('cloth', { color: '#d9dcd8', dirt: 5 }),
  sheet_blood: () => texMat('cloth', { color: '#d9dcd8', dirt: 5, blood: 4 }),
  curtain: () => texMat('cloth', { color: '#7f9e93', pattern: true, dirt: 3 }, { side: THREE.DoubleSide }),
  fabric_dark: () => texMat('cloth', { color: '#3a3f46' }),
  scrubs: () => texMat('cloth', { color: '#3f7a72', dirt: 8, blood: 3 }),
  labcoat: () => texMat('cloth', { color: '#e2e4e2', dirt: 8, blood: 4 }),
  soldier: () => texMat('cloth', { color: '#4a5236', dirt: 8, blood: 3 }),
  gown: () => texMat('cloth', { color: '#8fb0c4', pattern: true, dirt: 8, blood: 2 }),
  fabric_seat: () => texMat('cloth', { color: '#3b4d7a', pattern: true, dirt: 8 }),
  wood: () => texMat('wood', {}),
  wood_light: () => texMat('wood', { color: '#b89a72' }),
  door_h: () => texMat('door', { color: '#c4bca8' }),
  door_h_blood: () => texMat('door', { color: '#c4bca8', blood: true }),
  door_metal: () => texMat('metal', { color: '#5e666e', rough: 0.5, scratches: 50 }, { metalness: 0.6 }),
  door_lab: () => texMat('panel', { color: '#d6dade', base: '#808890' }, { metalness: 0.2 }),
  glass: () => std({ color: 0x9fb3bb, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
  glass_dark: () => std({ color: 0x0c1214, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.75 }),
  glass_frost: () => std({ color: 0xcfd9dc, roughness: 0.3, transparent: true, opacity: 0.5, depthWrite: false }),
  screen_off: () => std({ color: 0x050607, roughness: 0.15, metalness: 0.2 }, wear(), { NWO_PROP: '' }),
  lamp_panel: () => std({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 2.2, roughness: 0.5 }),
  lamp_off: () => std({ color: 0x9a9a9a, emissive: 0x000000, roughness: 0.5 }),
  paint_yellow: () => std({ color: 0xc8a020, roughness: 0.6 }, wear(), { NWO_PROP: '' }),
  paint_white: () => std({ color: 0xd8d8d0, roughness: 0.7 }, wear(), { NWO_PROP: '' }),
  paint_red: () => std({ color: 0x8a1c18, roughness: 0.6 }, wear(), { NWO_PROP: '' }),
  sandbag: () => texMat('cloth', { color: '#8a7a58', dirt: 10 }),
  military: () => texMat('metal', { color: '#4a5240', rough: 0.7, scratches: 40 }, { metalness: 0.3 }),
  tire: () => std({ color: 0x151515, roughness: 0.85 }, wear(), { NWO_PROP: '' }),
  skin_human: () => texMat('skin', { color: '#c49a7c', wounds: 0 }),
  hair_dark: () => std({ color: 0x1a1512, roughness: 0.7 }),
  paper: () => texMat('paper', {}),
  black: () => std({ color: 0x050505, roughness: 0.9 }),
  plant: () => std({ color: 0x2f4a2a, roughness: 0.8 }),
  soil: () => std({ color: 0x2a2018, roughness: 1 }),
};

// UV-Skalierung (Meter pro Wiederholung) für Weltraum-UVs
export const UV_SCALE = {
  h_floor: [2, 2], h_floor2: [2, 2], h_ceil: [3, 3], h_tile_floor: [2.4, 2.4], h_tile_wall: [2, 2],
  l_floor: [2.4, 2.4], l_ceil: [2, 2],
  concrete: [3, 3], concrete_floor: [4, 4], concrete_wall: [3, 3], concrete_dark: [3, 3],
  s_wall_tile: [2.4, 2.4], s_wall_tile2: [2.4, 2.4], s_floor: [3, 3], gravel: [2, 2], tunnel: [4, 4],
  asphalt: [5, 5], pavement: [3, 3], brick: [3, 3], plaster: [4, 4],
  terrazzo: [2, 2], parquet: [2.4, 2.4], roofing: [5, 5], home_ceil: [4, 4], stair_wall: [3, 3], home_wall: [3, 3], home_wall2: [3, 3], home_wall3: [3, 3],
};
// Wände, deren Textur die volle Wandhöhe von 3 m abbildet (Sockelleiste unten)
export const V_FULL = { h_wall: 3, h_wall_green: 3, h_wall_dirty: 3, l_wall: 3, l_wall_dark: 3, train_ext: 2.6, train_int: 2.3, facade1: 12, facade2: 12, facade3: 12, stair_wall: 3, home_wall: 3, home_wall2: 3, home_wall3: 3 };

const safeName = (n) => String(n).replace(/[^A-Za-z0-9_:.#-]/g, '_').slice(0, 48);

// Vor dem ersten Aufbau: Maßstab der Foto-Oberflächen festlegen (die Geometrie richtet ihre Kachelung danach)
export function preparePhotoScales() { for (const [n, f] of Object.entries(FULL)) if (getPhoto(f[0])) { const i = photoInfo(f[0]), m = f[5] || i.m; UV_SCALE[n] = [m, m * i.a]; } }
let detailNow = null;
export function getMat(name) {
  if (lib.has(name)) return lib.get(name);
  const def = MATERIAL_DEFS[name];
  if (!def) { console.warn('Material fehlt:', name); return getMat('plastic_grey'); }
  detailNow = detailOf(name);
  const m = photoMat(name) || def();
  detailNow = null;
  m.name = name;
  lib.set(name, m);
  return m;
}

// Farbiges Standardmaterial on-the-fly (z. B. Autolack)
export function colorMat(hex, rough = 0.5, metal = 0, extra = {}) {
  const key = `c:${hex}:${rough}:${metal}:${JSON.stringify(extra)}`;
  if (lib.has(key)) return lib.get(key);
  const m = std({ color: hex, roughness: rough, metalness: metal, ...extra }, wear(extra.transparent ? 0.3 : 0.9, extra.transparent ? 0.2 : 0.55), { NWO_PROP: '' });
  m.name = safeName(key);
  lib.set(key, m);
  return m;
}

// Gemeinsames Material für viele kleine bunte Teile: Die Farbe steckt in den Eckpunkten (ein Zeichenaufruf statt vieler)
const PAINTS = { matt: [0.78, 0], satin: [0.45, 0], gloss: [0.2, 0], metal: [0.35, 0.85], glass: [0.08, 0] }, paints = new Map();
export function paintMat(kind = 'matt') {
  let m = paints.get(kind); if (m) return m; const [r, k] = PAINTS[kind];
  m = std({ color: 0xffffff, vertexColors: true, roughness: r, metalness: k, ...(kind === 'glass' ? { transparent: true, opacity: 0.45, depthWrite: false } : {}) }, wear(kind === 'glass' ? 0.3 : 0.75, kind === 'glass' ? 0.2 : 0.4), { NWO_PROP: '' });
  m.name = 'paint:' + kind; paints.set(kind, m); return m;
}
export function emissiveMat(hex, intensity = 2, base = 0x111111) {
  const key = `e:${hex}:${intensity}:${base}`;
  if (lib.has(key)) return lib.get(key);
  const m = std({ color: base, emissive: hex, emissiveIntensity: intensity, roughness: 0.4 });
  m.name = safeName(key);
  lib.set(key, m);
  return m;
}

// Decal (Blut, Papier) – transparent, leicht versetzt
export function decalMat(kind) {
  const key = 'decal:' + kind;
  if (lib.has(key)) return lib.get(key);
  let m;
  if (kind.startsWith('blood')) {
    const t = getTex('blood', { kind: kind.split('_')[1] || 'splat' }, 256);
    m = std({ map: t.map, transparent: true, roughness: 0.25, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  } else if (kind === 'hole') {
    // Einschussloch: dunkler Kern, aufgesplitterter Rand
    const t = getTex('bullethole', {}, 64);
    m = std({ map: t.map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  } else {
    const t = getTex('paper', {}, 128);
    m = std({ map: t.map, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  m.name = safeName(key);
  lib.set(key, m);
  return m;
}

export function signMat(text, opts = {}) {
  const key = 'sign:' + text + JSON.stringify(opts);
  if (lib.has(key)) return lib.get(key);
  const t = getTex('sign', { text, ...opts }, opts.w || 256, opts.h || 64);
  const m = std({ map: t.map, emissiveMap: t.emissiveMap, emissive: opts.glow ? 0xffffff : 0x000000, emissiveIntensity: opts.glow ? (opts.intensity || 1.6) : 0, roughness: 0.5 });
  m.name = safeName(key);
  lib.set(key, m);
  return m;
}

export function screenMat(kind, opts = {}) {
  const key = 'screen:' + kind + JSON.stringify(opts);
  if (lib.has(key)) return lib.get(key);
  const t = getTex('screen', { kind, ...opts }, 256);
  const m = std({ map: t.map, emissiveMap: t.emissiveMap, emissive: 0xffffff, emissiveIntensity: opts.intensity || 1.3, roughness: 0.2 });
  m.name = safeName(key);
  lib.set(key, m);
  return m;
}

export function disposeMaterialLib() { /* Materialien bleiben zwischen Kapiteln im Cache – bewusst */ }
