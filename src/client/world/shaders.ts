import { type IUniform, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderMaterial, UniformsLib, UniformsUtils, BackSide, FrontSide } from "three";

/** Shared by every material of the world, so one change reaches everything. */
export type Shared = Record<"uState" | "uPal" | "uRM" | "uBuilt" | "uStorey" | "uNext" | "c0" | "c1" | "c2" | "c3" | "sunDir" | "uTone" | "uBrick" | "uSnow", IUniform>;

const NOISE = `
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.1)*.28 + vn(p*4.1+3.7)*.22; }`;
export const SKY = `uniform vec3 c0,c1,c2,c3,sunDir; uniform float uTone;
vec3 skyAt(vec3 v){ float y = max(0., v.y); vec3 c = mix(c3, c2, smoothstep(0., .1, y)); c = mix(c, c1, smoothstep(.06, .3, y)); c = mix(c, c0, smoothstep(.24, .75, y)); return c; }`;
/** Floors that are not built yet fold away; a new one settles onto the last. */
const BUILD = `
  if (aD.w > .5) { int part = int(aD.w + .5); float b = uBuilt[part], fl = aE.y;
    #ifdef BONES
      if (fl <= b + .001) transformed = vec3(0.);
    #else
      if (fl > 99.) transformed.y += b * uStorey[part]; else { float s = clamp(b - fl + 1., 0., 1.); if (s <= .001) transformed = vec3(0.); else transformed.y += (1. - s) * (1. - s) * 260.; }
    #endif
  }`;
const HEAD = `attribute vec4 aD; attribute vec2 aE; uniform float uBuilt[12]; uniform float uStorey[12]; uniform float uNext;`;

