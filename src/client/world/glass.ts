import { FramebufferTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4, type WebGLRenderer } from "three";

/** One glass surface in page pixels, measured from the canvas corner. */
export interface Pane { x: number; y: number; w: number; h: number; r: number; tint: [number, number, number, number]; show: number; /** Look closely at this point of the city. */ zoom?: { x: number; y: number; by: number };
  /** A touch sends a ring of waves through the glass; age in seconds. */
  touch?: { x: number; y: number; age: number } }

/**
 * Liquid glass: the finished picture of the city is bent, softened and lit again inside every panel.
 * It is drawn in the canvas because CSS cannot bend what lies behind an element in Safari.
 */
export class Glass {
  private tex: FramebufferTexture | null = null;
  private scene = new Scene(); private camera = new OrthographicCamera(); private size = new Vector2();
  /** Where the light on the rims comes from; follows the pointer a little. */
  readonly light = new Vector2(-0.55, 0.83);
  private mat = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: null }, size: { value: this.size }, box: { value: new Vector4() }, tint: { value: new Vector4() }, at: { value: new Vector2() }, light: { value: this.light }, r: { value: 0 }, k: { value: 1 }, zoom: { value: 1 }, show: { value: 1 }, drop: { value: new Vector3(0, 0, 9) } },
    vertexShader: "uniform vec4 box; uniform vec2 size; void main(){ vec2 p = box.xy - 2. + uv * (box.zw + 4.); gl_Position = vec4(p / size * 2. - 1., 0., 1.); }",
    fragmentShader: `uniform sampler2D map; uniform vec2 size, at, light; uniform vec4 box, tint; uniform float r, k, zoom, show; uniform vec3 drop;
      float sd(vec2 p, vec2 b){ vec2 q = abs(p) - b + r; return min(max(q.x,q.y),0.) + length(max(q,0.)) - r; }
      vec3 soft(vec2 p, float lod){ float s = exp2(lod) * .7; vec3 c = textureLod(map, p/size, lod).rgb * 2.;
        for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .39; c += textureLod(map, (p + vec2(cos(a), sin(a)) * s * (i % 2 == 0 ? 1. : 1.9)) / size, lod).rgb; } return c / 10.; }
      void main(){
        vec2 b = box.zw * .5, p = gl_FragCoord.xy - box.xy - b; float d = sd(p, b); if (d > 1.) discard;
        vec2 n = normalize(vec2(sd(p + vec2(1.,0.), b) - sd(p - vec2(1.,0.), b), sd(p + vec2(0.,1.), b) - sd(p - vec2(0.,1.), b)) + 1e-5);
        float w = min(34. * k, min(b.x, b.y) * .86), t = clamp(1. + d / w, 0., 1.), bend = 1. - sqrt(max(0., 1. - t * t));
        vec2 q = zoom > 1. ? at + p / zoom : gl_FragCoord.xy, push = n * bend * w * 2.5;
        float rd = distance(gl_FragCoord.xy, drop.xy) / k, wave = exp(-pow((rd - drop.z * 460.) / 30., 2.)) * max(0., 1. - drop.z / .95);
        push += (gl_FragCoord.xy - drop.xy) / max(1., rd * k) * wave * 26. * k;
        float lod = zoom > 1. ? mix(1.4, .3, t) : mix(min(3.7, log2(min(b.x, b.y)) - 1.2), .6, smoothstep(.05, .9, t));
        vec3 c = soft(q - push, lod);
        // A thin split of colours where the glass bends most.
        c.r = mix(c.r, textureLod(map, (q - push * 1.2) / size, .8).r, bend * .9); c.b = mix(c.b, textureLod(map, (q - push * .8) / size, .8).b, bend * .9);
        float g = dot(c, vec3(.3,.59,.11)); c = mix(vec3(g), c, 1.12);
        // The body gets denser where the city behind it differs from the glass, so that text stays readable.
        float back = dot(textureLod(map, (box.xy + b) / size, 5.).rgb, vec3(.3,.59,.11)), own = dot(tint.rgb, vec3(.3,.59,.11)), body = min(.94, tint.a * mix(.82, 1.35, smoothstep(.06, .5, abs(max(back, g * .5 + back * .5) - own))));
        c = mix(c, tint.rgb, body * (1. - .62 * t * t));
        float face = dot(n, light), hot = pow(max(0., face), 2.5) + pow(max(0., -face), 4.) * .6;
        float line = smoothstep(1.5 * k, 0., abs(d + 1.1 * k));
        c += line * (.05 + .34 * hot) + t * t * t * hot * .08 + wave * .05;
        float glint = smoothstep(2.6 * k, 0., abs(d + 7. * k)); c += glint * pow(max(0., face), 5.) * .08;
        c += (1. - smoothstep(0., b.y * 1.2, b.y - p.y)) * .035;
        gl_FragColor = vec4(c, smoothstep(.8, -.8, d) * show);
      }`,
  });
  private quad = new Mesh(new PlaneGeometry(2, 2), this.mat);
  constructor(private gl: WebGLRenderer) { this.quad.frustumCulled = false; this.scene.add(this.quad); }

  /** The kept picture of the city, what the glass bends and what falling snow moves in front of. */
  get picture() { return this.tex; }
  keep() {
    const gl = this.gl; gl.getDrawingBufferSize(this.size);
    if (!this.tex || this.tex.image.width !== this.size.x || this.tex.image.height !== this.size.y) {
      this.tex?.dispose(); this.tex = new FramebufferTexture(this.size.x, this.size.y); this.tex.minFilter = LinearMipmapLinearFilter; this.tex.magFilter = LinearFilter; this.mat.uniforms.map!.value = this.tex;
    }
    gl.copyFramebufferToTexture(this.tex);
    const raw = gl.getContext(), handle = (gl.properties.get(this.tex) as { __webglTexture: WebGLTexture }).__webglTexture;
    gl.state.activeTexture(raw.TEXTURE0); gl.state.bindTexture(raw.TEXTURE_2D, handle); raw.generateMipmap(raw.TEXTURE_2D);
  }
  draw(panes: Pane[], W: number, H: number) {
    if (!panes.length || !this.tex) return; const gl = this.gl, k = gl.getPixelRatio();
    const u = this.mat.uniforms, clear = gl.autoClear; gl.autoClear = false; u.k!.value = k;
    for (const p of panes) {
      if (p.show <= 0 || p.y > H || p.x > W || p.y + p.h < 0 || p.x + p.w < 0) continue;
      u.box!.value.set(p.x * k, (H - p.y - p.h) * k, p.w * k, p.h * k); u.tint!.value.set(...p.tint); u.r!.value = Math.min(p.r, p.h / 2, p.w / 2) * k; u.show!.value = p.show;
      u.drop!.value.set((p.touch?.x ?? 0) * k, (H - (p.touch?.y ?? 0)) * k, p.touch?.age ?? 9);
      u.zoom!.value = p.zoom?.by ?? 1; if (p.zoom) u.at!.value.set(p.zoom.x * k, (H - p.zoom.y) * k);
      this.mat.uniformsNeedUpdate = true; gl.render(this.scene, this.camera);
    }
    gl.autoClear = clear;
  }
  dispose() { this.tex?.dispose(); this.mat.dispose(); }
}
