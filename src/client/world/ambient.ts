import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, NormalBlending, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Texture, Vector2, Vector3, type WebGLRenderer } from "three";
import type { Fall } from "./sky";

const SPARKS = 110, TAIL = 4, SHELLS = 7;
/**
 * Snow, petals, leaves and fireworks. They move in front of a kept picture of the city: while nothing else changes, the city itself is not drawn again.
 * Every position is worked out on the graphics chip from a seed and the time.
 */
export class Ambient {
  private scene = new Scene(); private camera = new OrthographicCamera(); private size = new Vector2(); private kind: Fall = ""; private t = 0; private show = 0; private lit = -1e6; private stirred = performance.now();
  /** Seconds since the first rocket, by the clock on the wall: a slow device shows fewer pictures, not a longer show. */
  private get fest() { return (performance.now() - this.lit) / 1000; }
  private back = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null } }, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "uniform sampler2D map; void main(){ gl_FragColor = texelFetch(map, ivec2(gl_FragCoord.xy), 0); }" }));
  private fall: Points<BufferGeometry, ShaderMaterial>; private fire: Points<BufferGeometry, ShaderMaterial>;
  constructor(private gl: WebGLRenderer) {
    const seed = (n: number) => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(420 * 3), 3)); g.setAttribute("s", new BufferAttribute(seed(420), 4));
    this.fall = new Points(g, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: NormalBlending, uniforms: { size: { value: this.size }, k: { value: 1 }, t: { value: 0 }, kind: { value: 0 }, show: { value: 0 }, tone: { value: 0 }, pan: { value: 0 } },
      vertexShader: `attribute vec4 s; uniform vec2 size; uniform float k, t, kind, pan; varying vec4 q; varying float near, a;
        void main(){ near = pow(s.z, 2.2); q = s; float snow = step(kind, .5), v = mix(mix(20., 26., s.w), mix(26., 62., near), snow) * k * mix(.7, 1.25, near), w = size.x * 1.3, h = size.y * 1.12;
          float y = mod(s.y * h + t * v, h), x = s.x * w + t * mix(11., 7., snow) * k * (.6 + near) - pan * k * (14. + 46. * near); x += sin(t * (.5 + s.w * .7) + s.x * 40.) * mix(26., 9., snow) * k * (.5 + near); y += sin(t * (.9 + s.w) + s.y * 50.) * mix(9., 0., snow) * k;
          vec2 p = vec2(mod(x, w) - size.x * .15, size.y - y + size.y * .05); a = smoothstep(0., size.y * .16, p.y) * (.55 + .45 * near); gl_Position = vec4(p / size * 2. - 1., 0., 1.); gl_PointSize = k * mix(mix(6., 14., near), mix(2.8, 9., near), snow); }`,
      fragmentShader: `uniform float t, kind, show, tone; varying vec4 q; varying float near, a;
        void main(){ vec2 p = gl_PointCoord * 2. - 1.; float f; vec3 c;
          if (kind < .5) { f = 1. - smoothstep(mix(.55, .25, near), 1., length(p)); c = mix(vec3(1.), vec3(.86, .9, .96), smoothstep(.4, 1., tone)); f *= .92; }
          else { float r = t * (.5 + q.w) + q.x * 30., flip = .32 + .68 * abs(sin(t * (.8 + q.w * 1.1) + q.y * 20.)); p = mat2(cos(r), sin(r), -sin(r), cos(r)) * p; p.x /= flip;
            // A petal is a drop with a notch, a leaf is pointed at both ends with a rib in the middle.
            float d = kind < 1.5 ? length(vec2(p.x * 1.45, p.y * 1.08 + .12)) - .78 + .22 * smoothstep(.25, 0., abs(p.x)) * step(.4, p.y) : abs(p.x) * 1.7 + p.y * p.y * .95 - .82; f = 1. - smoothstep(-.12, .06, d);
            c = kind < 1.5 ? mix(vec3(.93, .8, .79), vec3(.98, .91, .89), q.w) : mix(vec3(.66, .4, .2), vec3(.78, .58, .27), q.w); if (kind > 1.5) c *= 1. - .22 * smoothstep(.1, 0., abs(p.x)); c *= (.78 + .32 * flip) * mix(1., .42, smoothstep(.35, 1., tone)); }
          gl_FragColor = vec4(c, f * a * show); }`,
    }));
    const n = SHELLS * SPARKS * TAIL, e = new BufferGeometry(), id = new Float32Array(n * 3); for (let i = 0; i < n; i++) { id[i * 3] = Math.floor(i / (SPARKS * TAIL)); id[i * 3 + 1] = Math.floor(i / TAIL) % SPARKS; id[i * 3 + 2] = i % TAIL; } e.setAttribute("position", new BufferAttribute(id, 3));
    this.fire = new Points(e, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: AdditiveBlending, uniforms: { size: { value: this.size }, k: { value: 1 }, t: { value: 0 }, box: { value: new Vector3() } },
      vertexShader: `uniform vec2 size; uniform float k, t; uniform vec3 box; varying vec3 c; varying float a; float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
        void main(){ float i = position.x, j = position.y, lag = position.z, t0 = i * .52 + h(i + 3.) * .2, at = t - t0 - lag * .035, up = .95; vec2 to = box.xy + vec2((h(i * 7. + 1.) - .5) * box.z * 1.25, (h(i * 5. + 2.) - .35) * box.z * .42), from = vec2(box.x + (h(i) - .5) * box.z * .25, 0.); vec2 p; a = 0.; float big = 1.;
          if (at > 0. && at < up) { float q = 1. - pow(1. - at / up, 2.2); p = mix(from, to, vec2(q)) + vec2(sin(at * 26.) * 1.4 * k, 0.); a = j < 1. ? .9 : 0.; big = 1.3; }
          else if (at >= up) { float b = at - up, z = h(j + i * 131.) * 2. - 1., w = h(j * 3. + i * 17.) * 6.2832, ring = mod(i, 3.) < 1.5 ? pow(h(j * 9. + i), .33) : 1., life = 1.35 + h(j + 9.) * .75; vec3 d = vec3(sqrt(1. - z * z) * cos(w), z, sin(w)); float R = box.z * (.27 + .1 * h(i + 11.)) * ring; p = to + d.xy * R * (1. - exp(-3.1 * b)) - vec2(0., 26. * k * b * b); a = pow(max(0., 1. - b / life), 1.5) * (.75 + .25 * sin(b * 34. + j)); big = 1. + d.z * .25; }
          a *= 1. - lag * .22; float s = mod(i, 4.); c = s < .5 ? vec3(1., .72, .36) : s < 1.5 ? vec3(1., .93, .8) : s < 2.5 ? vec3(.98, .56, .42) : vec3(.72, .86, .9); if (at < up + .12) c = vec3(1., .9, .72); gl_Position = a > .004 ? vec4(p / size * 2. - 1., 0., 1.) : vec4(2., 2., 2., 1.); gl_PointSize = k * 5.4 * big * (1. - lag * .13); }`,
      fragmentShader: "varying vec3 c; varying float a; void main(){ float d = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(c * a * (smoothstep(1., .0, d) * .55 + smoothstep(.42, .1, d) * 1.1), 1.); }",
    }));
    for (const o of [this.fall, this.fire]) { o.frustumCulled = false; this.scene.add(o); } this.back.frustumCulled = false; this.back.renderOrder = -1; this.scene.add(this.back);
  }
  setFall(kind: Fall) { if (kind) { if (kind !== this.kind) this.show = 0; this.kind = kind; } else this.kind = ""; this.fall.material.uniforms.kind!.value = kind === "petals" ? 1 : kind === "leaves" ? 2 : 0; }
  start() { this.lit = performance.now(); }
  get burning() { return this.fest < 6.4; }
  /** Someone is here. A minute without a touch and the snow thins out and stops, which leaves the graphics chip nothing to do. */
  stir() { this.stirred = performance.now(); }
  private get resting() { return performance.now() - this.stirred > 60_000; }
  get live() { return (!!this.kind && !(this.resting && this.show <= 0)) || this.burning; }
  /** `map` is the kept picture; it is put back first unless the city has just been drawn. */
  draw(dt: number, map: Texture | null, put: boolean, W: number, H: number, tone: number, pan: number, place: { x: number; y: number; w: number }) {
    const gl = this.gl, k = gl.getPixelRatio(), u = this.fall.material.uniforms, f = this.fire.material.uniforms; gl.getDrawingBufferSize(this.size); this.t += dt; this.show = Math.min(1, Math.max(0, this.show + dt * (this.resting ? -0.35 : 0.8)));
    this.back.visible = put && !!map; (this.back.material as ShaderMaterial).uniforms.map!.value = map; this.fall.visible = !!this.kind; this.fire.visible = this.burning;
    if (this.kind) { const n = (W * H) / (this.kind === "snow" ? 1150 : 6500); this.fall.geometry.setDrawRange(0, Math.min(420, Math.round(n))); }
    u.k!.value = k; u.t!.value = this.t; u.show!.value = this.show; u.tone!.value = tone; u.pan!.value = pan; f.k!.value = k; f.t!.value = this.fest; f.box!.value.set(place.x * k, (H - place.y) * k, place.w * k);
    const clear = gl.autoClear; gl.autoClear = false; gl.render(this.scene, this.camera); gl.autoClear = clear;
  }
  dispose() { for (const o of [this.back, this.fall, this.fire]) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } }
}
