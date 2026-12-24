import * as THREE from 'three';

export interface SharedUniforms {
  [k: string]: THREE.IUniform;
  uVoice: { value: Float32Array }; uSky: { value: THREE.Color }; uSunTint: { value: THREE.Color };
  uBounce: { value: number }; uLamp: { value: number }; uTime: { value: number }; uFill: { value: number }; uHush: { value: number };
}
export const makeShared = (rings: Float32Array): SharedUniforms => ({
  uVoice: { value: rings }, uSky: { value: new THREE.Color() }, uSunTint: { value: new THREE.Color() },
  uBounce: { value: 1 }, uLamp: { value: 1 }, uTime: { value: 0 }, uFill: { value: 0 }, uHush: { value: 0 },
});

const VOICE = /* glsl */ `
uniform float uVoice[12];
float voiceAt(float ring){ float r = clamp(ring, 0., 10.99); int i = int(floor(r)); return mix(uVoice[i], uVoice[i+1], fract(r)); }
`;
const NOISE = /* glsl */ `
float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

/** Baked light (R sky, G sun bounce, B lamps) plus one live sun, recombined for any time of day. */
export function stoneMaterial(shared: SharedUniforms, light: THREE.Texture) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uLight: { value: light } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLuv; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuv = uv; vW = (modelMatrix * vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vLuv; varying vec3 vW; uniform sampler2D uLight; uniform vec3 uSky, uSunTint; uniform float uBounce, uLamp; ${VOICE}${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float band = smoothstep(.55, .7, vColor.g);
        float grain = vn(vW*vec3(9.,9.,9.)); float stain = vn(vW*vec3(.55,.16,.55)+4.);
        // recess paint: push the baked green towards peacock blue
        if (vColor.g > vColor.r*2.) diffuseColor.rgb = vec3(.012,.13,.2);
        if (vColor.b < .12 && vColor.r > .8) diffuseColor.rgb = vec3(.95,.34,.03);
        diffuseColor.rgb *= .86 + .16*grain + .14*stain;
        float damp = smoothstep(2.6, -.2, vW.y + stain*1.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.32,.55,.52), damp*.75);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 bk = texture2D(uLight, vLuv).rgb; bk *= bk; bk *= vec3(1., .45, 1.2);
        float ring = (max(abs(vW.x), abs(vW.z)) - 7.) / 2.7 + 1.;
        float v = vW.y < 21.7 ? voiceAt(ring) : voiceAt(9.);
        vec3 li = bk.r * uSky * 1.35 + bk.g * uSunTint * vec3(1.25,.72,.6) * uBounce * 2.2
                + bk.b * vec3(1.,.52,.2) * (uLamp + v*.9) * 1.5;
        reflectedLight.indirectDiffuse = diffuseColor.rgb * li;
        totalEmissiveRadiance += band * v * vec3(1.,.5,.1) * .95;`);
  };
  return mat;
}

