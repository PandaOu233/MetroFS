// 佛山地铁3号线 模拟乘车 —— 主程序
import * as THREE from 'three';
import * as B from './build.js';
import * as T from './tex.js';
import { Sound } from './sound.js';
import { ASPHALT, BRIDGE, roadHeight, createTraffic, carOffset } from './traffic.js';
import { Crowd } from './crowd.js';

const ACCENTS = ['#8fb3e0', '#93cbbf', '#e7ab97', '#eed592', '#bcb0ea', '#a4c8f2', '#f2b0be', '#8fc6d8', '#cdb7a4', '#acd6b6', '#d9c6ef', '#f3c49a'];
const ANN_DELAY = 3.0;   // 出站后多久开始播报
const AFTER_ANN = 5.0;   // 播报结束后多久到站
const CAR2 = B.carCenter(2);

export function startApp({ stations, audio, crowdPreference }) {
  const ST = stations;
  const N = ST.length;
  const $ = (id) => document.getElementById(id);
  // 全局里程：每段区间长度由播报时长决定
  const GX = [0];
  for (let j = 1; j < N; j++) GX[j] = GX[j - 1] + legProfile(ANN_DELAY + ST[j].dur + AFTER_ANN).end;
  // 室外区段（连续的高架站组成一段）：洞口 → 爬坡 → 高架 → 下坡 → 洞口
  const E_UG = -8.5, E_VIA = 11, RAMP = 420, PORTAL_OFF = 85;
  const RUNS = [];
  for (let i = 0; i < N; i++) {
    if (!ST[i].elev || (i > 0 && ST[i - 1].elev)) continue;
    let b = i;
    while (b + 1 < N && ST[b + 1].elev) b++;
    const P0 = i > 0 ? GX[i - 1] + PORTAL_OFF : -1e6;
    const up = Math.min(P0 + RAMP, GX[i] - 75);
    const P1 = b < N - 1 ? GX[b + 1] - PORTAL_OFF : 1e7;
    const dn = b < N - 1 ? Math.max(P1 - RAMP, GX[b] + 75) : 1e7 - 1;
    RUNS.push({ a: i, b, P0, P1, kx: [P0, up, dn, P1], ke: [E_UG, E_VIA, E_VIA, b < N - 1 ? E_UG : E_VIA], x0: (i > 0 ? GX[i - 1] : 0) - 600, x1: b < N - 1 ? GX[b + 1] + 600 : GX[b] + 1600 });
  }
  const profAt = (R, x) => {
    const k = R.kx, e = R.ke;
    if (x <= k[0]) return e[0];
    for (let q = 1; q < 4; q++) if (x <= k[q]) return e[q - 1] + (e[q] - e[q - 1]) * (x - k[q - 1]) / Math.max(1e-3, k[q] - k[q - 1]);
    return e[3];
  };

  // ================= 渲染器 =================
  const cv = $('gl');
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const mobile = /Android|iPhone|iPad|Mobile|HarmonyOS/i.test(navigator.userAgent) || Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: DPR < 1.5, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  let quality = mobile ? 1 : 2, manualQuality = false;
  const QPR = () => [0.7, Math.min(DPR, 1.25), Math.min(DPR, 1.8)][quality];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030405');
  scene.fog = new THREE.Fog('#030405', 40, 420);
  const camera = new THREE.PerspectiveCamera(64, 1, 0.04, 2600);
  camera.rotation.order = 'YXZ';

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(QPR());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 78 : 64;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  scene.add(new THREE.HemisphereLight('#ffffff', '#c9ced6', 2.6));
  const sun = new THREE.DirectionalLight('#ffffff', 0.9);
  sun.position.set(0.3, 1, 0.45);
  scene.add(sun);
  const head = new THREE.SpotLight('#fff3e0', 80, 160, 0.42, 0.7, 1.1);
  head.position.set(B.carCenter(0) + B.CAR_HALF + 2.2, 1.6, 0);
  head.target.position.set(head.position.x + 50, 0.8, 0);
  scene.add(head, head.target);

  // ================= 材质 =================
  const cut = { value: new THREE.Vector4(1e9, 1e9, 1e9, 1e9) };   // 两个车站区间（列车坐标系）
  const outR = { value: new THREE.Vector2(1e9, 1e9) };             // 室外区间
  const U = {
    uCut: cut, uOut: outR,
    uKx: { value: new THREE.Vector4(-1e9, -1e9 + 1, 1e9, 1e9 + 1) }, uKe: { value: new THREE.Vector4(-8.5, -8.5, -8.5, -8.5) },
    uHazeC: { value: new THREE.Color('#bfd0df') }, uHaze: { value: new THREE.Vector2(160, 1900) },
  };
  const GLSL_PROF = `uniform vec4 uKx; uniform vec4 uKe;
float profE(float x){
  if (x <= uKx.x) return uKe.x;
  if (x <= uKx.y) return mix(uKe.x, uKe.y, (x - uKx.x) / max(1e-3, uKx.y - uKx.x));
  if (x <= uKx.z) return mix(uKe.y, uKe.z, (x - uKx.y) / max(1e-3, uKx.z - uKx.y));
  if (x <= uKx.w) return mix(uKe.z, uKe.w, (x - uKx.z) / max(1e-3, uKx.w - uKx.z));
  return uKe.w;
}`;
  const IN_CUT = '((vWX > uCut.x && vWX < uCut.y) || (vWX > uCut.z && vWX < uCut.w))';
  const IN_OUT = '(vWX > uOut.x && vWX < uOut.y)';
  // 统一的着色器注入：mode 'tunnel' 车站/室外处挖空；'via' 只在室外显示；'wall' U 型槽挡墙；'ground' 地面系（随地形起伏）
  const patch = (m, mode, opt = {}) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      const bend = mode === 'ground';
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWX; varying float vWY; varying float vWZ;\n' + GLSL_PROF)
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
vec4 wpos = modelMatrix * mvPosition;
vWX = wpos.x; vWZ = wpos.z;
${bend ? 'wpos.y -= profE(wpos.x);' : ''}
vWY = wpos.y;
mvPosition = viewMatrix * wpos;
gl_Position = projectionMatrix * mvPosition;`);
      let disc = '';
      if (mode === 'tunnel') disc = `if (${IN_CUT} || ${IN_OUT}) discard;`;
      if (mode === 'via') disc = `if (${IN_CUT} || !${IN_OUT}) discard;`;
      if (mode === 'wall') disc = `float eg = profE(vWX); if (${IN_CUT} || !${IN_OUT} || eg > 0.3 || vWY > -eg) discard;`;
      if (mode === 'ground' && opt.trench) disc = `if (${IN_OUT} && vWZ > -9.0 && vWZ < 3.6 && profE(vWX) < 0.4) discard;`;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWX; varying float vWY; varying float vWZ;\nuniform vec4 uCut; uniform vec2 uOut; uniform vec3 uHazeC; uniform vec2 uHaze;\n' + GLSL_PROF)
        .replace('void main() {', 'void main() {\n' + disc);
      if (opt.haze) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
 gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeC, smoothstep(uHaze.x, uHaze.y, vFogDepth));
#endif`);
    };
    m.customProgramCacheKey = () => mode + (opt.trench ? 't' : '') + (opt.haze ? 'h' : '');
    return m;
  };
  const addCut = (m) => patch(m, 'tunnel');
  const M = {
    v: new THREE.MeshLambertMaterial({ vertexColors: true }),
    vD: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
    psdGlass: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    ads: new THREE.MeshBasicMaterial({ map: T.makeAds() }),
    way: new THREE.MeshBasicMaterial({ map: T.makeWayfinding(), side: THREE.DoubleSide }),
    floor: new THREE.MeshLambertMaterial({ map: T.makeFloorTex() }),
    carFloor: new THREE.MeshLambertMaterial({ map: T.makeCarFloorTex() }),
    tunV: addCut(new THREE.MeshLambertMaterial({ vertexColors: true })),
    tunL: addCut(new THREE.MeshBasicMaterial({ vertexColors: true })),
    shell: addCut(new THREE.MeshLambertMaterial({ map: T.makeTunnelTex(), side: THREE.DoubleSide, color: '#a9a9a4' })),
    lamp: new THREE.MeshBasicMaterial({ color: '#3a0d0d' }),
  };

  // ================= 列车 =================
  const train = new THREE.Group();
  scene.add(train);
  const car = B.buildCar();
  const mtx = new THREE.Matrix4();
  const carInst = (geo, mat, order = 0) => {
    const m = new THREE.InstancedMesh(geo, mat, B.NCARS);
    for (let i = 0; i < B.NCARS; i++) m.setMatrixAt(i, mtx.makeTranslation(B.carCenter(i), 0, 0));
    m.computeBoundingSphere();
    m.renderOrder = order;
    train.add(m);
    return m;
  };
  const pids = { L: T.canvas(1024, 256), R: T.canvas(1024, 256) };
  const pidsTex = { L: T.toTex(pids.L), R: T.toTex(pids.R) };
  const led = new T.LedBoard(5);
  carInst(car.g, M.v);
  carInst(car.lights, M.light);
  carInst(car.floor, M.carFloor);
  carInst(car.lcdL, new THREE.MeshBasicMaterial({ map: pidsTex.L }));
  carInst(car.lcdR, new THREE.MeshBasicMaterial({ map: pidsTex.R }));
  carInst(car.led, new THREE.MeshBasicMaterial({ map: led.tex }));
  carInst(car.ads, M.ads);
  carInst(car.lamps, M.lamp);
  carInst(car.glass, M.glass, 3);
  // 贯通道
  const bel = new THREE.InstancedMesh(B.buildBellows(), M.v, B.NCARS - 1);
  for (let i = 0; i < B.NCARS - 1; i++) bel.setMatrixAt(i, mtx.makeTranslation(B.carCenter(i) - B.PITCH / 2, 0, 0));
  bel.computeBoundingSphere();
  train.add(bel);
  // 司机室
  const cab = B.buildCab();
  const destTex = T.makeDestLED();
  const cabC = T.canvas(256, 128);
  const cabTex = T.toTex(cabC);
  for (const [x, ry] of [[B.carCenter(0) + B.CAR_HALF, 0], [B.carCenter(B.NCARS - 1) - B.CAR_HALF, Math.PI]]) {
    const g = new THREE.Group();
    g.position.x = x; g.rotation.y = ry;
    g.add(new THREE.Mesh(cab.g, M.v), new THREE.Mesh(cab.lights, M.light), new THREE.Mesh(cab.dest, new THREE.MeshBasicMaterial({ map: destTex })),
      new THREE.Mesh(cab.screen, new THREE.MeshBasicMaterial({ map: cabTex })));
    const gm = new THREE.Mesh(cab.glass, M.glass); gm.renderOrder = 3; g.add(gm);
    train.add(g);
  }
  // 车门
  const leaf = B.buildLeaf();
  const doorList = [];
  for (let i = 0; i < B.NCARS; i++) for (const d of B.DOORS) for (const s of [-1, 1]) for (const l of [-1, 1]) doorList.push({ x: B.carCenter(i) + d, s, l });
  const doorM = new THREE.InstancedMesh(leaf.g, M.v, doorList.length);
  const doorG = new THREE.InstancedMesh(leaf.glass, M.glass, doorList.length);
  doorG.renderOrder = 3;
  train.add(doorM, doorG);
  const _o = new THREE.Object3D();
  const doorOpen = { '-1': 0, '1': 0 };
  function setDoors() {
    doorList.forEach((d, k) => {
      const o = doorOpen[d.s];
      const e = THREE.MathUtils.smoothstep(o, 0, 1);
      const out = Math.min(1, o * 8) * 0.09;
      _o.position.set(d.x + d.l * (0.325 + 0.63 * e), 0, d.s * (1.36 + out));
      _o.rotation.set(0, d.s < 0 ? Math.PI : 0, 0);
      _o.updateMatrix();
      doorM.setMatrixAt(k, _o.matrix);
      doorG.setMatrixAt(k, _o.matrix);
    });
    doorM.instanceMatrix.needsUpdate = true;
    doorG.instanceMatrix.needsUpdate = true;
    doorM.computeBoundingSphere(); doorG.computeBoundingSphere();
  }
  setDoors();
  // 吊环
  const handles = [];
  for (let i = 0; i < B.NCARS; i++) for (const s of [-1, 1]) for (let x = -8.85; x <= 8.86; x += 0.37) {
    if (Math.abs(((x + 8.2) % 2.05 + 2.05) % 2.05) < 0.12) continue;
    if (B.DOORS.some(d => Math.abs(x - d) < 0.62)) continue;
    handles.push({ x: B.carCenter(i) + x, z: s * 0.78, ph: Math.random() * 6.28, f: 0.9 + Math.random() * 0.3 });
  }
  const handM = new THREE.InstancedMesh(B.buildHandle(), M.v, handles.length);
  train.add(handM);
  const _e = new THREE.Euler();
  function setHandles(t, swing, sway) {
    handles.forEach((h, k) => {
      _o.position.set(h.x, 3.075, h.z);
      _e.set(Math.sin(t * h.f * 1.6 + h.ph) * sway, 0, swing + Math.sin(t * h.f * 2.1 + h.ph) * sway * 0.6);
      _o.rotation.copy(_e);
      _o.updateMatrix();
      handM.setMatrixAt(k, _o.matrix);
    });
    handM.instanceMatrix.needsUpdate = true;
  }
  setHandles(0, 0, 0);
  handM.computeBoundingSphere();

  // ================= 隧道 =================
  const TX0 = -240, TN = 64;
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const tun = B.buildTunnel(TX0, TN);
  tunnel.add(new THREE.Mesh(tun.shell, M.shell), new THREE.Mesh(tun.g, M.tunV), new THREE.Mesh(tun.lights, M.tunL));
  tunnel.add(new THREE.Mesh(B.buildTrack(TX0, TN), M.v));
  const lz = Math.sqrt(2.75 * 2.75 - 1.02 * 1.02) - 0.08;
  const gp = [];
  for (let k = 0; k < TN; k++) gp.push([TX0 + k * B.TUN_MOD + 6, 2.63, lz - 0.16]);
  const glowU = { uStretch: { value: 0 }, uSize: { value: new THREE.Vector2(0.55, 0.32) }, map: { value: T.makeGlowTex() }, uCut: cut, uOut: outR, color: { value: new THREE.Color('#ffe6bf') } };
  const glowM = new THREE.ShaderMaterial({
    uniforms: glowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float uStretch; uniform vec2 uSize; attribute vec3 center; attribute vec2 corner; varying vec2 vUv; varying float vWX;
      void main(){ vec3 p = center + vec3(corner.x*(uSize.x+uStretch), corner.y*uSize.y, 0.0); vec4 wp = modelMatrix*vec4(p,1.0); vWX = wp.x; vUv = corner*0.5+0.5; gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform sampler2D map; uniform vec4 uCut; uniform vec2 uOut; uniform vec3 color; uniform float uStretch; varying vec2 vUv; varying float vWX;
      void main(){ if ((vWX > uCut.x && vWX < uCut.y) || (vWX > uCut.z && vWX < uCut.w) || (vWX > uOut.x && vWX < uOut.y)) discard; vec4 t = texture2D(map, vUv); float k = 0.85/(1.0+uStretch*0.35); gl_FragColor = vec4(color*t.rgb*t.a*k, 1.0); }`,
  });
  const glows = new THREE.Mesh(B.buildGlows(gp), glowM);
  glows.frustumCulled = false;
  glows.renderOrder = 4;
  tunnel.add(glows);

  // ================= 室外：天空 / 地面 / 高架桥 / 城市 =================
  const outdoor = new THREE.Group();
  outdoor.visible = false;
  scene.add(outdoor);
  const skyU = { uTime: { value: 0 }, uTop: { value: new THREE.Color('#2a68c4') }, uHor: { value: new THREE.Color('#b6cde3') }, uGnd: { value: new THREE.Color('#c3cdd2') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2300, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uGnd; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.5));
        if (y < 0.0) c = mix(uHor, uGnd, clamp(-y * 8.0, 0.0, 1.0));
        vec3 sd = normalize(vec3(0.3, 0.55, 0.45));
        float s = max(dot(d, sd), 0.0);
        c += vec3(1.0, 0.9, 0.7) * (pow(s, 900.0) * 3.0 + pow(s, 10.0) * 0.12);
        if (y > 0.015) {
          vec2 uv = d.xz / (y + 0.1) * 1.4 + vec2(uTime * 0.006, uTime * 0.002);
          float cl = n(uv) * 0.5 + n(uv * 2.03 + 3.1) * 0.3 + n(uv * 4.1 + 7.7) * 0.2;
          cl = smoothstep(0.5, 0.78, cl) * smoothstep(0.015, 0.2, y);
          c = mix(c, vec3(1.0) * (0.92 + 0.08 * y), cl * 0.8);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  outdoor.add(sky);
  const skyline = new THREE.Mesh(new THREE.CylinderGeometry(2000, 2000, 320, 48, 1, true), new THREE.MeshBasicMaterial({ map: T.makeSkylineTex(), transparent: true, side: THREE.BackSide, depthWrite: false, fog: false, color: '#e6edf2' }));
  skyline.material.map.repeat.set(5, 1);
  skyline.renderOrder = -9; skyline.frustumCulled = false;
  outdoor.add(skyline);
  const groundMat = patch(new THREE.MeshLambertMaterial({ map: T.makeGroundTex() }), 'ground', { trench: true, haze: true });
  // 高架桥（模块化，按相位平移）
  const via = B.buildViaduct(-600, 74);
  const viaG = new THREE.Group();
  const mVia = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'via', { haze: true });
  const mWall = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall', { haze: true });
  const viaM = new THREE.Mesh(via.g, mVia), wallM = new THREE.Mesh(via.walls, mWall);
  viaM.frustumCulled = wallM.frustumCulled = false;
  viaG.add(viaM, wallM);
  outdoor.add(viaG);
  // 城市：按区段生成（分块以便剔除）
  const mGround = (opt) => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground', Object.assign({ haze: true }, opt));
  const mBld = patch(new THREE.MeshLambertMaterial({ vertexColors: true, map: T.makeFacadeTex() }), 'ground', { haze: true });
  const mRoad = mGround({ trench: true }), mLand = mGround({}), mTree = mGround({});
  const treeGeo = B.buildTreeGeo();
  const portalGeo = B.buildPortal();
  const mPortal = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'plain', { haze: true });
  const BPAL = ['#f1eee8', '#e6e1d7', '#dde1e6', '#f4f2ed', '#d3dce4', '#ead9c6', '#d8d0c4', '#ccd6df', '#ebe6dc', '#cfa088', '#bfcfd9', '#e9e2cf'];
  const TREEC = ['#4f8f45', '#5a9c4e', '#3f7f3c', '#6aa456', '#4a8a50'];
  const _c = new THREE.Color();
  for (const R of RUNS) {
    const rnd = B.rng(R.a * 7919 + 13);
    const grp = new THREE.Group();
    outdoor.add(grp);
    R.group = grp; R.chunks = [];
    const ox = R.x0, X0 = R.x0, X1 = R.x1;
    // 地面网格沿坡道折点切分，避免插值使地面穿出路面。
    const terrain = new B.Geo(), plane = new THREE.PlaneGeometry();
    const limits = [X0 - 2600, ...R.kx.filter(x => x > X0 && x < X1), X1 + 2600];
    for (let i = 1; i < limits.length; i++) {
      const a = limits[i - 1] - ox, b = limits[i] - ox;
      terrain.add(plane, { x: (a + b) / 2, rx: -Math.PI / 2, sx: b - a, sy: 3600, uv: [a / 48, 0, b / 48, 75] });
    }
    const ground = new THREE.Mesh(terrain.build(), groundMat);
    ground.frustumCulled = false;
    grp.add(ground);
    // 地标区
    R.river = Infinity;
    const zones = [];
    const lands = new B.Geo();
    const addLand = (geo, x, type, x0, x1) => { zones.push({ x0: x + x0, x1: x + x1, type }); lands.add(geo, { x: x - ox }, null); };
    for (let i = R.a; i <= R.b; i++) {
      if (i < N - 1 && ST[i + 1].elev) {
        R.river = GX[i] + (GX[i + 1] - GX[i]) * 0.55;
        addLand(B.buildRiver(), R.river, 'river', -130, 130);
      }
      if (i < N - 1 && !ST[i + 1].elev && i > R.a) addLand(B.buildPonds(i), GX[i] + 380, 'ponds', -200, 290);
      if (i === N - 1) addLand(B.buildCampus(), GX[i], 'campus', -230, 170);
    }
    const inZone = (x, pad) => zones.some((z) => x > z.x0 - pad && x < z.x1 + pad);
    const roads = [];
    for (let x = X0 + 120; x < X1; x += 240 + rnd() * 160) if (!inZone(x, 20) && Math.abs(x - GX[R.a]) > 90 && (R.b === R.a || Math.abs(x - GX[R.b]) > 90)) roads.push(x);
    const nearRoad = (x, w) => roads.some((r) => Math.abs(x - r) < 13 + w / 2);
    // 道路
    const rg = new B.Geo();
    const asph = new THREE.Color('#55585c'), side = new THREE.Color('#bab7af'), mark = new THREE.Color('#e9e7e0');
    const roadCuts = [X0, ...R.kx.filter(x => x > X0 && x < X1), X1];
    if (Number.isFinite(R.river)) for (const d of BRIDGE) roadCuts.push(R.river - d, R.river + d);
    roadCuts.sort((a, b) => a - b);
    // 所有道路顶点按里程抬升，跨河段加护栏和桥墩。
    function roadBox(a, b, bottom, top, z0, z1, color) {
      const start = rg.p.length;
      rg.box(a - ox, b - ox, bottom, top, z0, z1, color);
      for (let j = start; j < rg.p.length; j += 3) rg.p[j + 1] += roadHeight(rg.p[j] + ox, R.river);
    }
    for (let k = 1; k < roadCuts.length; k++) {
      const a = roadCuts[k - 1], b = roadCuts[k];
      const bridge = Math.abs((a + b) / 2 - R.river) <= BRIDGE[1];
      const base = bridge ? -0.65 : -ASPHALT;
      roadBox(a, b, base, 0, 14, 30, asph);
      roadBox(a, b, base, 0.08, 11.5, 14, side);
      roadBox(a, b, base, 0.08, 30, 32.5, side);
      roadBox(a, b, 0.002, 0.007, 21.85, 22.15, new THREE.Color('#d8b24a'));
      roadBox(a, b, base, 0, -21, -11, asph);
      if (bridge) for (const z of [11.6, 32.4, -20.9, -11.1]) {
        roadBox(a, b, 0, 0.52, z - 0.1, z + 0.1, side);
        roadBox(a, b, 0.52, 0.58, z - 0.14, z + 0.14, mark);
      }
    }
    if (Number.isFinite(R.river)) for (let x = R.river - 60; x <= R.river + 60; x += 30) {
      for (const z of [16, 28, -16]) rg.cylY(x - ox, -1, 1.3, z, 0.85, side);
    }
    for (let x = X0; x < X1 - 4.5; x += 12) for (const z of [18, 26]) {
      roadBox(x, x + 4.5, 0.002, 0.008, z - 0.08, z + 0.08, mark);
    }
    for (const r of roads) {
      const x = r - ox;
      rg.box(x - 9, x + 9, 0.012, 0.076, -900, 900, asph);
      rg.box(x - 0.09, x + 0.09, 0.078, 0.083, -900, 900, mark);
      for (const zz of [-14, 36]) for (let k = 0; k < 7; k++) rg.box(x - 8 + k * 2.5, x - 7 + k * 2.5, 0.078, 0.083, zz - 2, zz + 2, mark);
    }
    const roadM = new THREE.Mesh(rg.build(), mRoad);
    roadM.frustumCulled = false;
    grp.add(roadM);
    if (!lands.empty) { const lm = new THREE.Mesh(lands.build(), mLand); lm.frustumCulled = false; grp.add(lm); }
    // 洞口
    for (const [P, ry] of [[R.P0, 0], [R.P1, Math.PI]]) {
      if (Math.abs(P) > 1e5 && P !== R.P0) continue;
      if (P < -1e5 || P > 1e6) continue;
      const pm = new THREE.Mesh(portalGeo, mPortal);
      pm.position.x = P - ox; pm.rotation.y = ry;
      grp.add(pm);
    }
    // 建筑与树（每 400 m 一块）
    const CH = 400;
    for (let cx = X0; cx < X1; cx += CH) {
      const bg = new B.Geo();
      const trees = [];
      const addB = (x, z, w, d, h) => {
        const col = new THREE.Color(BPAL[Math.floor(rnd() * BPAL.length)]);
        bg.box(x - w / 2 - ox, x + w / 2 - ox, 0, h, z - d / 2, z + d / 2, col, null, { uvs: [Math.max(1, Math.round(w / 3.6)), Math.max(1, Math.round(h / 3.4))] });
        bg.box(x - w / 2 - 0.4 - ox, x + w / 2 + 0.4 - ox, h, h + 0.7, z - d / 2 - 0.4, z + d / 2 + 0.4, new THREE.Color('#9da3a8'), null, { uv: [0.02, 0.94, 0.1, 0.98] });
        if (h > 30 && rnd() < 0.5) bg.box(x - 2 - ox, x + 2 - ox, h + 0.7, h + 4, z - 2, z + 2, new THREE.Color('#c9ced2'), null, { uv: [0.02, 0.94, 0.1, 0.98] });
      };
      for (const sd of [-1, 1]) for (const row of [0, 1]) {
        let x = cx;
        while (x < cx + CH) {
          const w = 12 + rnd() * 24, d = 12 + rnd() * 14, xc = x + w / 2;
          const zc = sd * ((sd > 0 ? 42 : 30) + row * 34 + rnd() * 6 + d / 2);
          if (!nearRoad(xc, w) && !inZone(xc, w / 2 + 25)) addB(xc, zc, w, d, (row ? 14 : 7) + rnd() * (row ? 30 : 16));
          x += w + 5 + rnd() * 16;
        }
      }
      for (let i = 0; i < CH / 9; i++) {
        const x = cx + rnd() * CH, sd = rnd() < 0.5 ? -1 : 1, z = sd * (120 + Math.pow(rnd(), 0.8) * 760);
        if (nearRoad(x, 30) || Math.abs(x - R.river) < 96 || (inZone(x, 30) && Math.abs(z) < 320)) continue;
        const tall = rnd() > 0.72;
        addB(x, z, 16 + rnd() * 22, 16 + rnd() * 20, tall ? 55 + rnd() * 80 : 20 + rnd() * 34);
      }
      for (let x = cx + 4; x < cx + CH; x += 15) {
        if (nearRoad(x, 18) || inZone(x, 11)) continue;
        trees.push([x, 12.6 + rnd() * 0.4, 0.85 + rnd() * 0.35]);
        trees.push([x + 7, 31.4 + rnd() * 0.4, 0.85 + rnd() * 0.35]);
        if (rnd() < 0.5) trees.push([x + rnd() * 8, -23 - rnd() * 4, 0.8 + rnd() * 0.5]);
      }
      for (let i = 0; i < 26; i++) {
        const x = cx + rnd() * CH, z = (rnd() < 0.5 ? -1 : 1) * (36 + rnd() * 260);
        if (!nearRoad(x, 6) && !inZone(x, 3)) trees.push([x, z, 0.9 + rnd() * 0.8]);
      }
      const ch = { cx: cx + CH / 2, meshes: [] };
      if (!bg.empty) { const m = new THREE.Mesh(bg.build(), mBld); m.frustumCulled = false; grp.add(m); ch.meshes.push(m); }
      if (trees.length) {
        const tm = new THREE.InstancedMesh(treeGeo, mTree, trees.length);
        trees.forEach(([x, z, sc], k) => {
          _o.position.set(x - ox, 0, z); _o.rotation.set(0, rnd() * 6.28, 0); _o.scale.set(sc, sc * (0.85 + rnd() * 0.3), sc); _o.updateMatrix();
          tm.setMatrixAt(k, _o.matrix);
          tm.setColorAt(k, _c.set(TREEC[Math.floor(rnd() * TREEC.length)]));
        });
        _o.scale.set(1, 1, 1);
        tm.frustumCulled = false;
        grp.add(tm); ch.meshes.push(tm);
      }
      R.chunks.push(ch);
    }
  }
  // 路面车辆
  const cars = createTraffic(B.rng(318)), carsN = cars.length;
  const carM = new THREE.InstancedMesh(B.buildCarGeo(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'plain', { haze: true }), carsN);
  carM.frustumCulled = false;
  const CARC = ['#f4f4f4', '#1d1f22', '#c9ccd0', '#8a1c1c', '#25456e', '#e8e3d6', '#5c6670', '#f4f4f4'];
  carM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let k = 0; k < carsN; k++) {
    carM.setColorAt(k, _c.set(CARC[k % CARC.length]));
  }
  outdoor.add(carM);
  const _o2 = new THREE.Object3D();
  function updateCars(t, G, R) {
    cars.forEach((c, k) => {
      const x = carOffset(c, t, G), worldX = G + x;
      // 以两轴接地点计算车身姿态，车长跨过坡顶时也保持刚性。
      const rear = roadHeight(worldX - 1.4, R.river) - profAt(R, worldX - 1.4);
      const front = roadHeight(worldX + 1.4, R.river) - profAt(R, worldX + 1.4);
      _o2.position.set(x, (rear + front) / 2, c.z);
      _o2.rotation.set(0, c.speed > 0 ? 0 : Math.PI, Math.atan2(front - rear, 2.8), 'ZYX');
      _o2.updateMatrix();
      if (worldX < R.x0 + 2.3 || worldX > R.x1 - 2.3) _o2.matrix.makeTranslation(0, -100, 0);
      carM.setMatrixAt(k, _o2.matrix);
    });
    carM.instanceMatrix.needsUpdate = true;
  }

  // ================= 车站（两个复用槽位） =================
  const stCache = {};
  const stGeo = (key) => {
    if (!stCache[key]) {
      if (key[0] === 'e') stCache[key] = B.buildElevStation(key[1]);
      else {
        const sides = key === 'R' ? { '-1': 'wall', '1': 'platform' } : key === 'B' ? { '-1': 'platform', '1': 'platform' } : { '-1': 'platform', '1': 'wall' };
        stCache[key] = B.buildStation(sides);
      }
    }
    return stCache[key];
  };
  const stKey = (st) => (st.elev ? 'e' + (st.side === 'R' ? 'R' : 'L') : st.side);
  const psdLeaf = B.buildPsdLeaf(), halfLeaf = B.buildHalfLeaf(), PLG = B.buildPlanterGeos();
  const bloomM = new THREE.MeshLambertMaterial();
  class Slot {
    constructor() {
      this.group = new THREE.Group();
      scene.add(this.group);
      this.signC = T.canvas(1024, 256); this.signT = T.toTex(this.signC, false, 8);
      this.stripC = T.canvas(1024, 128); this.stripT = T.toTex(this.stripC, false, 8);
      this.mSign = new THREE.MeshBasicMaterial({ map: this.signT });
      this.mStrip = new THREE.MeshBasicMaterial({ map: this.stripT });
      this.mAccent = new THREE.MeshLambertMaterial({ vertexColors: true });
      this.muralC = T.canvas(2048, 512); this.muralT = T.toTex(this.muralC, false, 8);
      this.mMural = new THREE.MeshBasicMaterial({ map: this.muralT });
      this.muralMin = -1;
      this.v = {}; this.cur = null; this.idx = -1; this.x = 0; this.psd = -1;
    }
    variant(side) {
      if (!this.v[side]) {
        const geo = stGeo(side);
        const g = new THREE.Group();
        g.add(new THREE.Mesh(geo.base, M.vD), new THREE.Mesh(geo.accent, this.mAccent), new THREE.Mesh(geo.lights, M.light),
          new THREE.Mesh(geo.signs, this.mSign));
        if (geo.ads) g.add(new THREE.Mesh(geo.ads, M.ads));
        if (geo.murals) g.add(new THREE.Mesh(geo.murals, this.mMural));
        if (geo.strips) g.add(new THREE.Mesh(geo.strips, this.mStrip));
        if (geo.way) g.add(new THREE.Mesh(geo.way, M.way));
        if (geo.floor) g.add(new THREE.Mesh(geo.floor, M.floor));
        if (geo.glass) { const m = new THREE.Mesh(geo.glass, M.psdGlass); m.renderOrder = 2; g.add(m); }
        const n = geo.leaves.length * 2;
        const LG = geo.leafType === 'half' ? halfLeaf : psdLeaf;
        const lf = new THREE.InstancedMesh(LG.g, M.v, Math.max(1, n));
        const lg = new THREE.InstancedMesh(LG.glass, M.psdGlass, Math.max(1, n));
        lg.renderOrder = 2;
        lf.count = lg.count = n;
        g.add(lf, lg);
        const np = Math.max(1, geo.planters.length);
        const pots = new THREE.InstancedMesh(PLG.pot, M.v, np), lvs = new THREE.InstancedMesh(PLG.leaf, M.v, np), blm = new THREE.InstancedMesh(PLG.bloom, bloomM, np * 6);
        blm.setColorAt(0, _c.set('#fff'));
        pots.count = lvs.count = blm.count = 0;
        g.add(pots, lvs, blm);
        g.userData = { leaves: geo.leaves, lf, lg, planters: geo.planters, pots, lvs, blm };
        g.visible = false;
        this.group.add(g);
        this.v[side] = g;
      }
      return this.v[side];
    }
    assign(i) {
      this.idx = i;
      const st = ST[i];
      for (const k in this.v) this.v[k].visible = false;
      this.cur = this.variant(stKey(st));
      this.cur.visible = true;
      T.drawSign(this.signC, st); this.signT.needsUpdate = true;
      T.drawStrip(this.stripC, st); this.stripT.needsUpdate = true;
      this.drawMural();
      this.setPlanters(st);
      this.mAccent.color.set(ACCENTS[i % ACCENTS.length]);
      this.psd = -1;
      this.setPSD(0);
    }
    drawMural() {
      const d = new Date();
      this.muralMin = d.getMinutes();
      T.drawMural(this.muralC, ST[this.idx], d);
      this.muralT.needsUpdate = true;
    }
    setPlanters(st) {
      const u = this.cur.userData;
      const th = (T.THEMES[st.n] || ['city'])[0];
      const cols = T.FLOWERS[th];
      let k = 0, b = 0;
      if (cols) {
        const dense = T.FLOWER_DENSE[th];
        const r = B.rng(st.n * 31 + 7);
        u.planters.forEach((p, i) => {
          if (!dense && i % 3) return;
          _o.position.set(p.x, 0, p.z); _o.rotation.set(0, r() * 0.3 - 0.15, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
          u.pots.setMatrixAt(k, _o.matrix); u.lvs.setMatrixAt(k, _o.matrix); k++;
          for (let q = 0; q < 6; q++) {
            const sc = 0.55 + r() * 0.45;
            _o.position.set(p.x + (r() - 0.5) * 0.9, 1.9 + r() * 0.24, p.z + (r() - 0.5) * 0.42); _o.rotation.set(r(), r(), 0); _o.scale.set(sc, sc, sc); _o.updateMatrix();
            u.blm.setMatrixAt(b, _o.matrix); u.blm.setColorAt(b, _c.set(cols[(q + i) % cols.length])); b++;
          }
        });
      }
      _o.scale.set(1, 1, 1);
      u.pots.count = u.lvs.count = k; u.blm.count = b;
      u.pots.instanceMatrix.needsUpdate = u.lvs.instanceMatrix.needsUpdate = u.blm.instanceMatrix.needsUpdate = true;
      if (u.blm.instanceColor) u.blm.instanceColor.needsUpdate = true;
      u.pots.computeBoundingSphere(); u.lvs.computeBoundingSphere(); u.blm.computeBoundingSphere();
    }
    setPSD(o) {
      if (!this.cur || Math.abs(o - this.psd) < 1e-4) return;
      this.psd = o;
      const { leaves, lf, lg } = this.cur.userData;
      const e = THREE.MathUtils.smoothstep(o, 0, 1);
      let k = 0;
      for (const L of leaves) for (const l of [-1, 1]) {
        _o.position.set(L.x + l * (0.5 + 0.96 * e), 0, L.z ?? L.s * 1.655);
        _o.rotation.set(0, l > 0 ? Math.PI : 0, 0);
        _o.updateMatrix();
        lf.setMatrixAt(k, _o.matrix); lg.setMatrixAt(k, _o.matrix);
        k++;
      }
      lf.instanceMatrix.needsUpdate = lg.instanceMatrix.needsUpdate = true;
      lf.computeBoundingSphere(); lg.computeBoundingSphere();
    }
    place(x) {
      this.x = x;
      this.group.position.x = x;
      this.group.visible = this.idx >= 0 && x > -260 && x < 560;
    }
    hide() { this.idx = -1; this.group.visible = false; }
  }
  const slots = [new Slot(), new Slot()];
  // 预构建三种车站几何，避免运行时卡顿
  [...new Set(ST.map(stKey))].forEach((k) => { slots[0].variant(k); slots[1].variant(k); });

  // 站台候车信息屏（仅起点站）
  const ppC = T.canvas(512, 288);
  const ppT = T.toTex(ppC);
  const monitor = new THREE.Group();
  {
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: ppT }));
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.0, 0.1), new THREE.MeshLambertMaterial({ color: '#1b1e23' }));
    box.position.z = -0.06;
    const rod1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.04), box.material);
    rod1.position.set(-0.5, 1.15, -0.06);
    const rod2 = rod1.clone(); rod2.position.x = 0.5;
    monitor.add(scr, box, rod1, rod2);
    monitor.position.set(6.2, 4.1, -3.4);
    monitor.lookAt(12.6, 2.7, -4.6);
  }

  // ================= 声音 =================
  const snd = new Sound();
  const bufs = {};
  // 解码异常不阻塞发车。保留模拟时钟上的字幕。
  function getBuf(n) {
    if (!bufs[n]) bufs[n] = snd.decode(audio[n]).catch(() => null);
    return bufs[n];
  }
  let journey = 0;
  function announce(i, delay = 0) {
    const token = journey;
    S.annIdx = i;
    S.annAt = snd.ctx.currentTime + delay;
    getBuf(i + 1).then((buffer) => {
      if (token !== journey || S.annIdx !== i) return;
      const remaining = S.annAt - snd.ctx.currentTime;
      if (buffer) snd.playAnn(buffer, Math.max(0, remaining), Math.max(0, -remaining));
      else toast('这段报站音频无法播放，字幕和行程照常继续');
    });
  }
  function dropBufs(keep) { for (const k in bufs) if (!keep.includes(+k)) delete bufs[k]; }

  // ================= 运动曲线 =================
  function profile(s0, v0, segs) {
    const P = [];
    let s = s0, v = v0, t = 0;
    for (const g of segs) { P.push({ t0: t, s, v, a: g.a, d: g.d }); s += v * g.d + 0.5 * g.a * g.d * g.d; v += g.a * g.d; t += g.d; }
    return {
      T: t, end: s,
      at(tt) {
        tt = Math.max(0, Math.min(t, tt));
        let p = P[0];
        for (const q of P) if (tt >= q.t0) p = q;
        const d = tt - p.t0;
        return { s: p.s + p.v * d + 0.5 * p.a * d * d, v: Math.max(0, p.v + p.a * d), a: tt >= t ? 0 : p.a };
      },
    };
  }
  function legProfile(Tt) {
    const A = 0.95, Bk = 0.85, VC = 22.2;
    const vm = Math.min(VC, Tt / (1 / A + 1 / Bk));
    const ta = vm / A, tb = vm / Bk, tc = Math.max(0, Tt - ta - tb);
    return profile(0, 0, [{ d: ta, a: A }, { d: tc, a: 0 }, { d: tb, a: -Bk }]);
  }

  // ================= 状态 =================
  const S = {
    mode: 'board', phase: 'arrive', cur: 0, next: 1, s: 0, v: 0, a: 0, aS: 0, t: 0, prof: null,
    annStarted: false, closeAt: Infinity, waitBoard: false, ended: false, tunPhase: 0, side: 'L', clock: 0,
  };
  let slotCur = slots[0], slotNext = slots[1];

  // ================= 相机 =================
  const VIEWS = {
    car: { p: [CAR2 + 4.1, 2.58, 0.12], yaw: 1.49, pitch: -0.085 },
    door: { p: [CAR2 + 2.72, 2.55, 0.42], yaw: 0.12, pitch: 0.1 },
    doorR: { p: [CAR2 + 1.94, 2.55, -0.42], yaw: Math.PI + 0.12, pitch: 0.1 },
    cab: { p: [B.carCenter(0) + B.CAR_HALF + 0.71, 2.56, -0.34], yaw: -Math.PI / 2, pitch: -0.265 },
    gang: { p: [B.carCenter(B.NCARS - 1) - 8.7, 2.62, 0], yaw: -Math.PI / 2, pitch: -0.03 },
    board: { p: [12.6, 2.7, -4.6], yaw: 2.55, pitch: 0.02 },
  };
  // ================= 人流 =================
  const crowd = new Crowd(scene, {
    exclude(x, z, kind, slot) {
      if (kind === 'car' || kind === 'seat') {
        if (x > CAR2 + 1.0 && x < CAR2 + 5.6) return true;              // 车厢/车门视角
        if (x < B.carCenter(B.NCARS - 1) - 6.4) return true;              // 贯通道视角
        if (x > B.carCenter(0) + 8.8) return true;
      }
      if (kind === 'door') return Math.abs(x - (CAR2 + 2.33)) < 0.5;          // 车门视角正对的门不安排上下车
      if (kind === 'plat' && slot && slot.idx === 0) {
        if (Math.hypot(x - 12.6, z + 4.6) < 2.0) return true;           // 上车视角站位
        if (x > 10.9 && x < 13.4 && z > -5.2 && z < -1.4) return true;    // 上车路线
      }
      return false;
    },
  });
  let crowdLevel = [0, 1, 2].includes(crowdPreference) ? crowdPreference : 1;
  crowd.setLevel(crowdLevel);
  const busyOf = (i) => (ST[i].x.length ? 1.4 : 1) * (i === 0 ? 1.2 : 1);
  const platMode = (i) => (i === N - 1 ? 'terminal' : 'normal');
  const cam = { view: 'board', p: new THREE.Vector3(...VIEWS.board.p), yaw: VIEWS.board.yaw, pitch: VIEWS.board.pitch, look: { yaw: 0, pitch: 0, ty: 0, tp: 0 }, anim: null };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function setView(v, instant) {
    if (S.mode === 'board' && v !== 'board') return;
    // 跨车厢切换直接定位，避免镜头穿过隔墙和乘客。
    if (Math.abs(cam.p.x - VIEWS[v].p[0]) > B.CAR_HALF || reducedMotion.matches || snd.ctx.state !== 'running') instant = true;
    cam.view = v;
    const V = VIEWS[v];
    cam.look.ty = cam.look.tp = 0;
    if (instant) { cam.p.set(...V.p); cam.yaw = V.yaw; cam.pitch = V.pitch; cam.look.yaw = cam.look.pitch = 0; cam.anim = null; }
    else cam.anim = { from: { p: cam.p.clone(), yaw: cam.yaw + cam.look.yaw, pitch: cam.pitch + cam.look.pitch }, keys: [{ p: new THREE.Vector3(...V.p), yaw: V.yaw, pitch: V.pitch }], t: 0, d: 0.9 };
    if (!instant) { cam.look.yaw = 0; cam.look.pitch = 0; }
    document.querySelectorAll('[data-view]').forEach((b) => {
      b.disabled = S.mode === 'board';
      b.classList.toggle('on', b.dataset.view === v || (v === 'doorR' && b.dataset.view === 'door'));
      b.setAttribute('aria-pressed', b.classList.contains('on'));
      b.setAttribute('aria-label', b.textContent + '视角');
    });
    $('hint').classList.remove('show');
    $('ui').classList.toggle('boarding', S.mode === 'board');
  }
  function camAnimPath(keys, d, done) {
    cam.anim = { from: { p: cam.p.clone(), yaw: cam.yaw + cam.look.yaw, pitch: cam.pitch + cam.look.pitch }, keys, t: 0, d, done };
    cam.look.yaw = cam.look.pitch = cam.look.ty = cam.look.tp = 0;
  }
  // 拖动环视
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const k = (mobile ? 0.006 : 0.0042) * (camera.fov / 64);
    cam.look.ty += (e.clientX - drag.x) * k;
    cam.look.tp = THREE.MathUtils.clamp(cam.look.tp + (e.clientY - drag.y) * k, -0.9, 0.7);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = () => { drag = null; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('dblclick', () => { cam.look.ty = 0; cam.look.tp = 0; });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || S.teleporting) return;
    if (e.key === 'Escape') { toggleMap(false); return; }
    if (e.key.toLowerCase() === 'm' && !$('endCard').classList.contains('show')) { toggleMap(); return; }
    if ($('mapModal').classList.contains('show') || $('endCard').classList.contains('show')) return;
    const map = { '1': 'car', '2': 'door', '3': 'cab', '4': 'gang' };
    if (map[e.key]) setView(map[e.key] === 'door' && S.side === 'R' ? 'doorR' : map[e.key]);
    if (e.key === ' ' && !e.target.matches('#boardBtn:focus-visible')) { e.preventDefault(); togglePause(); }
  });

  // ================= UI =================
  const strip = $('stripInner');
  ST.forEach((st, i) => {
    const el = document.createElement('button');
    el.className = 'st';
    el.innerHTML = `<i></i><b>${st.zh}</b><small>${st.en}</small>${st.x.length ? `<em>${st.x.map((k) => `<u style="background:${T.XFER[k].c}">${T.XFER[k].s}</u>`).join('')}</em>` : ''}`;
    el.title = `传送到 ${st.zh}`;
    el.onclick = () => teleport(i);
    strip.appendChild(el);
  });
  const stEls = [...strip.children];
  function buildMap() {
    const box = $('mapSvg');
    const W = 1200, rows = [[0, 13], [13, 25], [25, 37]], rowY = [110, 300, 490], X0 = 80, X1 = 1120;
    const pts = [];
    rows.forEach(([a, b], r) => {
      const n = b - a;
      for (let i = a; i < b; i++) {
        const k = i - a;
        let x = X0 + (X1 - X0) * k / Math.max(1, 12);
        if (r === 1) x = X1 - (X1 - X0) * k / 11;
        if (r === 2) x = X0 + (X1 - X0) * k / 11;
        pts.push([x, rowY[r]]);
      }
      void n;
    });
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i], [px, py] = pts[i - 1];
      if (y !== py) {
        const right = px > 600;
        const cx = right ? Math.max(px, x) + 70 : Math.min(px, x) - 70;
        d += ` C${cx},${py} ${cx},${y} ${x},${y}`;
      } else d += ` L${x},${y}`;
    }
    let svg = `<svg viewBox="0 0 ${W} 600" xmlns="http://www.w3.org/2000/svg"><path d="${d}" class="m-line-bg"/><path d="${d}" class="m-line" id="mLine"/>`;
    pts.forEach(([x, y], i) => {
      const st = ST[i];
      const up = i % 2 === 0;
      svg += `<g class="m-st" tabindex="0" role="button" aria-label="前往${st.zh}" data-i="${i}" transform="translate(${x},${y})"><rect x="-38" y="-70" width="76" height="140" fill="transparent"/>`;
      svg += `<circle r="11" class="m-dot"/><circle r="20" class="m-ring"/>`;
      svg += `<text class="m-zh" y="${up ? -26 : 38}" text-anchor="middle">${st.zh}</text>`;
      svg += `<text class="m-en" y="${up ? -45 : 56}" text-anchor="middle">${st.en.length > 20 ? st.en.slice(0, 19) + '…' : st.en}</text>`;
      if (st.x.length) {
        let bx = -(st.x.length * 22) / 2 + 11;
        for (const k of st.x) { svg += `<g transform="translate(${bx},${up ? 30 : -34})"><rect x="-10" y="-9" width="20" height="18" rx="4" fill="${T.XFER[k].c}"/><text class="m-x" y="4" text-anchor="middle">${T.XFER[k].s}</text></g>`; bx += 22; }
      }
      svg += `</g>`;
    });
    svg += '</svg>';
    box.innerHTML = svg;
    box.querySelectorAll('.m-st').forEach((g) => g.addEventListener('click', () => { toggleMap(false); teleport(+g.dataset.i); }));
    box.addEventListener('keydown', (e) => {
      if (e.target.matches('.m-st') && ['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        teleport(+e.target.dataset.i);
      }
    });
    const leg = $('mapLegend');
    leg.innerHTML = Object.values(T.XFER).map((x) => `<span><u style="background:${x.c}">${x.s}</u>${x.t}</span>`).join('');
  }
  buildMap();
  function toggleMap(force) {
    const m = $('mapModal');
    const on = force ?? !m.classList.contains('show');
    if (m.classList.contains('show') === on) return;
    m.classList.toggle('show', on);
    $('ui').inert = on;
    if (on) {
      $('mapClose').focus({ preventScroll: true });
      const active = m.querySelector('.cur');
      if (active) active.scrollIntoView({ block: 'nearest', inline: 'center' });
    } else $('btnMap').focus({ preventScroll: true });
  }
  $('btnMap').onclick = () => toggleMap();
  $('mapClose').onclick = () => toggleMap(false);
  $('mapModal').addEventListener('click', (e) => { if (e.target.id === 'mapModal') toggleMap(false); });
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.view;
    setView(v === 'door' && S.side === 'R' ? 'doorR' : v);
  }));
  let vol = 1;
  $('btnSound').onclick = () => {
    vol = vol > 0 ? 0 : 1;
    snd.setVolume(vol * 0.9);
    $('btnSound').classList.toggle('off', vol === 0);
  };
  function syncPause() {
    const paused = snd.ctx.state !== 'running';
    $('btnPause').classList.toggle('off', paused);
    $('btnPause').title = paused ? '继续 (空格)' : '暂停 (空格)';
  }
  snd.ctx.addEventListener('statechange', syncPause);
  function togglePause() {
    if (snd.ctx.state === 'running') { snd.ctx.suspend(); toast('已暂停 · 再次点击继续'); }
    else snd.ctx.resume();
  }
  $('btnPause').onclick = togglePause;
  $('btnFull').onclick = async () => {
    const d = document;
    try {
      if (!d.fullscreenElement && !d.webkitFullscreenElement) {
        await (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen).call(d.documentElement);
      } else await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    } catch { toast('浏览器未允许全屏，可尝试横屏体验'); }
  };
  const QN = ['省电', '标准', '高清'];
  $('btnQuality').textContent = QN[quality];
  $('btnQuality').onclick = () => { manualQuality = true; quality = (quality + 1) % 3; $('btnQuality').textContent = QN[quality]; resize(); toast('画质：' + QN[quality]); };
  const CN_LV = ['关', '适中', '拥挤'];
  const crowdBtn = () => { $('btnCrowd').dataset.level = CN_LV[crowdLevel]; $('btnCrowd').textContent = '人流 · ' + CN_LV[crowdLevel]; $('btnCrowd').classList.toggle('off', !crowdLevel); };
  crowdBtn();
  $('btnCrowd').onclick = () => {
    crowdLevel = (crowdLevel + 1) % 3;
    try { localStorage.setItem('fs3.crowd', crowdLevel); } catch (e) { /* noop */ }
    crowdBtn();
    crowd.setLevel(crowdLevel);
    const run = S.phase === 'run';
    crowd.fillCar(S.mode === 'board' ? 0.25 : 1);
    if (slotCur.idx >= 0) crowd.fillPlatform(slotCur, stKey(ST[slotCur.idx]), S.mode === 'board' ? 'origin' : platMode(slotCur.idx), busyOf(slotCur.idx));
    if (!run) crowd.clearSlot(slotNext);
    if (run && slotNext.idx >= 0) crowd.fillPlatform(slotNext, stKey(ST[slotNext.idx]), platMode(slotNext.idx), busyOf(slotNext.idx));
    // 停站中且门已开：不再安排上下车，避免穿门
    toast('车厢人流：' + CN_LV[crowdLevel]);
  };
  $('btnCap').onclick = () => { $('caption').classList.toggle('hide'); $('btnCap').classList.toggle('off'); };
  $('boardBtn').onclick = board;
  $('endAgain').onclick = () => { $('endCard').classList.remove('show'); teleport(0); };
  $('endMap').onclick = () => { $('endCard').classList.remove('show'); toggleMap(true); };
  let toastT;
  function toast(t) {
    const el = $('toast');
    el.textContent = t;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // HUD
  let hudKey = '';
  function updateHUD() {
    const run = S.phase === 'run';
    const i = run ? S.next : S.cur;
    const st = ST[i];
    let label = run ? '下一站' : (S.phase === 'arrive' ? '列车进站' : '本站');
    let en = run ? 'Next Station' : (S.phase === 'arrive' ? 'Arriving' : 'Current Station');
    if (S.mode === 'board') { label = S.waitBoard ? '请上车' : '候车中'; en = S.waitBoard ? 'Please board' : 'Waiting'; }
    const key = label + i + S.mode + innerWidth + '/' + innerHeight;
    if (key !== hudKey) {
      hudKey = key;
      $('hudLabel').innerHTML = `${label}<small>${en}</small>`;
      $('hudName').textContent = st.zh;
      $('hudEn').textContent = st.en;
      $('hudX').innerHTML = st.x.map((k) => `<span style="background:${T.XFER[k].c}">${T.XFER[k].t}</span>`).join('');
      stEls.forEach((el, k) => {
        el.classList.toggle('passed', k < S.cur || (k === S.cur && run));
        el.classList.toggle('cur', k === i);
      });
      const el = stEls[i];
      const sc = $('strip');
      sc.scrollTo({ left: el.offsetLeft - sc.clientWidth / 2 + el.clientWidth / 2, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      document.querySelectorAll('#mapSvg .m-st').forEach((g) => {
        const k = +g.dataset.i;
        g.classList.toggle('passed', k < S.cur || (k === S.cur && run));
        g.classList.toggle('cur', k === i);
      });
    }
    $('hudSpeed').textContent = Math.round(S.v * 3.6);
  }

  // 车内显示
  let pidsKey = '', blinkT = 0, blink = false, ledKey = '';
  function updateDisplays(dt) {
    blinkT += dt;
    if (blinkT > 0.5) { blinkT = 0; blink = !blink; }
    const phase = S.mode === 'board' ? 'idle' : S.phase === 'run' && S.t > S.prof.T - 12 ? 'arrive' : S.phase;
    const st = { stations: ST, cur: S.cur, next: S.next, phase, blink, doorSide: S.phase === 'run' ? ST[S.next].side : ST[S.cur].side };
    const key = `${phase}|${S.cur}|${S.next}|${blink}|${new Date().getMinutes()}`;
    if (key !== pidsKey) {
      pidsKey = key;
      T.drawPIDS(pids.L, st, 'L'); pidsTex.L.needsUpdate = true;
      T.drawPIDS(pids.R, st, 'R'); pidsTex.R.needsUpdate = true;
    }
    let lt;
    if (S.mode === 'board') lt = '欢迎乘坐3号线 · 本次列车开往佛山大学 · Welcome aboard Line 3';
    else if (S.phase === 'run') {
      const n = ST[S.next];
      const side = n.side === 'B' ? '两侧' : n.side === 'R' ? '右侧' : '左侧';
      lt = `下一站：${n.zh}  Next station: ${n.en}  ·  请从列车前进方向${side}车门下车${n.x.length ? '  ·  可换乘' + n.x.map((k) => T.XFER[k].t).join('、') : ''}`;
    } else {
      const c = ST[S.cur];
      lt = S.cur === N - 1 ? `终点站 ${c.zh} 到了，请全部乘客下车  Terminal: ${c.en}` : `${c.zh} 到了  This is ${c.en}  ·  请注意列车与站台之间的空隙`;
    }
    if (lt !== ledKey) { ledKey = lt; led.set(lt); }
    led.update(dt);
    M.lamp.color.set(S.closing && blink ? '#ff2a2a' : (doorOpen['-1'] > 0.05 || doorOpen['1'] > 0.05 ? '#5a1010' : '#2a0909'));
  }
  let cabTick = 0;
  function updateCab(dt) {
    if (cam.view !== 'cab') return;
    cabTick += dt;
    if (cabTick < 0.15) return;
    cabTick = 0;
    const dist = S.phase === 'run' && S.prof ? S.prof.end - S.s : -1;
    T.drawCabScreen(cabC, S.v * 3.6, ST[S.phase === 'run' ? S.next : S.cur].zh, dist);
    cabTex.needsUpdate = true;
  }

  // 字幕：按字幕文件的时间轴显示；每条内按“普-粤-英”顺序估算正在播报的语种
  const LANG_TAG = { zh: '普', yue: '粤', en: 'EN' };
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function captionAt(i, t) {
    const subs = ST[i] && ST[i].sub;
    if (!subs || t < 0) return null;
    let e = null;
    for (const q of subs) if (t >= q.s - 0.05 && t < q.e + 0.3) { e = q; break; }
    if (!e) return null;
    const miss = e.miss || [];
    const langs = ['zh', 'yue', 'en'].filter((l) => !miss.includes(l));
    const w = { zh: e.zh.length, yue: (e.yue || e.zh).length * 1.08, en: e.en.length * 0.34 };
    const tot = langs.reduce((a2, l) => a2 + w[l], 0) || 1;
    const p = (t - e.s) / Math.max(0.1, e.e - e.s);
    let acc = 0, lang = langs[langs.length - 1] || 'zh';
    for (const l of langs) { acc += w[l] / tot; if (p <= acc) { lang = l; break; } }
    return { e, lang, hasEn: !miss.includes('en') };
  }
  let capKey = '';
  function updateCaption() {
    const t = snd.ctx.currentTime - S.annAt;
    const c = S.annIdx != null ? captionAt(S.annIdx, t) : null;
    const key = c ? S.annIdx + '/' + c.e.s + c.lang : '';
    if (key === capKey) return;
    capKey = key;
    const el = $('caption');
    el.classList.toggle('empty', !c);
    if (!c) return;
    const top = c.lang === 'yue' && c.e.yue ? c.e.yue : c.e.zh;
    $('capZh').innerHTML = `<i class="lg">${LANG_TAG[c.lang]}</i>${esc(top)}`;
    $('capEn').textContent = c.hasEn ? c.e.en : '';
    el.classList.toggle('en', c.lang === 'en');
  }

  // ================= 流程 =================
  function startBoarding() {
    S.mode = 'board'; S.phase = 'arrive'; S.cur = 0; S.next = 1; S.t = 0; S.ended = false;
    S.waitBoard = false; S.closeAt = Infinity; S.closing = false; S.side = 'L'; S.ppArr = false;
    S.prof = profile(-(16 * 6 + 16 * 16 / (2 * 0.9)), 16, [{ d: 6, a: 0 }, { d: 16 / 0.9, a: -0.9 }]);
    const k = S.prof.at(0);
    S.s = k.s; S.v = k.v; S.a = 0; S.aS = 0;
    slotCur.assign(0); slotNext.hide();
    slotCur.group.add(monitor); monitor.visible = true;
    crowd.fillCar(0.25);
    crowd.clearSlot(slotNext);
    crowd.fillPlatform(slotCur, stKey(ST[0]), 'origin', busyOf(0));
    doorOpen['-1'] = doorOpen['1'] = 0; setDoors(); slotCur.setPSD(0);
    T.drawPlatformPIDS(ppC, 1, false); ppT.needsUpdate = true;
    snd.setSpace('platform');
    setView('board', true);
    $('boardBtn').classList.remove('show');
    $('hint').classList.add('show');
    announce(0, 0.8);
    getBuf(2);
  }
  function board() {
    if (!S.waitBoard || S.teleporting) return;
    if (snd.ctx.state !== 'running') snd.ctx.resume();
    S.waitBoard = false;
    $('boardBtn').classList.remove('show');
    $('hint').classList.remove('show');
    const x = CAR2 + B.DOORS[2] + 0.3;
    camAnimPath([
      { p: new THREE.Vector3(x, 2.66, -2.3), yaw: Math.PI, pitch: 0 },
      { p: new THREE.Vector3(x, 2.62, -1.2), yaw: Math.PI, pitch: 0.02 },
      { p: new THREE.Vector3(x, 2.6, -0.32), yaw: Math.PI * 0.75, pitch: 0 },
      { p: new THREE.Vector3(...VIEWS.car.p), yaw: VIEWS.car.yaw, pitch: VIEWS.car.pitch },
    ], reducedMotion.matches ? 0.01 : 4.2, () => {
      S.mode = 'ride';
      monitor.visible = false;
      snd.setSpace('car');
      cam.view = 'car';
      setView('car', true);
      S.closeAt = S.t + 1.2;
      hudKey = '';
      toast('列车即将关门 · 拖动画面可环顾四周');
    });
  }
  function startLeg() {
    const i = S.cur, j = i + 1;
    S.next = j; S.phase = 'run'; S.t = 0; S.annStarted = false; S.closing = false;
    const dur = ST[j].dur;
    S.prof = legProfile(ANN_DELAY + dur + AFTER_ANN);
    // 槽位：当前站在0，下一站在终点距离
    slotNext.assign(j);
    slotNext.place(S.prof.end);
    crowd.fillPlatform(slotNext, stKey(ST[j]), platMode(j), busyOf(j));
    hudKey = '';
    snd.hiss(0.06, 0.6);
  }
  function arrive() {
    S.s = 0;
    S.annIdx = null;
    snd.stopAnn();
    const tmp = slotCur; slotCur = slotNext; slotNext = tmp;
    slotNext.hide();
    crowd.clearSlot(slotNext);
    S.cur = S.next; S.phase = 'dwell'; S.t = 0; S.closeAt = S.cur === N - 1 ? Infinity : 11.5; S.opened = false;
    S.side = ST[S.cur].side;
    if (cam.view === 'door' && S.side === 'R') setView('doorR');
    if (cam.view === 'doorR' && S.side === 'L') setView('door');
    hudKey = '';
    snd.hiss(0.2, 1.4);
    if (S.cur < N - 1) { getBuf(S.cur + 2); dropBufs([S.cur + 2, S.cur + 3]); }
  }
  function teleport(i) {
    if (S.teleporting) return;
    S.teleporting = true;
    journey++;
    cam.anim = null;
    dropBufs(i === 0 ? [1, 2] : [i + 2]);
    toggleMap(false);
    $('endCard').classList.remove('show');
    $('fade').classList.add('show');
    $('fadeText').textContent = `正在前往 ${ST[i].zh}`;
    snd.stopAnn();
    S.annIdx = null;
    setTimeout(() => {
      S.teleporting = false;
      if (i === 0) {
        startBoarding();
      } else {
        S.mode = 'ride'; S.cur = i; S.next = Math.min(N - 1, i + 1); S.phase = 'dwell'; S.t = 0.4; S.opened = false; S.closing = false;
        S.closeAt = i === N - 1 ? Infinity : 11.5; S.s = 0; S.v = 0; S.a = 0; S.aS = 0; S.waitBoard = false; S.ended = false;
        S.side = ST[i].side;
        slotCur.assign(i); slotCur.place(0); slotNext.hide();
        crowd.fillCar(1);
        crowd.clearSlot(slotNext);
        crowd.fillPlatform(slotCur, stKey(ST[i]), platMode(i), busyOf(i));
        monitor.visible = false;
        doorOpen['-1'] = doorOpen['1'] = 0; setDoors();
        snd.setSpace('car');
        $('boardBtn').classList.remove('show');
        setView(cam.view === 'board' || !VIEWS[cam.view] ? 'car' : cam.view, true);
        if (cam.view === 'door' && S.side === 'R') setView('doorR', true);
        if (cam.view === 'doorR' && S.side !== 'R') setView('door', true);
        if (i < N - 1) getBuf(i + 2);
        hudKey = '';
      }
      $('fade').classList.remove('show');
    }, 650);
  }

  const cross = (t0, t1, at) => t0 < at && t1 >= at;
  function sideOpen(side, o) {
    if (side === 'L' || side === 'B') doorOpen['-1'] = o;
    if (side === 'R' || side === 'B') doorOpen['1'] = o;
  }
  function step(dt) {
    const t0 = S.t, t1 = S.t + dt;
    S.t = t1;
    if (S.phase === 'arrive') {
      const k = S.prof.at(t1);
      S.s = k.s; S.v = k.v; S.a = k.a;
      if (!S.ppArr && S.prof.T - t1 < 14) { S.ppArr = true; T.drawPlatformPIDS(ppC, 0, true); ppT.needsUpdate = true; }
      if (t1 >= S.prof.T) { S.phase = 'dwell'; S.t = 0; S.s = 0; S.v = 0; S.a = 0; S.opened = false; S.closeAt = Infinity; snd.hiss(0.16, 1.3); }
      return;
    }
    if (S.phase === 'dwell') {
      S.v = 0; S.a = 0;
      const side = ST[S.cur].side;
      if (cross(t0, t1, 1.0)) { snd.chimeOpen(); snd.doorMotor(2.2); }
      if (t1 > 1.0 && t1 < 3.4) { const o = (t1 - 1.0) / 2.2; sideOpen(side, Math.min(1, o)); slotCur.setPSD(Math.min(1, o)); }
      if (t1 >= 3.4 && !S.opened) {
        S.opened = true; sideOpen(side, 1); slotCur.setPSD(1);
        crowd.exchange(slotCur, side === 'R' ? 1 : -1, S.mode === 'board' ? 'origin' : platMode(S.cur));
        if (S.mode === 'board') { S.waitBoard = true; $('boardBtn').classList.add('show'); $('hint').classList.remove('show'); hudKey = ''; }
      }
      if (S.cur === N - 1 && !S.ended && t1 >= 6.9) {
        S.ended = true;
        if (!$('mapModal').classList.contains('show')) $('endCard').classList.add('show');
      }
      if (cross(t0, t1, S.closeAt)) { snd.beepClose(7); S.closing = true; crowd.hurry(); }
      const c0 = S.closeAt + 1.2;
      if (t1 > c0 && t1 < c0 + 2.4) { const o = 1 - (t1 - c0) / 2.4; sideOpen(side, Math.max(0, o)); slotCur.setPSD(Math.max(0, o)); }
      if (cross(t0, t1, c0)) { snd.doorMotor(2.4); crowd.finalize(); }
      if (t1 >= c0 + 2.4 && S.closing) { S.closing = false; sideOpen(side, 0); slotCur.setPSD(0); }
      if (t1 >= c0 + 3.6 && S.cur < N - 1) {
        startLeg();
      }
      return;
    }
    if (S.phase === 'run') {
      const k = S.prof.at(t1);
      S.s = k.s; S.v = k.v; S.a = k.a;
      if (!S.annStarted && t1 >= ANN_DELAY) {
        S.annStarted = true;
        announce(S.next, ANN_DELAY - t1);
      }
      if (t1 >= S.prof.T) arrive();
    }
  }

  // ================= 主循环 =================
  let last = snd.ctx.currentTime, wall = performance.now(), fpsAcc = 0, fpsN = 0, fpsDown = 0, fpsWin = 0;
  let prevS = S.s, pausedDraw = 0;
  const shake = { t: 0 };
  const doorDrawn = [0, 0];
  const FOG_DARK = new THREE.Color('#030405');
  let outdoorK = 0, envT = 0;
  function updateOutdoor(G, camX, t) {
    let R = null;
    for (const r of RUNS) if (G > r.x0 - 200 && G < r.x1 + 200) R = r;
    outdoor.visible = !!R;
    let o = 0;
    if (R) {
      outR.value.set(R.P0 - G, R.P1 - G);
      U.uKx.value.set(R.kx[0] - G, R.kx[1] - G, R.kx[2] - G, R.kx[3] - G);
      U.uKe.value.set(...R.ke);
      const gc = G + camX;
      o = THREE.MathUtils.clamp((gc - R.P0 + 20) / 50, 0, 1) * THREE.MathUtils.clamp((R.P1 - gc + 20) / 50, 0, 1);
      const eHere = profAt(R, G);
      viaG.position.x = -(((G % 30) + 30) % 30);
      sky.position.copy(camera.position);
      skyline.position.set(camera.position.x, -eHere + 140, camera.position.z);
      skyU.uTime.value = t;
      R.group.position.x = R.x0 - G;
      for (const ch of R.chunks) { const vis = Math.abs(ch.cx - G) < 2400; for (const m of ch.meshes) m.visible = vis; }
      for (const r of RUNS) r.group.visible = r === R;
      updateCars(t, G, R);
    } else {
      outR.value.set(1e9, 1e9);
      for (const r of RUNS) r.group.visible = false;
    }
    outdoorK = o;
    scene.fog.color.lerpColors(FOG_DARK, U.uHazeC.value, o);
    scene.fog.near = 40 + 120 * o;
    scene.fog.far = 420 + 1480 * o;
    renderer.toneMappingExposure = 1.0 - 0.06 * o;
  }
  function frame() {
    const now = snd.ctx.currentTime;
    let dt = now - last;
    last = now;
    const wnow = performance.now();
    const wdt = Math.min(0.25, (wnow - wall) / 1000);
    wall = wnow;
    if (snd.ctx.state !== 'running' || S.teleporting) dt = 0;
    // 暂停时降低重绘频率，仍允许切换视角、查看地图和调整画质。
    if (!dt && !S.teleporting && wnow - pausedDraw < 100) return;
    pausedDraw = wnow;
    dt = Math.min(dt, 120);
    let rem = dt;
    while (rem > 1e-6) { const h = Math.min(rem, 0.05); step(h); rem -= h; }
    const fdt = Math.min(dt, 0.1);
    S.aS += (S.a - S.aS) * Math.min(1, fdt * 2.5);
    // 车门动画（doorOpen 变化时重新摆放门扇）
    if (doorOpen['-1'] !== doorDrawn[0] || doorOpen['1'] !== doorDrawn[1]) { doorDrawn[0] = doorOpen['-1']; doorDrawn[1] = doorOpen['1']; setDoors(); }

    // 世界随列车移动
    let ds = S.s - prevS;
    if (Math.abs(ds) > 50) ds = 0;
    prevS = S.s;
    S.tunPhase = ((S.tunPhase + ds) % B.TUN_MOD + B.TUN_MOD) % B.TUN_MOD;
    tunnel.position.x = -S.tunPhase;
    if (S.phase === 'run') { slotCur.place(0 - S.s); slotNext.place(S.prof.end - S.s); }
    else if (S.phase === 'arrive') { slotCur.place(0 - S.s); }
    else { slotCur.place(0); if (slotNext.idx >= 0) slotNext.place(slotNext.x); }
    const c = [1e9, 1e9, 1e9, 1e9];
    let ci = 0;
    for (const sl of slots) if (sl.group.visible && sl.cur) { c[ci++] = sl.x - B.ST_HALF + 0.02; c[ci++] = sl.x + B.ST_HALF - 0.02; }
    cut.value.set(...c);
    const G = GX[S.cur] + S.s;
    updateOutdoor(G, camera.position.x, now);
    glowU.uStretch.value = S.v * 0.07;
    // 在站内比例（声音）
    let inSt = 0;
    for (const sl of slots) if (sl.group.visible && Math.abs(sl.x) < 75) inSt = 1;

    // 相机
    shake.t += fdt;
    let px, py, pz, yaw, pitch;
    if (cam.anim) {
      const A = cam.anim;
      A.t += dt / A.d;
      const u = Math.min(1, A.t);
      const n = A.keys.length;
      const seg = Math.min(n - 1, Math.floor(u * n));
      const lu = THREE.MathUtils.smootherstep(u * n - seg, 0, 1);
      const from = seg === 0 ? A.from : A.keys[seg - 1];
      const to = A.keys[seg];
      cam.p.lerpVectors(from.p, to.p, lu);
      let dy = to.yaw - from.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      cam.yaw = from.yaw + dy * lu;
      cam.pitch = from.pitch + (to.pitch - from.pitch) * lu;
      if (u >= 1) { const done = A.done; cam.anim = null; done && done(); }
    }
    cam.look.yaw += (cam.look.ty - cam.look.yaw) * Math.min(1, fdt * 10);
    cam.look.pitch += (cam.look.tp - cam.look.pitch) * Math.min(1, fdt * 10);
    px = cam.p.x; py = cam.p.y; pz = cam.p.z;
    yaw = cam.yaw + cam.look.yaw;
    pitch = cam.pitch + cam.look.pitch;
    let roll = 0;
    if (cam.view === 'board' && !cam.anim && S.mode === 'board') {
      px += slotCur.x; // 跟随站台
    } else if (S.mode === 'board' && cam.anim) {
      px += slotCur.x;
    } else {
      const sp = Math.min(1, S.v / 22);
      const tt = shake.t;
      py += (Math.sin(tt * 11.3) * 0.0016 + Math.sin(tt * 7.1) * 0.0012) * sp + Math.sin(tt * 1.7) * 0.003 * sp;
      pz += Math.sin(tt * 0.9 + 1) * 0.012 * sp;
      roll = Math.sin(tt * 1.3) * 0.004 * sp + Math.sin(tt * 3.7) * 0.0015 * sp;
      pitch += -S.aS * 0.006;
      px += -S.aS * 0.025;
    }
    camera.position.set(px, py, pz);
    camera.rotation.set(pitch, yaw, roll);
    // 吊环摆动
    setHandles(shake.t, -S.aS * 0.11, 0.02 * Math.min(1, S.v / 22) + 0.004);
    camera.updateMatrixWorld();
    crowd.update(fdt, { aS: S.aS, v: S.v, camera });

    // 声音
    let near = 1;
    if (S.mode === 'board') near = Math.max(0, 1 - Math.abs(S.s) / 240) * 0.9;
    if (dt > 0) snd.update(fdt, S.v, S.aS, (1 - inSt * 0.6) * (1 - outdoorK * 0.75), near);
    // 钟楼站壁画显示实时时间
    envT += fdt;
    if (envT > 5) { envT = 0; const mn = new Date().getMinutes(); for (const sl of slots) if (sl.idx >= 0 && sl.group.visible && sl.muralMin !== mn && (T.THEMES[ST[sl.idx].n] || [])[0] === 'clock') sl.drawMural(); }

    updateDisplays(fdt);
    updateCab(fdt);
    updateHUD();
    updateCaption();

    renderer.render(scene, camera);

    // 自适应画质
    if (!dt || document.hidden) return;
    fpsAcc += wdt; fpsN++;
    if (fpsAcc > 2.5) {
      const fps = fpsN / fpsAcc;
      if (++fpsWin > 2 && !document.hidden && !manualQuality && fps < 30 && quality > 0 && fpsDown < 2) { quality--; fpsDown++; $('btnQuality').textContent = QN[quality]; resize(); toast('已自动降低画质以保持流畅'); }
      fpsAcc = 0; fpsN = 0;
    }
  }
  renderer.setAnimationLoop(frame);

  // 开始
  startBoarding();
  return {
    resume: () => snd.ctx.resume(),
    debug: { S, cam, setView, teleport, scene, renderer, camera, GX, RUNS, doorOpen, crowd },
  };
}