export function stone(u: Shared, bones = false) {
  const m = new MeshStandardMaterial({ side: FrontSide, transparent: bones });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${bones ? "#define BONES" : ""}\n${HEAD} uniform sampler2D uState; uniform float uTone; varying vec3 vW, vNw, vWarm; varying float vAo, vFar; flat varying int vM;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vM = int(aD.y + .5); vAo = aD.x / 255.; vFar = 1.;
        #ifdef BONES
          vFar = aE.y <= uNext + .001 ? 1. : .16;
        #endif
        vWarm = vec3(0.); if (aE.x >= 0.) { ivec2 q = ivec2(int(aE.x + .5), 0); vec4 st = texelFetch(uState, q, 0), tc = texelFetch(uState, q + ivec2(0, 1), 0); vWarm = tc.rgb * st.x * (1. + st.z * .8) * tc.a * pow(aD.z / 255., 1.7) * mix(.55, 1.05, uTone); }
        ${BUILD}
        vW = (modelMatrix * vec4(transformed, 1.)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec4 uPal[16]; uniform vec2 uRM[16]; uniform float uBrick, uTone; uniform vec3 uSnow; varying vec3 vW, vNw, vWarm; varying float vAo, vFar; flat varying int vM;${NOISE}
      float line(float x, float w){ float f = fwidth(x), d = abs(fract(x - .5) - .5); return (1. - smoothstep(w, w + f * 1.4, d)) * clamp(1.4 - f * 3.4, 0., 1.); }`)
      .replace("#include <color_fragment>", `
        vec3 tone = uPal[vM].rgb; vec2 q = abs(vNw.x) > .6 ? vW.zy : abs(vNw.y) > .6 ? vW.xz : vW.xy; float flatTop = step(.6, abs(vNw.y));
        if (vM <= 2 || vM == 12 || vM == 13 || vM == 6) {
          // Stone blocks: hair-thin joints, a slightly different tone for each block, soft weathering.
          vec2 b = mix(vec2(.92, .36), vec2(.22, .072), vM == 13 || vM == 0 ? uBrick : 0.); if (vM == 6) b = vec2(1.4, .5); float row = floor(q.y / b.y); vec2 c = vec2(q.x / b.x + mod(row, 2.) * .5, q.y / b.y); float ff = max(fwidth(c.x), fwidth(c.y));
          float j = max(line(c.x, .012 / b.x * .45), line(c.y, .012 / b.y * .45)) * (1. - flatTop); float fine = 1. - smoothstep(.25, .9, ff);
          tone *= 1. + (h1(floor(c)) - .5) * .11 * fine; tone *= 1. - j * .26; tone *= .93 + .14 * fbm(q * 1.7); tone *= 1. + (vn(q * 38.) - .5) * .05 * (1. - smoothstep(.01, .05, fwidth(q.x)));
        } else if (vM == 5) { vec2 c = q / vec2(.62, .42); c.x += mod(floor(c.y), 2.) * .5; float ff = max(fwidth(c.x), fwidth(c.y)); tone *= 1. + (h1(floor(c)) - .5) * .16 * (1. - smoothstep(.25, .9, ff)); tone *= 1. - max(line(c.x, .011), line(c.y, .015)) * .3; tone *= .9 + .2 * fbm(q * .8); }
        else if (vM == 11) { vec2 c = vec2(q.x / .62, q.y / .74), g = fract(c); float ff = max(fwidth(c.x), fwidth(c.y)), w = step(.3, g.x) * step(.34, g.y); tone *= mix(1. - w * .17, .9, smoothstep(.3, 1., ff)) + (1. - flatTop) * 0.; tone = mix(tone, uPal[11].rgb, flatTop); }
        else if (vM >= 7 && vM <= 9) tone *= .72 + .56 * h1(floor(vW.xz * 31.) + floor(vW.y * 17.));
        // Snow lies on what looks up, thinner near walls. It belongs to the winter months at both ends of the street.
        float cold = uSnow.z * max(1. - smoothstep(uSnow.x - .5, uSnow.x + .5, vW.x), smoothstep(uSnow.y - .5, uSnow.y + .5, vW.x)); if (cold > 0. && vM != 11 && vM < 14) { float lies = smoothstep(.55, .8, vNw.y) * smoothstep(.18, .5, vAo + .22 * fbm(vW.xz * 2.3)); if (vM == 5) lies *= .35 + .5 * smoothstep(.35, .62, fbm(vW.xz * .55)); // A drift along the kerb, the foot of the houses and the edge of the quay, and frost on whatever leans back a little.
          float edge = .1 * vn(vec2(vW.x * 1.7 + vW.z * 2.1, 3.)) + .05 * vn(vW.xz * 6.), drift = vM == 6 ? smoothstep(-.3 - edge * 1.6, -.24 - edge * 1.6, vW.y) : (1. - smoothstep(edge, edge + .05, vW.y)) * step(-.02, vW.y); lies = max(lies, max(drift * .95, smoothstep(.2, .5, vNw.y) * .62)); tone = mix(tone, vec3(.9, .93, .97) * (.95 + .08 * vn(vW.xz * 6.)), cold * lies * .94); }
        diffuseColor.rgb = tone; diffuseColor.a *= vFar;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = uRM[vM].x;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = uRM[vM].y;")
      .replace("#include <aomap_fragment>", `float occ = .13 + .87 * pow(clamp(vAo * 1.28, 0., 1.), 1.25); vec3 aoc = pow(vec3(occ), vec3(.92, 1., 1.06)); reflectedLight.indirectDiffuse *= aoc; reflectedLight.indirectSpecular *= occ * mix(1., .55, step(vNw.y, -.3)); reflectedLight.directDiffuse *= mix(.55, 1., smoothstep(.05, .5, occ));
        if (vM >= 7 && vM <= 9) reflectedLight.directDiffuse += diffuseColor.rgb * uTone * 0.;`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vWarm * diffuseColor.rgb; if (vM == 15) totalEmissiveRadiance += vec3(1., .78, .5) * smoothstep(.2, .8, uTone) * 2.2;");
  };
  m.customProgramCacheKey = () => (bones ? "bones" : "stone"); return m;
}
export function depth(u: Shared) {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${HEAD}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${BUILD}`); };
  return m;
}
export const skyDome = (u: Shared) => new ShaderMaterial({
  side: BackSide, depthWrite: false, fog: false, uniforms: u as never,
  vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `varying vec3 v; ${NOISE} ${SKY}
    void main(){ vec3 d = normalize(v), c = skyAt(d); float s = max(0., dot(d, sunDir)); vec3 warm = mix(vec3(1., .93, .82), vec3(1., .66, .4), smoothstep(0., .5, uTone)) * (1. - smoothstep(.55, .95, uTone)); c += warm * (pow(s, 6.) * .1 + pow(s, 60.) * .14);
      // High thin cloud, only just there.
      vec2 p = d.xz / max(.08, d.y + .1); float f = smoothstep(.46, .86, fbm(vec2(p.x * .5, p.y * 1.7) + 3.)) * smoothstep(.02, .22, d.y); c = mix(c, mix(c3, vec3(1.), .25) * mix(1., .35, smoothstep(.5, 1., uTone)), f * .3 * (1. - smoothstep(.6, 1., uTone) * .7));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** A window is a sheet of glass in front of a small room worked out in the shader: real depth, no extra shapes. */
export const panes = (u: Shared) => new ShaderMaterial({
  fog: true, uniforms: { ...UniformsUtils.clone(UniformsLib.fog), ...(u as object) } as never,
  vertexShader: `attribute vec4 iA, iB; attribute vec3 iC; uniform sampler2D uState; uniform float uBuilt[12]; varying vec2 vP; varying vec3 vE, vR0, vNn; flat varying vec4 vS, vT, vI; flat varying vec2 vC;
    #include <fog_pars_vertex>
    void main(){ float c = cos(iA.w), s = sin(iA.w); vec2 p = position.xy * iB.xy; vec3 w = vec3(iA.x + p.x * c, iA.y + p.y, iA.z - p.x * s);
      float keep = 1.; if (iC.y > .5) { float b = uBuilt[int(iC.y + .5)], k = clamp(b - iC.z + 1., 0., 1.); if (iC.z < 99.) { if (k <= .001) keep = 0.; w.y += (1. - k) * (1. - k) * 1.13; } }
      vec4 W = modelMatrix * vec4(w, 1.); vec3 e = W.xyz - cameraPosition; vE = vec3(e.x * c - e.z * s, e.y, e.x * s + e.z * c); vR0 = e; vNn = vec3(s, 0., c); vP = position.xy; vI = iB; vC = vec2(c, s);
      ivec2 q = ivec2(iC.x < 0. ? 511 : int(iC.x + .5), 0); vS = texelFetch(uState, q, 0); vT = texelFetch(uState, q + ivec2(0, 1), 0);
      vec4 mvPosition = viewMatrix * W; gl_Position = keep > .5 ? projectionMatrix * mvPosition : vec4(2., 2., 2., 1.);
      #include <fog_vertex>
    }`,
  fragmentShader: `varying vec2 vP; varying vec3 vE, vR0, vNn; flat varying vec4 vS, vT, vI; flat varying vec2 vC; uniform vec4 uPal[16];
    #include <fog_pars_fragment>
    ${NOISE} ${SKY}
    float bar(float x, float w){ float f = fwidth(x) + 1e-5; return (1. - smoothstep(w - f * .5, w + f * .5, abs(x))) * min(1., w * 2.2 / f + .15); }
    void main(){
      vec2 size = vI.xy; vec2 p = vP * size; float seed = vI.w, kind = vI.z, px = fwidth(p.x) + 1e-5; vec3 e = normalize(vE);
      // Which pane of the window is this, and is its habit done?
      float n = max(1., floor(vS.y + .5)), rows = n > 6. ? 2. : 1., cols = ceil(n / rows); if (kind == 1. || kind == 2.) { cols = kind == 2. ? 2. : max(1., floor(size.x / .36 + .5)); rows = 1.; n = cols; }
      vec2 g = (vP + .5) * vec2(cols, rows), cell = floor(g); float id = cell.x + (rows - 1. - cell.y) * cols, lit = kind == 1. || kind == 2. ? vS.x : clamp(vS.x * n - id, 0., 1.);
      if (n < 2.) lit = vS.x;
      // The room behind the glass.
      float D = kind == 2. ? 1.5 : max(.55, size.y * .95); vec3 o = vec3(p, 0.), d = vec3(e.xy, -max(.02, abs(e.z))), B = vec3(size * .5 + (kind == 2. ? .3 : .12), D);
      vec3 t3 = vec3((sign(d.x) * B.x - o.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), (sign(d.y) * B.y - o.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), -B.z / d.z); float t = min(t3.x, min(t3.y, t3.z)); vec3 h = o + d * t; float deep = clamp(-h.z / D, 0., 1.);
      vec3 wall = mix(vec3(.80, .74, .66), vec3(.62, .56, .50), step(.62, seed)); wall = mix(wall, vec3(.56, .58, .55), step(.86, seed)); float up = clamp(h.y / B.y * .5 + .5, 0., 1.); float shade = 1.;
      if (t == t3.y) { wall = d.y > 0. ? vec3(.86, .83, .78) : vec3(.42, .30, .20) * (.8 + .4 * step(.5, fract(h.x * 7. + floor(h.z * 2.) * .5))); }
      else if (t == t3.z) { // Something on the back wall: shelves or a picture.
        vec2 q = h.xy / size; float k = fract(seed * 7.3); if (k < .4) { vec2 s = vec2((q.x + .5) * 9., (q.y + .5) * 5.); float book = step(.16, fract(s.y)) * step(fract(s.y), .3 + .55 * h1(floor(s) + seed)); if (abs(q.x) < .38) wall = mix(vec3(.30, .22, .16), mix(vec3(.55, .30, .2), vec3(.62, .60, .5), h1(floor(s * vec2(2., 1.)))), book); }
        else if (k < .8) { vec2 f = abs(q - vec2(.12 * sign(k - .6), .1)) - vec2(.16, .14); if (max(f.x, f.y) < 0.) wall = max(f.x, f.y) > -.02 ? vec3(.2, .17, .14) : mix(vec3(.75, .72, .66), vec3(.4, .45, .44), vn(q * 9. + seed * 20.)); } }
      vec3 lamp = vec3((fract(seed * 3.7) - .5) * size.x * .5, B.y * .42, -D * .55), L = lamp - h; float fall = 1. / (1. + dot(L, L) * (kind == 2. ? .8 : 2.1)); float ceil_ = .16 + .95 * fall;
      vec3 warm = vT.rgb * wall * (ceil_ * 1.5 + .06) * (kind == 2. ? .9 : 1.); vec3 look = o + d * (lamp.z / d.z) - lamp; float bulb = 1. - smoothstep(.0, .012 + px, length(look.xy * vec2(1., 1.5)) - .075 * min(1., size.x)); if (kind != 2. && lamp.z > h.z - .001) warm = mix(warm, vT.rgb * vec3(1.25, 1.35, 1.5) * 1.9, bulb); float cord = bar(look.x, .006) * step(0., look.y); warm *= 1. - cord * .6 * step(kind, 1.5);
      vec3 sk = skyAt(normalize(vec3(.2, .5, .8))); vec3 dim = wall * sk * (.055 + .17 * (1. - deep) * (1. - deep)); dim *= 1. - bulb * .3;
      // A light curtain at the sides of some windows.
      float cu = step(.35, fract(seed * 5.1)) * step(kind, .5) + step(.45, fract(seed * 5.1)) * step(.5, kind) * step(kind, 1.5), hang = .16 + .2 * fract(seed * 11.); float side = .5 - abs(vP.x), cloth = cu * (1. - smoothstep(hang - .012, hang, side)); float fold = .78 + .22 * sin(vP.x * size.x * 74. + seed * 9.); vec3 linen = vec3(.86, .82, .75) * fold; warm = mix(warm, vT.rgb * linen * .62, cloth); dim = mix(dim, linen * sk * .24, cloth);
      vec3 room = mix(dim, warm * vT.a * (1. + vS.z * .7) + dim * .4, lit); room += (1. - lit) * vT.rgb * vS.x * .035 * step(kind, .5);
      // The glass itself: sky and the opposite bank in it.
      vec3 N = vNn, V = normalize(vR0); N.xy += (vec2(h1(vec2(seed, id)), h1(vec2(id, seed + 2.))) - .5) * .014; N = normalize(N); vec3 R = reflect(V, N); float cosv = max(0., -dot(V, N)), F = .1 + .9 * pow(1. - cosv, 3.6);
      float az = atan(R.x, R.z) * 9., hh = .03 + .13 * h1(vec2(floor(az * 1.6), 3.)) + .07 * h1(vec2(floor(az * 4.3), 8.)); vec3 mir = skyAt(R); vec3 bank = mix(c3, c2 * .55, .72); mir = mix(mir, bank, (1. - smoothstep(hh - .004, hh + .004, R.y)) * .8); mir = R.y < 0. ? mix(bank, c1 * .4, smoothstep(0., -.3, R.y)) : mir;
      vec3 col = room * (1. - F) + mir * (F * mix(1.55, .85, lit) + .05 * (1. - lit));
      // Bronze bars between the panes. Today's window has bright ones.
      vec2 fr = abs(fract(g) - .5); vec2 cs = size / vec2(cols, rows); float mull = max(cols > 1. ? bar((.5 - fr.x) * cs.x, .014) : 0., rows > 1. ? bar((.5 - fr.y) * cs.y, .012) : 0.); if (kind < 1.5 && rows < 2. && size.y > .5) mull = max(mull, bar(p.y - size.y * .24, .010) * step(.5, kind));
      vec3 metal = uPal[3].rgb * (skyAt(vec3(0., .3, .95)) * .5 + .03) + vT.rgb * vS.x * .12; if (vS.w > .5) { float b = max(mull, max(bar(size.x * .5 - abs(p.x), .02), bar(size.y * .5 - abs(p.y), .02))); mull = b; metal = mix(metal, vec3(1., .72, .38), .8) * mix(1.9, 1.1, uTone); }
      col = mix(col, metal, mull);
      gl_FragColor = vec4(col, 1.);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
export const WATER = {
  name: "Water", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, deep: { value: null }, haze: { value: null }, t: { value: 0 }, far: { value: 80 } } as Record<string, IUniform>,
  vertexShader: "uniform mat4 textureMatrix; varying vec4 u; varying vec3 w; void main(){ u = textureMatrix * vec4(position, 1.); w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 deep, haze; uniform float t, far; varying vec4 u; varying vec3 w; ${NOISE}
    void main(){ vec3 V = normalize(cameraPosition - w); float dist = distance(cameraPosition, w), k = clamp(18. / dist, .05, 1.); vec2 q = w.xz * vec2(.55, 1.5);
      float a = vn(q * 1.3 + vec2(t * .25, t * .1)) + .5 * vn(q * 3.1 - vec2(t * .2, t * .34)) - .75, b = vn(q * 1.1 + 9. - vec2(t * .12, t * .3)) + .5 * vn(q * 3.7 + vec2(0., t * .4)) - .75;
      vec3 s = vec3(0.); for (int i = 0; i < 5; i++) { float f = float(i) - 2.; vec4 c = u; c.x += (a * .02 * k + b * f * .004 * k) * u.w; c.y += (b * .05 * k + f * .02 * (.5 + k)) * u.w; s += min(texture2DProj(tDiffuse, c).rgb, vec3(3.)); } s /= 5.;
      float F = .05 + .95 * pow(1. - max(0., V.y), 3.); vec3 c = mix(deep, s * .92, clamp(F + .16, 0., 1.)); c = mix(c, haze, smoothstep(far * .9, far * 2.6, dist) * .85); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