/** Crowd: garment dyed per instance; leans in and nods while someone speaks; appears as uFill passes its order. */
export function crowdMaterial(shared: SharedUniforms) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const patch = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string }) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VOICE}
        attribute vec3 aDye; attribute vec4 aWho; attribute vec2 aBend; uniform float uTime, uFill, uHush; varying vec3 vDye; varying float vSkin; varying float vRing;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float here = smoothstep(aWho.y - .03, aWho.y + .012, uFill);
        // People listen the way people do: they breathe, lean in while someone speaks, and now and then nod. Nobody leaves their seat.
        float id = aWho.z*40.;
        float breath = sin(uTime*1.4 + id)*.007;
        float lean = uHush*(.05 + aWho.z*.12) + sin(uTime*.23 + id)*.018;
        float beat = pow(max(0., sin(uTime*(.45 + aWho.z*.3) + id*1.7)), 16.);
        float nod = beat*(.5 + .5*sin(uTime*6. + id))*.3*uHush;
        float look = sin(uTime*(.19 + aWho.z*.12) + id*2.3)*.09;
        transformed.z += lean*aBend.x + nod*aBend.y + breath*aBend.x; transformed.y -= nod*.3*aBend.y; transformed.x += look*aBend.y;
        transformed *= here * (.94 + aWho.w*.16); transformed.y -= (1.-here)*.4;
        vDye = aDye; vSkin = aWho.w; vRing = aWho.x;`);
  };
  mat.onBeforeCompile = (s) => {
    patch(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vDye; varying float vSkin; varying float vRing; uniform vec3 uSky, uSunTint; uniform float uBounce, uLamp; ${VOICE}`)
      .replace('#include <color_fragment>', `
        vec3 skin = mix(vec3(.17,.065,.03), vec3(.5,.24,.13), vSkin);
        vec3 other = vColor.g < .2 ? vec3(.012,.01,.012) : (vColor.g > .7 ? vec3(.62,.55,.45) : skin);
        diffuseColor.rgb = mix(other, vDye, step(.5, vColor.r)) ;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float open = mix(.32, 1., clamp(vRing/8., 0., 1.)) * vColor.b;
        reflectedLight.indirectDiffuse = diffuseColor.rgb * open * (uSky*1.1 + uSunTint*vec3(1.,.6,.5)*uBounce*.35 + vec3(1.,.5,.18)*(uLamp*(vRing < 0. ? 1.1 : .2) + voiceAt(vRing+1.)*.3));`);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = patch;
  return { mat, depth };
}

/** Self-lit blocks: bright caps, sides that deepen towards the water, so pitch colours stay readable at dusk. */
export function printMaterial() {
  const mat = new THREE.MeshBasicMaterial();
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying float vH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvN = normal; vH = position.y * instanceMatrix[1][1];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying float vH;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = vN.y > .5 ? 1.1 : (abs(vN.x) > .5 ? .5 : .74) * mix(.3, 1., smoothstep(0., 1.7, vH));
        diffuseColor.rgb *= side;`);
  };
  return mat;
}

/** Kite paper lets the sky through, so it never goes grey on its shaded side. */
export function paperMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * .55;');
  };
  return mat;
}

export const waterShader = {
  name: 'StepwellWater',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uVoice: { value: new Float32Array(12) }, uTime: { value: 0 }, uDeep: { value: new THREE.Color('#04343a') }, uGlow: { value: 0 },
    uSky: { value: new THREE.Color() },
  },
  vertexShader: /* glsl */ `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix*vec4(position,1.); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uDeep, uSky; varying vec4 vUv; varying vec3 vW; ${VOICE}
    void main(){
      vec2 p = vW.xz; float d = length(p);
      float v = voiceAt(d/3.5);
      float wave = sin(d*7. - uTime*9.) * v * .8 + sin(d*2.2 - uTime*1.2) * .05;
      vec2 n = normalize(p+.0001)*wave*.05
        + .0035*vec2(sin(p.y*2.3+uTime*.9)+sin(p.x*1.4+p.y*3.1-uTime*.7), cos(p.x*2.7-uTime*.8)+sin(p.y*1.9+uTime*1.1));
      vec4 uv = vUv; uv.xy += n*uv.w*.8;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 e = normalize(cameraPosition - vW);
      float f = .12 + .88*pow(1.-max(dot(e, normalize(vec3(n.x*5.,1.,n.y*5.))),0.), 2.6);
      vec3 col = mix(uDeep*(.35+uSky*1.1), refl, clamp(f,0.,.95));
      col += vec3(1.,.55,.15) * smoothstep(.35,1.,wave) * v * .5;
      gl_FragColor = vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uTop,uMid,uHor,uSun,uDir; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = clamp(d.y,0.,1.);
        vec3 c = mix(uHor,uMid,smoothstep(0.,.24,h)); c = mix(c,uTop,smoothstep(.12,.75,h)); c = mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.3); float s = max(dot(d,uDir),0.);
        c += uSun*(pow(s,6.)*.16 + smoothstep(.9985,.9992,s)*2.);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
