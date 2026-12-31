/**
 * Five small sculptures for five kinds of day: a light one that floats, a round one, a flat calm pebble, one that sags, and a rock with hard edges.
 * They are worked out in one shader on one small canvas, so they need no models and nothing from the city.
 */
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uSize; uniform float uT, uDark; uniform float uOn[5]; uniform vec3 uTint[5];
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float egg(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
int id; float on;
float map(vec3 p){
  p /= 1. + .1 * on; float t = uT;
  if (id == 0) { float j = sin(t * 2.6), y = .66 + .07 * on + .06 * j, s = 1. + .05 * cos(t * 2.6); return egg(p - vec3(0., y, 0.), vec3(.33 / s, .43 * s, .33 / s)); }
  if (id == 1) { float b = .012 * sin(t * 1.9); return egg(p - vec3(0., .42 + b, 0.), vec3(.42 - b, .42 + b, .42 - b)); }
  if (id == 2) { float b = .01 * sin(t * 1.1); return egg(p - vec3(0., .23 + b, 0.), vec3(.58, .23 + b, .46)); }
  if (id == 3) { float b = .03 * sin(t * .8); float a = egg(p - vec3(-.04, .13, 0.), vec3(.55, .15, .44)); vec3 q = p - vec3(.1 + b * .5, .33 - b * .4, .02); return smin(a, egg(q, vec3(.3, .25, .28)), .3); }
  vec3 q = p - vec3(0., .36, 0.); q.xz = mat2(.82, .57, -.57, .82) * q.xz; float d = length(q) - .5;
  const vec3 N[11] = vec3[11](vec3(0.,1.,0.), vec3(.74,.55,.38), vec3(-.62,.66,.42), vec3(.2,.5,.84), vec3(.93,-.08,.35), vec3(-.88,.02,.47), vec3(-.25,-.1,.96), vec3(.5,-.15,.85), vec3(.6,.5,-.62), vec3(-.5,.5,-.7), vec3(0.,.1,-1.));
  float h = -1.; for (int i = 0; i < 11; i++) h = max(h, dot(q, N[i] / length(N[i])) - (.33 + .045 * fract(float(i) * .618 + .2))); return max(d, max(h, -q.y - .36)) - .012;
}
vec3 normal(vec3 p){ vec2 e = vec2(.004, -.004); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
void main(){
  float cell = uSize.x / 5.; id = int(min(4., gl_FragCoord.x / cell)); on = uOn[id]; vec2 uv = vec2(gl_FragCoord.x - (float(id) + .5) * cell, gl_FragCoord.y) / min(cell, uSize.y * .92); uv.y -= .11;
  vec3 dir = normalize(vec3(0., -.27, -1.)), up = normalize(vec3(0., 1., -.27)), ro = vec3(uv.x * 1.3, 0., 0.) + up * uv.y * 1.3 - dir * 3.; float t = 1.6, d = 1., low = 9., lowT = 0., px = 1.5 * 1.36 / min(cell, uSize.y * .92), cover = 1.; bool hit = false;
  for (int i = 0; i < 56; i++) { d = map(ro + dir * t) * .92; if (d < .0016) { hit = true; break; } if (d < low) { low = d; lowT = t; } t += d; if (t > 5.) break; }
  if (!hit && low < px) { hit = true; t = lowT; cover = 1. - low / px; }
  vec3 L = normalize(vec3(-.52, .78, .46));
  if (hit) {
    vec3 p = ro + dir * t, n = normal(p), base = id == 4 ? mix(vec3(.33, .33, .335), vec3(.3, .31, .32), uDark) : id == 3 ? vec3(.62, .61, .59) : vec3(.86, .84, .8); base = mix(base, uTint[id], on * .82);
    float dif = max(0., dot(n, L)), sh = 1.; { float s = .04; for (int i = 0; i < 14; i++) { float q = map(p + L * s); sh = min(sh, 9. * q / s); s += clamp(q, .03, .14); if (sh < .02 || s > 1.4) break; } sh = clamp(sh, 0., 1.); }
    float ao = clamp(map(p + n * .12) / .12, .25, 1.) * clamp(.45 + p.y * 1.5, 0., 1.), sky = .5 + .5 * n.y; vec3 r = reflect(dir, n); float fr = pow(1. - max(0., -dot(n, dir)), 4.), spec = pow(max(0., dot(r, L)), 46.) * sh;
    vec3 c = base * (dif * sh * vec3(1.05, 1., .92) * .86 + (sky * .5 + .14) * ao * vec3(.93, .97, 1.04)); c += base * vec3(1., .82, .6) * max(0., -n.y) * .16 * ao; c += (spec * .42 + fr * .2 * (.4 + .6 * max(0., r.y))) * (id == 4 ? .35 : 1.); c += uTint[id] * on * .08;
    o = vec4(pow(clamp(c, 0., 1.), vec3(.92)), 1.) * cover;
  } else { float g = -ro.y / dir.y; if (g < 0.) { o = vec4(0.); return; } vec3 p = ro + dir * g; float a = 0.; if (dir.y < 0.) { float near = map(p + vec3(0., .02, 0.)), far = map(p + L * .5); a = .42 * (1. - smoothstep(0., .2, near)) + .2 * (1. - smoothstep(-.1, .34, far)); } a *= mix(.62, 1.1, uDark) * smoothstep(0., .12, .5 - abs(gl_FragCoord.x / cell - float(id) - .5)); o = vec4(0., 0., 0., clamp(a, 0., .8)); }
}`;
const rgb = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.1) as [number, number, number];

export class Figures {
  private gl: WebGL2RenderingContext; private at: Record<string, WebGLUniformLocation | null> = {}; private on = new Float32Array(5); private speed = new Float32Array(5); private goal = -1; private last = 0; private t = 0; private id = 0; private until = 0; private seen = false; private watch: IntersectionObserver;
  /** Throws when the browser has no WebGL; the page then shows drawn shapes. */
  constructor(private el: HTMLCanvasElement, tints: string[], private calm: boolean) {
    const gl = el.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) throw new Error("No WebGL"); this.gl = gl;
    const make = (kind: number, src: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader"); return s; };
    const p = gl.createProgram()!; gl.attachShader(p, make(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }")); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link"); gl.useProgram(p);
    for (const k of ["uSize", "uT", "uDark", "uOn", "uTint"]) this.at[k] = gl.getUniformLocation(p, k); gl.uniform3fv(this.at.uTint!, tints.flatMap(rgb));
    this.watch = new IntersectionObserver(([e]) => { this.seen = e!.isIntersecting; if (this.seen) this.wake(); }); this.watch.observe(el);
  }
  dark(v: boolean) { this.gl.uniform1f(this.at.uDark!, +v); this.wake(); }
  pick(i: number, now = false) { this.goal = i; if (now || this.calm) this.on.forEach((_, k) => { this.on[k] = +(k === i); this.speed[k] = 0; }); this.wake(); }
  /** They move while someone looks at them and rest a little later, which saves the battery. */
  wake() { this.until = performance.now() + 14_000; if (!this.id && this.seen) this.id = requestAnimationFrame((t) => this.frame(t)); }
  private frame(now: number) {
    this.id = 0; if (!this.seen || document.hidden) return; const dt = Math.min(0.05, (now - this.last) / 1000);
    if (this.calm || now - this.last >= 30) {
      this.last = now; if (!this.calm) { this.t += dt; for (let i = 0; i < 5; i++) { this.speed[i]! += (((i === this.goal ? 1 : 0) - this.on[i]!) * 120 - this.speed[i]! * 13) * dt; this.on[i]! += this.speed[i]! * dt; } }
      const k = Math.min(2, devicePixelRatio), w = Math.round(this.el.clientWidth * k), h = Math.round(this.el.clientHeight * k); if (this.el.width !== w || this.el.height !== h) { this.el.width = w; this.el.height = h; }
      const gl = this.gl; gl.viewport(0, 0, w, h); gl.uniform2f(this.at.uSize!, w, h); gl.uniform1f(this.at.uT!, this.t); gl.uniform1fv(this.at.uOn!, this.on); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!this.calm && now < this.until) this.id = requestAnimationFrame((t) => this.frame(t));
  }
  dispose() { this.watch.disconnect(); cancelAnimationFrame(this.id); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
