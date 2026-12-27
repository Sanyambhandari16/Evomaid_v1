// Evomaid S3 Ultra: one 3D scene, driven by scroll. Units are centimetres.
import * as T from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;

export async function start(canvas, onLabels) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 5, 1200);
  const pm = new T.PMREMGenerator(R);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = .42;
  const sun = new T.DirectionalLight(0xfff4e6, 1.5); sun.position.set(-60, 90, 140); scene.add(sun);
  const fill = new T.DirectionalLight(0xdce8ff, .9); fill.position.set(50, 40, -120); scene.add(fill);

  const L = new T.TextureLoader();
  const load = async (n) => { const t = await L.loadAsync('img/' + n); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const [front, back, plate, city] = await Promise.all(['front.webp', 'back.webp', 'plate.webp', 'city.webp'].map(load));

  /* ---------- robot ---------- */
  const robot = new T.Group(), shell = new T.Group(), base = new T.Group(), pad = new T.Group();
  robot.add(shell, base, pad); scene.add(robot);
  const cream = new T.MeshStandardMaterial({ color: 0xe9e2da, roughness: .42 });
  const grey = new T.MeshStandardMaterial({ color: 0x8b8e92, roughness: .45 });
  const black = new T.MeshStandardMaterial({ color: 0x17181b, roughness: .6 });
  const H = 11.7, CR = 1.3;
  const height = (x, y) => {
    const ax = Math.abs(x), ay = Math.abs(y);
    let h = 5.1 + 1.8 * ss(-1, 5, H - ay);
    h += .28 * ss(2.4, 3.3, ax);
    h -= .35 * (1 - ss(0, .7, H - ax)) + .35 * (1 - ss(0, .7, H - ay));
    h += .55 * (1 - ss(1.55, 1.8, ax)) * (1 - ss(10.6, 11.1, ay));
    return h;
  };
  {
    const N = 150, g = new T.PlaneGeometry(2 * H, 2 * H, N, N), p = g.attributes.position, c = H - CR;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i);
      const dx = Math.abs(x) - c, dy = Math.abs(y) - c;
      if (dx > 0 && dy > 0) { const l = Math.hypot(dx, dy); if (l > CR) { x = Math.sign(x) * (c + dx / l * CR); y = Math.sign(y) * (c + dy / l * CR); } }
      p.setXYZ(i, x, y, height(x, y));
    }
    g.computeVertexNormals();
    shell.add(new T.Mesh(g, new T.MeshStandardMaterial({ map: front, roughness: .5 })));
    // side wall follows the front's profile
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const cx = [c, -c, -c, c][k], cy = [c, c, -c, -c][k];
      for (let i = 0; i <= 10; i++) { const a = k * Math.PI / 2 + i / 10 * Math.PI / 2; pts.push([cx + Math.cos(a) * CR, cy + Math.sin(a) * CR]); }
      const n = [[-c, H], [-H, -c], [c, -H], [H, c]][k], l = pts.at(-1);
      for (let i = 1; i < 30; i++) pts.push([mix(l[0], n[0], i / 30), mix(l[1], n[1], i / 30)]);
    }
    const v = [], idx = [], n = pts.length;
    pts.forEach(([x, y]) => v.push(x, y, 2.4, x, y, height(x, y)));
    for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(v, 3)); w.setIndex(idx); w.computeVertexNormals();
    shell.add(new T.Mesh(w, cream));
    const lid = new T.Mesh(new T.PlaneGeometry(22.6, 22.6), grey); lid.rotation.y = Math.PI; lid.position.z = 2.5; shell.add(lid);
    // slot and spray nozzles on both sides
    const cap = (len, r, m, x, y, o) => { const q = new T.Mesh(new T.CapsuleGeometry(r, len - 2 * r, 6, 16), m); q.scale.x = .16; q.position.set(x * (H + o), y, 4.05); shell.add(q); };
    for (const s of [-1, 1]) {
      cap(6.2, .4, new T.MeshStandardMaterial({ color: 0x77716c, roughness: .4 }), s, 3.2, 0);
      cap(5, .85, cream, s, -3.1, 0);
      for (const y of [-1.75, -4.45]) {
        const t = new T.Mesh(new T.TorusGeometry(.46, .1, 10, 26), grey); t.rotation.y = Math.PI / 2; t.position.set(s * (H + .14), y, 4.05); shell.add(t);
        const d = new T.Mesh(new T.SphereGeometry(.17, 12, 12), black); d.position.set(s * (H + .14), y, 4.05); shell.add(d);
      }
    }
  }
  const rr = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const backUV = (g) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 - p.getX(i) / 24, .5 + p.getY(i) / 24); return g; };
  {
    const b = new T.Mesh(new T.ExtrudeGeometry(rr(22.4, 22.4, 2), { depth: 1.35, bevelEnabled: false }), black); b.position.z = 1.05; base.add(b);
    const pg = backUV(new T.ShapeGeometry(rr(23.9, 23.9, 2.6), 8));
    const pl = new T.Mesh(pg, new T.MeshStandardMaterial({ map: plate, roughness: .55, side: T.BackSide })); pl.position.z = 1.0; base.add(pl);
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const c = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 1.1, 32), grey); c.rotation.x = Math.PI / 2; c.position.set(x * 11, y * 11, 1.75); base.add(c);
    }
    // pad cut to its real outline, read off the back photo
    const P = (x, y) => [12 - x / 700 * 24, 12 - y / 700 * 24], s = new T.Shape(), to = (x, y) => s.lineTo(...P(x, y));
    const q = (a, b, x, y) => s.quadraticCurveTo(...P(a, b), ...P(x, y));
    s.moveTo(...P(72, 2)); to(628, 2); q(626, 74, 698, 72); to(698, 176); to(585, 176); to(585, 519); to(698, 519); to(698, 628); q(626, 626, 628, 698); to(72, 698); q(74, 626, 2, 628); to(2, 519); to(113, 519); to(113, 176); to(2, 176); to(2, 72); q(74, 74, 72, 2);
    const h = new T.Path(rr(323 / 700 * 24, 505 / 700 * 24, .85).getPoints(8)); h.curves.forEach(c => { c.v1.y += .05; c.v2.y += .05; }); s.holes.push(h);
    const e = new T.ExtrudeGeometry(s, { depth: .75, bevelEnabled: true, bevelSize: .1, bevelThickness: .12, bevelSegments: 3, curveSegments: 10 });
    pad.add(new T.Mesh(backUV(e), [new T.MeshStandardMaterial({ map: back, roughness: .95 }), new T.MeshStandardMaterial({ color: 0xb4b4b2, roughness: 1 })]));
    pad.position.z = .13;
  }

  /* ---------- window: city with parallax behind glass that starts dirty ---------- */
  const PW = 84, PH = 130, win = new T.Group(); scene.add(win);
  const D = document.createElement('canvas'); D.width = 336; D.height = 520; const dc = D.getContext('2d'), dirt = new T.CanvasTexture(D);
  const U = { city: { value: city }, dirt: { value: dirt }, night: { value: 0 }, on: { value: 1 }, off: { value: new T.Vector2() } };
  const glass = (w, on) => new T.Mesh(new T.PlaneGeometry(w, PH), new T.ShaderMaterial({
    uniforms: { ...U, on: { value: on } },
    vertexShader: 'varying vec3 W;varying vec2 v;void main(){v=uv;vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 W;varying vec2 v;uniform sampler2D city,dirt;uniform float night,on;uniform vec2 off;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec3 d=normalize(W-cameraPosition);vec2 q=W.xy-off+d.xy*(70./max(-d.z,.2));
        vec2 u=clamp(vec2(.44+q.x/236.,.5+q.y/173.),.002,.998);
        float k=mix(.85,texture2D(dirt,v).r,on);
        vec3 c=mix(texture2D(city,u).rgb,texture2D(city,u,3.6).rgb,k);
        float g=n(W.xy*.09)*.5+n(W.xy*.35)*.3+n(W.xy*1.6)*.2;
        float drip=smoothstep(.62,.9,n(vec2(W.x*.7,W.y*.03)));
        float sp=step(.982,h(floor(W.xy*2.6)))*.35;
        c=mix(c,vec3(.60,.55,.46),k*(.34+.34*g+.18*drip+sp));
        c+=(1.-k)*.05*smoothstep(.1,.0,abs(fract((v.x*.8+v.y)*.9+.2)-.5)-.09);
        vec3 nc=c*vec3(.035,.055,.13);
        vec2 cc=u*vec2(300.,170.),cell=floor(cc),ff=fract(cc);float l=dot(texture2D(city,(cell+.5)/vec2(300.,170.),2.).rgb,vec3(.33));
        float wn=smoothstep(0.,.25,ff.x)*smoothstep(.8,.55,ff.x)*smoothstep(0.,.25,ff.y)*smoothstep(.75,.5,ff.y);
        nc+=vec3(1.,.70,.36)*step(.93,h(cell))*step(u.y,.55)*smoothstep(.2,.42,l)*wn*(.35+.6*h(cell+7.));
        c=mix(c,nc,night);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
  const c0 = glass(PW, 1), c1 = glass(70, 0); c1.position.x = PW / 2 + 5 + 35; win.add(c0, c1);
  const fm = new T.MeshStandardMaterial({ color: 0x20242e, roughness: .5, metalness: .2 });
  const bar = (w, h, x, y, d = 5) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), fm); m.position.set(x, y, 0); win.add(m); };
  bar(5, PH + 10, -PW / 2 - 2.5, 0, 7); bar(5, PH + 10, PW / 2 + 2.5, 0); bar(170, 5, 32, PH / 2 + 2.5, 7); bar(170, 5, 32, -PH / 2 - 2.5, 7);
  const hook = new T.Mesh(new T.TorusGeometry(1.4, .4, 10, 24), grey); hook.position.set(PW / 2 + 2.5, 46, 4.4); win.add(hook);

  const PATHS = {
    vertical: [[-20, 6], [-20, 50], [-30, 50], [-30, -52], [-10, -52], [-10, 50], [10, 50], [10, -52], [30, -52], [30, 50], [-20, 50], [-20, 6]],
    horizontal: [[-20, 6], [-20, 52], [-30, 52], [30, 52], [30, 31], [-30, 31], [-30, 10], [30, 10], [30, -11], [-30, -11], [-30, -32], [30, -32], [30, -53], [-30, -53], [-30, 6], [-20, 6]],
    spot: [[-20, 6], [-20, 17], [2, 17], [2, -5], [-20, -5], [-20, 6]] };
  const line = {};
  for (const k in PATHS) {
    const q = PATHS[k]; q.seg = q.slice(1).map((c, i) => Math.hypot(c[0] - q[i][0], c[1] - q[i][1])); q.total = q.seg.reduce((x, y) => x + y);
    const cp = new T.CurvePath(); q.slice(1).forEach((c, i) => cp.add(new T.LineCurve3(new T.Vector3(q[i][0], q[i][1], .5), new T.Vector3(c[0], c[1], .5))));
    line[k] = new T.Mesh(new T.TubeGeometry(cp, 400, .32, 6), new T.MeshBasicMaterial({ color: 0x426bff, transparent: true, opacity: 0 })); win.add(line[k]);
  }
  const at = (t, k = 'vertical') => { const q = PATHS[k]; let d = clamp(t) * q.total; for (let i = 0; i < q.seg.length; i++) { if (d <= q.seg[i] || i === q.seg.length - 1) { const f = clamp(d / q.seg[i]); return [mix(q[i][0], q[i + 1][0], f), mix(q[i][1], q[i + 1][1], f), i]; } d -= q.seg[i]; } };
  let last = '';
  const paint = (t, k) => {
    const id = k + t.toFixed(4); if (id === last) return; last = id;
    const q = PATHS[k], X = x => (x + PW / 2) * 4, Y = y => (PH / 2 - y) * 4, [ex, ey, n] = at(t, k);
    dc.globalCompositeOperation = 'source-over'; dc.fillStyle = '#fff'; dc.fillRect(0, 0, 336, 520);
    dc.strokeStyle = '#000'; dc.lineWidth = 94; dc.lineCap = dc.lineJoin = 'square'; dc.filter = 'blur(2px)';
    dc.beginPath(); dc.moveTo(X(-20), Y(6)); for (let i = 1; i <= n; i++) dc.lineTo(X(q[i][0]), Y(q[i][1])); dc.lineTo(X(ex) + .1, Y(ey)); dc.stroke(); dc.filter = 'none';
    if (t > .97 && k !== 'spot') { dc.fillStyle = `rgba(0,0,0,${ss(.97, 1, t)})`; dc.fillRect(0, 0, 336, 520); }
    dirt.needsUpdate = true;
  };

  /* ---------- spray from the four side nozzles, and the start-button pulse ---------- */
  const NP = 420, sg = new T.BufferGeometry(), sp = new Float32Array(NP * 3), seed = Array.from({ length: NP }, (_, i) => [((i * 73) % 101) / 101, ((i * 37) % 89) / 89 - .5, ((i * 53) % 97) / 97 - .5]);
  sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const c = dot.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }
  const spray = new T.Points(sg, new T.PointsMaterial({ map: new T.CanvasTexture(dot), size: 1.05, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff })); spray.frustumCulled = false; shell.add(spray);
  const mist = (time) => { for (let i = 0; i < NP; i++) { const [a, b, c] = seed[i], l = (a + time * 1.5) % 1, sd = i % 2 ? 1 : -1, y = i % 4 < 2 ? -1.75 : -4.45; sp[i * 3] = sd * (H + .2 + l * 11); sp[i * 3 + 1] = y + b * l * 10 - l * l * 3; sp[i * 3 + 2] = 4.05 + c * l * 5 - l * 2; } sg.attributes.position.needsUpdate = true; };
  const ring = new T.Mesh(new T.RingGeometry(.92, 1.16, 48), new T.MeshBasicMaterial({ color: 0x426bff, transparent: true, opacity: 0, side: T.DoubleSide })); ring.position.set(0, 8.1, 7.75); shell.add(ring);

  /* ---------- cable and rope ---------- */
  const cord = (r, m) => { const o = new T.Mesh(new T.BufferGeometry(), m); o.frustumCulled = false; scene.add(o); return (pts) => { o.geometry.dispose(); o.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 44, r, 7); o.visible = true; }; };
  const ropeM = new T.MeshStandardMaterial({ color: 0x9a9da1, roughness: .8 });
  const cableTo = cord(.27, new T.MeshStandardMaterial({ color: 0x85888c, roughness: .7 })), ropeTo = cord(.27, ropeM);

  /* ---------- story, in chapter units 0 to 10 ----------
     wy: window slid away, z: robot off the glass, ry/rx: robot turn, d: camera distance, cx/cy: camera side,
     ex: pad apart, n: night, f: camera follows robot, s: spray, l: path line, b: button pulse, r: rope lit */
  const PI = Math.PI, k = (u, o) => [u, { wy: 0, z: 0, ry: 0, rx: 0, d: 1, cx: 0, cy: 0, ex: 0, n: 0, f: 0, s: 0, l: 0, b: 0, r: 0, ...o }];
  const K = [
    k(0, { cx: -.36, cy: .05 }), k(.12, { cx: -.34, cy: .05, s: 1 }), k(.7, { cx: -.14, d: 1.02, s: 1 }), k(1.7, { cx: -.1, d: 1.02, s: 1 }), k(1.8, { cx: -.1, d: 1.02 }),
    k(2.25, { wy: 1, z: 40, ry: PI + .75, rx: .12, d: .42, ex: 1 }), k(2.8, { wy: 1, z: 40, ry: PI + .35, rx: .08, d: .38 }), k(2.95, { wy: 1, z: 40, ry: PI + .3, rx: .08, d: .38 }),
    k(3.35, { z: 22, ry: 2 * PI, cx: .42, cy: .06, d: .74, r: 1, f: 1 }), k(3.95, { z: 20, ry: 2 * PI, cx: .36, cy: .06, d: .72, r: 1, f: 1 }),
    k(4.35, { ry: 2 * PI, cx: .4, cy: .06, d: .56, f: 1, b: 1 }), k(4.95, { ry: 2 * PI, cx: .36, cy: .06, d: .53, f: 1, b: 1 }),
    k(5.3, { ry: 2 * PI, cx: .5, cy: .06, d: .5, f: 1, s: 1 }), k(5.95, { ry: 2 * PI, cx: .44, cy: .06, d: .5, f: 1, s: 1 }),
    k(6.3, { ry: 2 * PI, d: 1.02, cx: -.06, s: 1, l: 1 }), k(7.3, { ry: 2 * PI, d: 1.02, cx: -.02, s: 1, l: 1 }),
    k(7.7, { wy: 1, z: 40, ry: 3 * PI - .75, rx: .12, d: .42, ex: 1 }), k(8.25, { wy: 1, z: 40, ry: 3 * PI - .55, rx: .12, d: .41, ex: 1 }),
    k(8.6, { wy: 1, z: 40, ry: 3 * PI - .1, rx: .06, d: .35 }), k(9.1, { wy: 1, z: 40, ry: 3 * PI + .35, rx: .06, d: .35 }),
    k(9.55, { ry: 4 * PI, d: .68, cx: .42, cy: .1, n: 1, r: 1 }), k(10, { ry: 4 * PI, d: .64, cx: .34, cy: .1, n: 1, r: 1 })];
  const keys = Object.keys(K[0][1]);
  const pose = (p) => { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1], t = ss(a, b, p), o = {}; for (const k of keys) o[k] = mix(A[k], B[k], t); return o; };

  let w = 0, h = 0, wide = true, base0 = 262;
  const size = () => {
    w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; wide = w > 860;
    base0 = wide ? 250 : 100 * (h / w) / (2 * Math.tan(14 * Math.PI / 180));
    const f = wide ? [-.215 * w, 0] : [0, 0];
    cam.setViewOffset(w, h, f[0], f[1], w, h);
  };
  const v3 = new T.Vector3(), tip = new T.Vector3();
  const spots = { c: [['fan', base, 0, 0, .9], ['wheel', base, 9.6, 3.4, .9]], p: [['pad', pad, 0, 11.6, .4]], b: [['start', shell, 0, 9, 7.6]], n: [['nozzle', shell, H, -1.7, 4.4]], r: [['rope', win, PW / 2 + 2.5, 46, 4.4]] };

  let run = 0, wait = 0, mode = 'vertical';
  function draw(p, m, drag, intro, time, dt, calm) {
    const o = pose(p);
    // clean the glass: by scroll in the opening, by the clock in the mode demo
    let t, km = 'vertical';
    if (p < 2.4) t = clamp((p - .02) / 1.72);
    else if (p < 6.1) { t = clamp((p - 5) / 1.1) * .075; run = t; wait = 0; mode = 'vertical'; }
    else if (p < 7.35) { km = mode; if (calm) run = clamp((p - 6.1) / 1.1); else if (run < 1) run = Math.min(1, run + dt / (mode === 'spot' ? 4 : 12)); else if ((wait += dt) > 1.4) { run = 0; wait = 0; } t = run; }
    else t = 1;
    if (p >= 7.35 && p < 7.6) { km = mode; t = Math.max(run, ss(7.35, 7.45, p)); if (mode === 'spot') km = t > .99 ? 'vertical' : 'spot'; }
    const [x, y] = at(t, km); paint(t, km);
    const on = 1 - clamp(o.z / 40), gone = o.wy;
    robot.position.set(x * on, y * on, .15 + o.z + (1 - intro) * 34);
    robot.rotation.set(o.rx + m[1] * .1 * gone, o.ry + (drag + m[0] * .16) * gone + (1 - intro) * -.5, 0);
    if (gone > .9) robot.position.y += Math.sin(time * 1.1) * .25;
    pad.position.z = .13 - o.ex * 11;
    spray.material.opacity = o.s * (t > 0 && t < 1 ? 1 : 0); spray.visible = spray.material.opacity > .01; if (spray.visible) mist(time);
    const pu = (time * .9) % 1; ring.scale.setScalar(1 + pu * .9); ring.material.opacity = o.b * (1 - pu);
    for (const n in line) { line[n].material.opacity = n === km ? o.l * .55 : 0; line[n].visible = n === km && o.l > .02; }
    win.position.y = gone * 190; win.visible = gone < .99; U.off.value.set(0, win.position.y); U.night.value = o.n;
    const near = o.d < .6 ? (wide ? 1 : 1.12) : 1;
    const dist = (o.d < .6 ? mix(o.d, o.d * near, gone) : o.d) * base0 * (wide ? 1 : (o.n ? mix(1, 1.05, o.n) : 1));
    const a = o.cx + m[0] * .05 * on, e = o.cy + m[1] * .03 * on, tz = mix(0, 44, gone);
    const tx = x * o.f * on, ty = mix(o.n * 4 + y * o.f * on, 0, gone);
    cam.position.set(tx + Math.sin(a) * dist, ty + Math.sin(e) * dist, tz + Math.cos(a) * Math.cos(e) * dist); cam.lookAt(tx, ty, tz);
    sun.intensity = mix(1.5, .75, o.n); scene.environmentIntensity = mix(.42, .3, o.n); sun.color.setHex(0xfff4e6).lerp(new T.Color(0xa9c0ff), o.n);
    robot.updateMatrixWorld(true); cam.updateMatrixWorld();
    // cords start at the bottom of the handle and stay in world space
    const from = (dx) => shell.localToWorld(v3.set(dx, -10.4, 6.9)).clone(), s1 = from(-.32), s2 = from(.32);
    const out = shell.localToWorld(tip.set(0, -13, 8.4)).clone(), cut = o.n;
    cableTo([s1, out.clone().add(new T.Vector3(-.4, 0, 0)), new T.Vector3(out.x - 1 - cut * 6, out.y - 26, mix(5, out.z, gone)), new T.Vector3(out.x + mix(3, -14, cut), out.y - mix(100, 46, cut), mix(4, out.z - 6, gone))]);
    const hk = new T.Vector3(PW / 2 + 2.5, 44.8 + win.position.y, 4.6), sag = new T.Vector3(mix(out.x, hk.x, .45), out.y - 12, 6);
    ropeTo(gone > .5 ? [s2, out.clone().add(new T.Vector3(.4, 0, 0)), new T.Vector3(out.x + 2, out.y - 26, out.z), new T.Vector3(out.x - 3, out.y - 100, out.z)] : [s2, out.clone().add(new T.Vector3(.5, -.5, 0)), sag, new T.Vector3(hk.x - 3, mix(out.y, hk.y, .55), 5), hk]);
    ropeM.color.setHex(0x9a9da1).lerp(new T.Color(0x426bff), ss(.2, 1, o.r));
    R.render(scene, cam);
    const lab = {}, sh = (g) => { for (const [n, ob, a1, b1, c1x] of spots[g]) { ob.localToWorld(v3.set(a1, b1, c1x)); v3.project(cam); lab[n] = [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h]; } };
    if ((p > 2.15 && p < 2.95) || (p > 7.65 && p < 8.3)) sh('p'); if (p > 8.55 && p < 9.2) sh('c'); if (p > 4.25 && p < 5) sh('b'); if (p > 5.25 && p < 6) sh('n'); if ((p > 3.3 && p < 4) || p > 9.5) sh('r');
    onLabels(lab, t, km);
  }
  size();
  return { draw, size, setMode: (n) => { mode = n; run = 0; wait = 0; }, _run: (v) => { run = v; } };
}
