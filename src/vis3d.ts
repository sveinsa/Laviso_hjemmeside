// Liten 3D-visning i WebGL. Brukes av skiltbyggeren og kartvelgeren.
export interface Del { pos: Float32Array; norm: Float32Array; uv?: Float32Array; farge?: string; tekstur?: HTMLCanvasElement; /** Uten lys, med gjennomsiktighet. Brukes til skygger. */ flat?: boolean }
type M = number[]; // 4×4, kolonne for kolonne
const gang = (a: M, b: M): M => Array.from({ length: 16 }, (_, i) => { let s = 0; for (let k = 0; k < 4; k++) s += a[(i % 4) + k * 4] * b[k + (i >> 2) * 4]; return s; });
const { cos, sin } = Math;
const rx = (v: number): M => [1, 0, 0, 0, 0, cos(v), sin(v), 0, 0, -sin(v), cos(v), 0, 0, 0, 0, 1];
const ry = (v: number): M => [cos(v), 0, -sin(v), 0, 0, 1, 0, 0, sin(v), 0, cos(v), 0, 0, 0, 0, 1];
const rz = (v: number): M => [cos(v), sin(v), 0, 0, -sin(v), cos(v), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

const VS = `attribute vec3 p,n;attribute vec2 u;uniform mat4 mvp,r;varying vec3 vn;varying vec2 vu;void main(){vn=(r*vec4(n,0.)).xyz;vu=u;gl_Position=mvp*vec4(p,1.);}`;
const FS = `precision mediump float;varying vec3 vn;varying vec2 vu;uniform vec3 f;uniform sampler2D t;uniform float tex,flat_;void main(){vec4 c=tex>.5?texture2D(t,vu):vec4(f,1.);if(flat_>.5){gl_FragColor=vec4(c.rgb*c.a,c.a);return;}if(c.a<.5)discard;vec3 n=normalize(vn);vec3 l=normalize(vec3(-.5,.72,.62));float d=max(dot(n,l),0.);float s=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),18.);float k=max(dot(n,normalize(vec3(.7,-.1,.5))),0.);gl_FragColor=vec4(tex>.5?c.rgb*(.3+.66*d+.08*k):c.rgb*(.5+.62*d+.12*k)+s*.07,1.);}`;

export class Vis3D {
  private gl: WebGLRenderingContext | WebGL2RenderingContext; private pr: WebGLProgram; private deler: { n: number; b: Record<string, WebGLBuffer | null>; d: Del; t?: WebGLTexture }[] = [];
  private ramme = 0; radius = 1; x = 0; y = 0;
  /** liggende: modellen ligger på et bord og snurrer. Ellers henger den på veggen. */
  constructor(private c: HTMLCanvasElement, private liggende: boolean) {
    const valg = { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true };
    const gl = (c.getContext('webgl2', valg) ?? c.getContext('webgl', valg)) as WebGL2RenderingContext | WebGLRenderingContext | null;
    if (!gl) throw new Error('3D-visning støttes ikke i denne nettleseren.');
    this.gl = gl; this.nullstill();
    const lag = (t: number, s: string) => { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); return h; };
    this.pr = gl.createProgram()!; gl.attachShader(this.pr, lag(gl.VERTEX_SHADER, VS)); gl.attachShader(this.pr, lag(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(this.pr);
    if (!gl.getProgramParameter(this.pr, gl.LINK_STATUS)) throw new Error('3D-visning støttes ikke i denne nettleseren.');
    gl.useProgram(this.pr); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  nullstill() { [this.x, this.y] = this.liggende ? [-0.9, -0.45] : [0.2, -0.42]; }
  snu(dx: number, dy: number) {
    this.y += dx; this.x += dy;
    if (this.liggende) this.x = Math.max(-1.45, Math.min(-0.15, this.x)); else { this.x = Math.max(-1.1, Math.min(1.1, this.x)); this.y = Math.max(-1.35, Math.min(1.35, this.y)); }
    this.tegnSnart();
  }
  /** Dra med mus eller finger. Loddrett sveip på mobil blar siden som vanlig. */
  styr() {
    const c = this.c; let sist: [number, number] | null = null; c.style.touchAction = 'pan-y'; c.style.cursor = 'grab';
    const ned = (e: PointerEvent) => { sist = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; };
    const flytt = (e: PointerEvent) => { if (!sist) return; this.snu((e.clientX - sist[0]) * 0.009, e.pointerType === 'mouse' ? (e.clientY - sist[1]) * 0.007 : 0); sist = [e.clientX, e.clientY]; };
    const opp = () => { sist = null; c.style.cursor = 'grab'; };
    const tast = (e: KeyboardEvent) => { const d = ({ ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); this.snu(...d); } };
    c.addEventListener('pointerdown', ned); c.addEventListener('pointermove', flytt); c.addEventListener('pointerup', opp); c.addEventListener('pointercancel', opp); c.addEventListener('keydown', tast);
  }
  sett(deler: Del[], radius: number) {
    const gl = this.gl; this.rydd(); this.radius = radius;
    this.deler = deler.map((d) => {
      const lag = (a?: Float32Array) => { if (!a) return null; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return b; };
      let t: WebGLTexture | undefined;
      if (d.tekstur) { t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.tekstur); const mip = 'texStorage2D' in gl; if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
      return { n: d.pos.length / 3, d, t, b: { p: lag(d.pos), n: lag(d.norm), u: lag(d.uv) } };
    });
    this.tegn();
  }
  tegnSnart() { this.ramme ||= requestAnimationFrame(() => { this.ramme = 0; this.tegn(); }); }
  tegn() {
    const { gl, c, pr } = this, W = c.width, H = c.height; gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const R = this.liggende ? gang(rx(this.x), rz(this.y)) : gang(rx(this.x), ry(this.y));
    const fov = 0.46, a = W / H, d = this.radius / Math.sin(fov / 2) / Math.min(1, a), n = Math.max(d * 0.05, d - this.radius * 2.6), fj = d + this.radius * 4, k = 1 / Math.tan(fov / 2);
    const P: M = [k / a, 0, 0, 0, 0, k, 0, 0, 0, 0, (fj + n) / (n - fj), -1, 0, 0, (2 * fj * n) / (n - fj), 0], V: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -d, 1];
    const u = (s: string) => gl.getUniformLocation(pr, s);
    gl.uniformMatrix4fv(u('mvp'), false, gang(P, gang(V, R))); gl.uniformMatrix4fv(u('r'), false, R);
    for (const x of this.deler) {
      for (const [navn, st] of [['p', 3], ['n', 3], ['u', 2]] as const) { const l = gl.getAttribLocation(pr, navn); if (l < 0) continue; if (x.b[navn]) { gl.bindBuffer(gl.ARRAY_BUFFER, x.b[navn]!); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, st, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(l); gl.vertexAttrib2f(l, 0, 0); } }
      const f = x.d.farge ?? '#ffffff'; gl.uniform3f(u('f'), ...([1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16) / 255) as [number, number, number]));
      gl.uniform1f(u('tex'), x.t ? 1 : 0); gl.uniform1f(u('flat_'), x.d.flat ? 1 : 0); if (x.t) gl.bindTexture(gl.TEXTURE_2D, x.t);
      gl.depthMask(!x.d.flat); gl.drawArrays(gl.TRIANGLES, 0, x.n); gl.depthMask(true);
    }
  }
  private rydd() { for (const x of this.deler) { Object.values(x.b).forEach((b) => b && this.gl.deleteBuffer(b)); if (x.t) this.gl.deleteTexture(x.t); } this.deler = []; }
  slutt() { cancelAnimationFrame(this.ramme); this.rydd(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** Trekanter med flate sider */
export function trekanter(v: number[][], t: number[][]): Pick<Del, 'pos' | 'norm'> {
  const pos = new Float32Array(t.length * 9), norm = new Float32Array(t.length * 9);
  t.forEach(([a, b, c], i) => {
    const A = v[a], B = v[b], C = v[c], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    [A, B, C].forEach((p, j) => { pos.set(p, i * 9 + j * 3); norm.set([n[0] / l, n[1] / l, n[2] / l], i * 9 + j * 3); });
  });
  return { pos, norm };
}
/** Vannrett rektangel med bilde på */
export function flate(b: number, h: number, z: number, tekstur: HTMLCanvasElement, flat = false, dx = 0, dy = 0): Del {
  const [x0, x1, y0, y1] = [dx - b / 2, dx + b / 2, dy - h / 2, dy + h / 2];
  return { pos: new Float32Array([x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z]), norm: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), tekstur, flat };
}
