// 乘客人流：程序化低模人物（实例化部件）+ 简单行为（坐、站、扶吊环、看手机、走动、上下车）
import * as THREE from 'three';
import { Geo, carCenter, DOORS, NCARS } from './build.js';

const C = (h) => new THREE.Color(h);
const WHITE = C('#ffffff');
const FLOOR = 1.1, SEAT = 1.56;
const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);

// ---------------- 部件几何 ----------------
function partGeos() {
  const G = {};
  const mk = (f) => { const g = new Geo(); f(g); return g.build(); };
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const capG = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const cap = (g, extra = {}) => g.add(capG, Object.assign({ y: 0.158, z: -0.006, rx: -0.38, sx: 0.114, sy: 0.13, sz: 0.121 }, extra), WHITE);
  G.pelvis = mk((g) => g.box(-0.165, 0.165, -0.08, 0.08, -0.1, 0.1, WHITE));
  G.thigh = mk((g) => g.box(-0.074, 0.074, -0.46, 0.03, -0.08, 0.08, WHITE));
  G.shin = mk((g) => { g.box(-0.062, 0.062, -0.41, 0.0, -0.065, 0.065, WHITE); g.box(-0.058, 0.058, -0.47, -0.4, -0.08, 0.17, C('#262626')); });
  G.torso = mk((g) => {
    g.box(-0.155, 0.155, 0, 0.26, -0.105, 0.105, WHITE);
    g.box(-0.19, 0.19, 0.24, 0.45, -0.115, 0.115, WHITE);
    g.box(-0.17, 0.17, 0.45, 0.48, -0.1, 0.1, WHITE);
  });
  G.uarm = mk((g) => g.box(-0.052, 0.052, -0.3, 0.03, -0.054, 0.054, WHITE));
  G.farm = mk((g) => { g.box(-0.04, 0.04, -0.26, 0.0, -0.042, 0.042, WHITE); g.box(-0.034, 0.034, -0.35, -0.26, -0.03, 0.05, WHITE); });
  G.head = mk((g) => {
    g.add(new THREE.CylinderGeometry(0.045, 0.052, 0.08, 7), { y: 0.03 }, WHITE);
    g.add(ico, { y: 0.15, sx: 0.1, sy: 0.122, sz: 0.108 }, WHITE);
    for (const x of [-0.038, 0.038]) g.box(x - 0.013, x + 0.013, 0.148, 0.166, 0.094, 0.107, C('#161616'));
    g.box(-0.02, 0.02, 0.091, 0.097, 0.094, 0.103, C('#a85a55'));
    for (const x of [-0.1, 0.1]) g.box(x - 0.012, x + 0.012, 0.12, 0.165, -0.02, 0.02, WHITE);
  });
  G.h_short = mk((g) => { cap(g); g.box(-0.095, 0.095, 0.07, 0.17, -0.12, -0.06, WHITE); });
  G.h_long = mk((g) => {
    cap(g);
    g.box(-0.112, 0.112, -0.2, 0.18, -0.125, -0.05, WHITE);
    for (const x of [-1, 1]) g.box(x * 0.098, x * 0.122, -0.06, 0.17, -0.07, 0.045, WHITE);
  });
  G.h_bob = mk((g) => {
    cap(g);
    g.box(-0.115, 0.115, 0.02, 0.18, -0.125, -0.05, WHITE);
    for (const x of [-1, 1]) g.box(x * 0.098, x * 0.124, 0.02, 0.17, -0.07, 0.06, WHITE);
  });
  G.h_pony = mk((g) => {
    cap(g);
    g.box(-0.09, 0.09, 0.08, 0.17, -0.12, -0.06, WHITE);
    g.add(ico, { y: 0.18, z: -0.13, sx: 0.035, sy: 0.035, sz: 0.035 }, WHITE);
    g.add(new THREE.CylinderGeometry(0.04, 0.015, 0.3, 6), { y: 0.03, z: -0.16, rx: 0.25 }, WHITE);
  });
  G.h_bun = mk((g) => { cap(g); g.box(-0.09, 0.09, 0.07, 0.17, -0.12, -0.06, WHITE); g.add(ico, { y: 0.26, z: -0.08, sx: 0.06, sy: 0.055, sz: 0.06 }, WHITE); });
  G.h_twin = mk((g) => {
    cap(g);
    g.box(-0.1, 0.1, 0.06, 0.17, -0.12, -0.06, WHITE);
    for (const x of [-1, 1]) {
      g.add(ico, { x: x * 0.12, y: 0.2, z: -0.03, sx: 0.035, sy: 0.035, sz: 0.035 }, WHITE);
      g.add(new THREE.CylinderGeometry(0.045, 0.02, 0.46, 6), { x: x * 0.15, y: -0.02, z: -0.04, rz: x * 0.12 }, WHITE);
    }
  });
  G.skirt = mk((g) => g.add(new THREE.CylinderGeometry(0.17, 0.27, 0.44, 12), { y: -0.13 }, WHITE));
  G.dress = mk((g) => g.add(new THREE.CylinderGeometry(0.17, 0.3, 0.7, 12), { y: -0.27 }, WHITE));
  G.lap = mk((g) => {
    g.box(-0.188, 0.188, -0.09, 0.1, -0.1, 0.45, WHITE);
    g.box(-0.19, 0.19, -0.17, 0.09, 0.4, 0.53, WHITE);
  });
  G.belly = mk((g) => g.add(ico, { y: 0.13, z: 0.09, sx: 0.15, sy: 0.16, sz: 0.14 }, WHITE));
  G.backpack = mk((g) => { g.box(-0.14, 0.14, 0.1, 0.42, -0.27, -0.11, WHITE); g.box(-0.12, 0.12, 0.12, 0.24, -0.3, -0.27, WHITE); });
  G.sbag = mk((g) => { g.box(0.17, 0.24, -0.06, 0.16, -0.12, 0.12, WHITE); g.box(0.12, 0.2, 0.16, 0.56, 0.03, 0.05, C('#444444')); });
  G.phone = mk((g) => { g.box(-0.036, 0.036, -0.38, -0.24, 0.045, 0.058, C('#1a1c20')); g.box(-0.031, 0.031, -0.375, -0.245, 0.058, 0.06, C('#9fd3ff')); });
  G.cane = mk((g) => { g.add(new THREE.CylinderGeometry(0.012, 0.012, 0.82, 5), { y: -0.71 }, C('#5a3e2b')); g.box(-0.012, 0.012, -0.33, -0.29, -0.01, 0.09, C('#5a3e2b')); });
  G.ears = mk((g) => { for (const x of [-1, 1]) g.add(new THREE.ConeGeometry(0.045, 0.09, 4), { x: x * 0.065, y: 0.29, z: -0.01, rz: -x * 0.3 }, WHITE); });
  G.cape = mk((g) => g.box(-0.22, 0.22, -0.55, 0.46, -0.16, -0.125, WHITE));
  G.sailor = mk((g) => {
    g.box(-0.18, 0.18, 0.3, 0.47, -0.122, -0.116, C('#1e2b4f'));
    g.box(-0.13, 0.13, 0.43, 0.47, -0.116, 0.118, C('#1e2b4f'));
    g.box(-0.035, 0.035, 0.3, 0.42, 0.116, 0.124, C('#d23a3a'));
  });
  return G;
}

const TWO = { thigh: 1, shin: 1, uarm: 1, farm: 1 };

// ---------------- 人物生成 ----------------
const SKIN = ['#f3d2b5', '#ecc6a6', '#e2b897', '#d6a57f', '#f6dcc6', '#c99572'];
const HAIR = ['#17130f', '#221a14', '#2e231b', '#3d2c20', '#4e3726', '#1b1b1d'];
const GREY = ['#d9d9d6', '#bdbdb8', '#a3a29d', '#e8e6e0'];
const COS_HAIR = ['#ff7eb6', '#7ee0ff', '#ecebf6', '#b48cff', '#ffd34d', '#ff5a5a', '#78f0b4'];
const TOP_M = ['#ffffff', '#1f2a3a', '#3a5f8f', '#7a8b99', '#2f6b4f', '#c8a27a', '#8a2f3a', '#e6e1d5', '#151515', '#f2c94c', '#9bb7d4'];
const TOP_W = ['#ffffff', '#f4c6d2', '#b8d4f0', '#f2e1b8', '#c94f6d', '#6c8ebf', '#e8e0f2', '#2e2e2e', '#9cc9a6', '#f08a5d', '#fdf3e3'];
const PANTS = ['#2a3a5a', '#1d2735', '#3a3a3a', '#c9b48a', '#5b6b7b', '#101010', '#4a5a74', '#e9e4da'];
const SKIRT = ['#2b3a67', '#c94f6d', '#1d1d1d', '#e8dcc4', '#7a5c8f', '#9cc9a6', '#f4c6d2', '#b8d4f0'];
const KID = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#da77f2', '#ff922b', '#ffffff'];
const OLD = ['#8a8f7a', '#6b5d4f', '#4d5a66', '#b7a58c', '#7c6a5a', '#9aa5ad', '#c9c3b5'];
const COS_TOP = ['#151515', '#f5f5f5', '#c0203a', '#2846a8', '#ffffff', '#ff9ec4', '#3b2a60'];
const COS_CAPE = ['#7a1020', '#1a1a40', '#ffffff', '#101010', '#2a7a6a'];
const BAG = ['#1d1d1d', '#3a4a6a', '#7a5a3a', '#c94f6d', '#2f6b4f', '#e6e1d5', '#5b5b5b'];
const TYPES = [['man', 27], ['woman', 26], ['girl', 13], ['child', 8], ['elder', 12], ['pregnant', 4], ['cosplay', 6]];
const TW = TYPES.reduce((a, t) => a + t[1], 0);
const H = 1.72;

export function makePerson(type) {
  if (!type) { let r = rnd() * TW; for (const [t, w] of TYPES) { r -= w; if (r <= 0) { type = t; break; } } type = type || 'man'; }
  const p = { type, skin: pick(SKIN), headS: 1, ph: rnd() * 6.28, sit: 0, act: 'idle', extras: {} };
  const ex = p.extras;
  const pw = (a) => rnd() < a;
  switch (type) {
    case 'man':
      p.s = (1.66 + rnd() * 0.16) / H; p.hair = pick(HAIR); p.style = 'h_short'; p.top = pick(TOP_M); p.bottom = pick(PANTS);
      if (pw(0.35)) ex.backpack = pick(BAG);
      break;
    case 'woman':
      p.s = (1.56 + rnd() * 0.13) / H; p.hair = pw(0.15) ? '#6b4a32' : pick(HAIR); p.style = pick(['h_long', 'h_long', 'h_bob', 'h_bun', 'h_pony']); p.top = pick(TOP_W);
      if (pw(0.22)) { p.dress = p.top; } else if (pw(0.45)) p.skirt = pick(SKIRT); else p.bottom = pick(PANTS);
      if (pw(0.45)) ex.sbag = pick(BAG);
      break;
    case 'girl':
      p.s = (1.52 + rnd() * 0.12) / H; p.hair = pick(HAIR); p.style = pick(['h_pony', 'h_pony', 'h_long', 'h_twin', 'h_bob']);
      if (pw(0.55)) { p.top = '#ffffff'; p.skirt = '#1e2b4f'; ex.sailor = true; } else { p.top = pick(TOP_W); if (pw(0.6)) p.skirt = pick(SKIRT); else p.bottom = pick(PANTS); }
      if (pw(0.5)) ex.backpack = pick(BAG);
      break;
    case 'child':
      p.s = (1.0 + rnd() * 0.32) / H; p.headS = 1.32; p.hair = pick(HAIR); p.top = pick(KID);
      if (pw(0.5)) { p.style = pick(['h_pony', 'h_twin', 'h_bob']); if (pw(0.6)) p.skirt = pick(KID); else p.bottom = pick(PANTS); } else { p.style = 'h_short'; p.bottom = pick(PANTS); }
      if (pw(0.4)) ex.backpack = pick(KID);
      break;
    case 'elder':
      p.s = (1.52 + rnd() * 0.16) / H; p.hair = pick(GREY); p.style = pw(0.5) ? 'h_short' : 'h_bun'; p.top = pick(OLD); p.bottom = pick(PANTS.slice(0, 6));
      p.lean = 0.16 + rnd() * 0.12;
      if (pw(0.4)) ex.cane = true;
      break;
    case 'pregnant':
      p.s = (1.56 + rnd() * 0.12) / H; p.hair = pick(HAIR); p.style = pick(['h_long', 'h_bun', 'h_bob']); p.top = pick(TOP_W); p.dress = p.top; ex.belly = true;
      if (pw(0.5)) ex.sbag = pick(BAG);
      break;
    case 'cosplay':
      p.s = (1.55 + rnd() * 0.2) / H; p.hair = pick(COS_HAIR); p.style = pick(['h_twin', 'h_twin', 'h_long', 'h_pony']);
      p.top = pick(COS_TOP); p.skirt = pick(COS_TOP); if (p.skirt === p.top) p.skirt = '#151515';
      if (pw(0.5)) ex.ears = true;
      if (pw(0.45)) ex.cape = pick(COS_CAPE);
      break;
  }
  p.bottom = p.bottom || p.top;
  if (!ex.cane && !ex.sailor && type !== 'child' && pw(0.4)) ex.phone = true;
  p.cTop = C(p.top); p.cBot = C(p.bottom); p.cSkin = C(p.skin); p.cHair = C(p.hair);
  p.cSkirt = p.skirt ? C(p.skirt) : null; p.cDress = p.dress ? C(p.dress) : null;
  for (const k of ['backpack', 'sbag', 'cape']) if (ex[k]) ex[k] = C(ex[k]);
  p.prefersSeat = type === 'elder' || type === 'pregnant' || type === 'child' || rnd() < 0.7;
  return p;
}

// ---------------- 姿态 ----------------
const POSE = { hipL: 0, hipR: 0, knL: 0, knR: 0, shL: 0, shR: 0, abL: 0, abR: 0, elL: 0, elR: 0, lean: 0, hy: 0, hp: 0, hipH: 0 };
function poseOf(p, t) {
  const o = POSE;
  const s = p.s;
  const br = Math.sin(t * 1.3 + p.ph);
  o.hipL = o.hipR = 0; o.knL = o.knR = 0.03;
  o.shL = o.shR = 0.06; o.abL = o.abR = 0.1; o.elL = o.elR = 0.18;
  o.lean = p.lean || 0; o.hp = p.lean ? -p.lean * 0.8 : 0; o.hy = Math.sin(t * 0.23 + p.ph * 3) * 0.25;
  o.hipH = 0.92 * s;
  if (p.walk) {
    const w = p.wph;
    const sw = Math.sin(w);
    o.hipL = 0.42 * sw; o.hipR = -0.42 * sw;
    o.knL = 0.08 + Math.max(0, -Math.cos(w)) * 0.65 * (sw < 0 ? 1 : 0.3);
    o.knR = 0.08 + Math.max(0, Math.cos(w)) * 0.65 * (sw > 0 ? 1 : 0.3);
    o.shL = -0.34 * sw; o.shR = 0.34 * sw; o.elL = o.elR = 0.3;
    o.hipH = 0.92 * s - 0.012 + Math.abs(Math.cos(w)) * 0.018 * s;
    o.hy = 0;
  }
  const act = p.walk ? (p.act === 'phone' ? 'phone' : 'walk') : p.act;
  if (act === 'phone') { o.shR = 0.42; o.elR = 1.5; o.abR = 0.18; o.hp = 0.42; o.hy = 0; }
  else if (act === 'handle') { o.shR = 2.55; o.elR = 0.25; o.abR = 0.06; }
  else if (act === 'pole') { o.shR = 0.8; o.elR = 0.6; o.abR = 0.25; }
  else if (act === 'hip') { o.abL = 0.55; o.elL = 1.9; o.shL = -0.25; }
  if (p.extras.cane) { o.shL = Math.max(0.12, o.shL); o.elL = 0.08; }
  if (p.sit > 0) {
    const k = smooth(p.sit);
    o.hipL = lerp(o.hipL, 1.48, k); o.hipR = lerp(o.hipR, 1.48, k);
    o.knL = lerp(o.knL, 1.42, k); o.knR = lerp(o.knR, 1.42, k);
    o.hipH = lerp(o.hipH, SEAT - FLOOR + 0.07, k);
    if (act !== 'phone') { o.shL = lerp(o.shL, 0.5, k); o.shR = lerp(o.shR, 0.5, k); o.elL = lerp(o.elL, 0.95, k); o.elR = lerp(o.elR, 0.95, k); }
    o.lean = lerp(o.lean, act === 'phone' ? 0.12 : -0.04, k);
  }
  o.lean += br * 0.006;
  return o;
}

// ---------------- 人流管理 ----------------
const SEGS = [[-6.14, -3.19], [-1.5, 1.5], [3.19, 6.14], [-9.3, -7.88], [7.88, 9.3]];
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _pv = new THREE.Matrix4(), _to = new THREE.Matrix4(), _tmp = new THREE.Matrix4();
const _j = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const _e = new THREE.Euler(), _v = new THREE.Vector3(), _vCane = new THREE.Vector3();
function joint(parent, x, y, z, rx, ry, rz, out) {
  _e.set(rx, ry, rz, 'XYZ');
  out.makeRotationFromEuler(_e);
  out.setPosition(x, y, z);
  return out.premultiply(parent);
}

export class Crowd {
  constructor(scene, opts) {
    this.frustum = new THREE.Frustum();
    this.bounds = new THREE.Sphere(new THREE.Vector3(), 1.35);
    this.opts = opts; // { exclude(x,z,frame) }
    this.G = partGeos();
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.MAXP = 440;
    this.meshes = {};
    this.n = {};
    for (const k in this.G) {
      const cap = this.MAXP * (TWO[k] ? 2 : 1);
      const m = new THREE.InstancedMesh(this.G[k], this.mat, cap);
      m.setColorAt(0, WHITE);
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      this.meshes[k] = m;
    }
    // 接地阴影
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const st = new THREE.CanvasTexture(c);
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, color: '#000' }), this.MAXP);
    this.blob.count = 0; this.blob.frustumCulled = false; this.blob.renderOrder = 1;
    scene.add(this.blob);
    this.people = [];
    this.t = 0;
    this.level = 0;
    this.seats = [];
    for (let i = 0; i < NCARS; i++) for (const s of [-1, 1]) for (const [a, b] of SEGS) {
      const n = Math.max(1, Math.round((b - a) / 0.5));
      for (let k = 0; k < n; k++) this.seats.push({ car: i, x: carCenter(i) + a + (k + 0.5) * (b - a) / n, z: s * 1.12, s, occ: null });
    }
  }
  // ---- 基础 ----
  setLevel(l) { this.level = l; if (!l) this.people.length = 0; }
  carOf(x) { return Math.max(0, Math.min(NCARS - 1, Math.round(2.5 - x / 19.6))); }
  nearestDoor(x) {
    const cc = carCenter(this.carOf(x));
    let best = cc + DOORS[0];
    for (const d of DOORS) if (Math.abs(cc + d - x) < Math.abs(best - x)) best = cc + d;
    return best;
  }
  clearCar() {
    this.people = this.people.filter((p) => p.frame !== 'car');
    for (const s of this.seats) s.occ = null;
  }
  clearSlot(slot) { this.people = this.people.filter((p) => p.slot !== slot); }
  carPeople(i) { return this.people.filter((p) => !p.dead && ((p.frame === 'car' && p.onDone !== 'vanish') || p.dest) && this.carOf(p.dx ?? p.x) === i); }
  freeStand(car, nearX) {
    const cc = carCenter(car);
    for (let tries = 0; tries < 40; tries++) {
      let x = nearX != null ? nearX + (rnd() - 0.5) * 5 : cc + (rnd() - 0.5) * 17.4;
      x = Math.max(cc - 8.8, Math.min(cc + 8.8, x));
      const door = this.nearestDoor(x);
      let z, act, yaw;
      if (Math.abs(x - door) < 0.75) {
        const side = rnd() < 0.5 ? -1 : 1;
        x = door + side * (0.28 + rnd() * 0.08); z = (rnd() - 0.5) * 0.5; act = rnd() < 0.7 ? 'pole' : 'phone';
        yaw = Math.atan2(door - x, -z);
      } else {
        const zs = rnd() < 0.5 ? -1 : 1;
        z = zs * (0.3 + rnd() * 0.25);
        act = rnd() < 0.5 ? 'handle' : rnd() < 0.7 ? 'phone' : 'idle';
        yaw = act === 'handle' ? (zs > 0 ? 0 : Math.PI) : (rnd() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (rnd() - 0.5) * 0.8;
      }
      if (this.opts.exclude(x, z, 'car')) continue;
      let ok = true;
      for (const q of this.people) {
        if (q.dead || (q.frame !== 'car' && q.dx == null)) continue;
        const qx = q.dx ?? q.x, qz = q.dz ?? q.z;
        if (Math.hypot(qx - x, qz - z) < 0.62) { ok = false; break; }
      }
      if (ok) return { x, z, act, yaw };
    }
    return null;
  }
  freeSeat(car, nearX, wantNear) {
    let best = null, bd = 1e9;
    for (const s of this.seats) {
      if (s.car !== car || s.occ) continue;
      if (this.opts.exclude(s.x, s.z, 'seat')) continue;
      const d = wantNear ? Math.abs(s.x - nearX) + rnd() * 1.5 : rnd();
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  seatPerson(p, s) {
    s.occ = p; p.seat = s; p.frame = 'car'; p.slot = null;
    p.x = s.x; p.z = s.z; p.yaw = s.s > 0 ? Math.PI : 0; p.sit = 1; p.walk = false;
    if (p.act !== 'phone') p.act = 'idle';
  }
  standPerson(p, sp) { p.frame = 'car'; p.slot = null; p.x = sp.x; p.z = sp.z; p.yaw = sp.yaw; p.act = p.extras.phone && sp.act === 'idle' ? 'phone' : sp.act; if (p.act === 'phone' && !p.extras.phone) p.act = 'handle'; p.sit = 0; p.walk = false; }
  // ---- 填充 ----
  fillCar(k = 1) {
    this.clearCar();
    if (!this.level) return;
    const seated = Math.round((this.level === 2 ? 34 : 13) * k), standing = Math.round((this.level === 2 ? 12 : 3) * k);
    for (let i = 0; i < NCARS; i++) {
      for (let n = 0; n < seated; n++) { const s = this.freeSeat(i); if (!s) break; const p = makePerson(); this.seatPerson(p, s); this.people.push(p); }
      for (let n = 0; n < standing; n++) { const sp = this.freeStand(i); if (!sp) break; const p = makePerson(); if (p.type === 'elder' || p.type === 'pregnant') continue; this.standPerson(p, sp); this.people.push(p); }
    }
  }
  // kind: L R B eL eR；mode: 'normal' | 'origin' | 'terminal'
  fillPlatform(slot, kind, mode, busy = 1) {
    this.clearSlot(slot);
    if (!this.level) return;
    const side = kind === 'R' || kind === 'eR' ? 1 : -1;
    const elev = kind[0] === 'e';
    const zr = elev ? (kind === 'eR' ? [2.5, 4.6] : [2.5, 3.9]) : [2.6, 6.6];
    const L = this.level;
    const add = (p, x, z, yaw, extra) => {
      if (this.opts.exclude(x, z, 'plat', slot)) return null;
      for (const q of this.people) if (q.slot === slot && Math.hypot(q.x - x, q.z - z) < 0.6) return null;
      Object.assign(p, { frame: 'plat', slot, x, z, yaw, sit: 0, walk: false }, extra || {});
      if (p.act === 'idle' && p.extras.phone && rnd() < 0.6) p.act = 'phone';
      this.people.push(p);
      return p;
    };
    const faceTrack = (z) => (z > 0 ? Math.PI : 0);
    // 候车队列（会上车）
    if (mode !== 'terminal') {
      const per = (L === 2 ? 3.2 : 1.2) * busy * (mode === 'origin' ? 1.6 : 1);
      for (let i = 0; i < NCARS; i++) for (const d of DOORS) {
        const x0 = carCenter(i) + d;
        if (this.opts.exclude(x0, side * 1.2, 'door')) continue;
        const n = Math.floor(per * (0.4 + rnd() * 1.2));
        for (let q = 0; q < n; q++) {
          const lr = q % 2 ? 1 : -1;
          const x = x0 + lr * (0.75 + rnd() * 0.25), z = side * (2.45 + Math.floor(q / 2) * 0.6 + rnd() * 0.1);
          add(makePerson(), x, z, faceTrack(side) + (rnd() - 0.5) * 0.5, { door: x0, side, queue: q });
        }
      }
    }
    // 散客（不上车）
    const ns = Math.round((L === 2 ? 34 : 14) * busy * (mode === 'terminal' ? 0.5 : 1));
    for (let n = 0; n < ns; n++) {
      const x = (rnd() - 0.5) * 112, z = side * lerp(zr[0] + 0.6, zr[1], rnd());
      const p = makePerson();
      const r = rnd();
      add(p, x, z, r < 0.5 ? faceTrack(side) + (rnd() - 0.5) : rnd() * 6.28, { act: r > 0.85 && p.type !== 'child' ? 'hip' : 'idle', wander: r < 0.22 });
    }
    // 长椅
    const benches = [];
    if (!elev) for (let b = -47.25; b <= 47.3; b += 10.5) for (const dx of [-0.75, 0, 0.75]) benches.push([b + dx, side * 9.3]);
    else if (kind === 'eR') for (let k = -4; k <= 4; k++) for (const dx of [-0.75, 0, 0.75]) benches.push([12 * k + dx, 5.2]);
    const nb = Math.round(benches.length * (L === 2 ? 0.55 : 0.25));
    for (let n = 0; n < nb; n++) {
      const [x, z] = benches.splice(Math.floor(rnd() * benches.length), 1)[0];
      const p = makePerson(rnd() < 0.3 ? 'elder' : null);
      add(p, x, z, faceTrack(z), { sit: 1, act: p.extras.phone ? 'phone' : 'idle' });
    }
    // 高架侧式站台：对面站台的乘客
    if (kind === 'eR') for (let n = 0; n < (L === 2 ? 14 : 6); n++) add(makePerson(), (rnd() - 0.5) * 110, -(8.0 + rnd() * 3.5), 0, { act: 'idle' });
    if (kind === 'B') for (let n = 0; n < ns * 0.6; n++) add(makePerson(), (rnd() - 0.5) * 112, 2.8 + rnd() * 3.8, Math.PI, { act: 'idle' });
  }
  // ---- 上下车 ----
  exchange(slot, side, mode) {
    if (!this.level) return;
    const t0 = this.t;
    const doorT = {};
    // 下车
    for (const p of this.people) {
      if (p.frame !== 'car' || p.dead) continue;
      const alight = mode === 'terminal' ? true : mode === 'origin' ? false : rnd() < (this.level === 2 ? 0.22 : 0.3);
      if (!alight) continue;
      const cc = carCenter(this.carOf(p.x));
      const doors = DOORS.map((d) => cc + d).filter((d) => !this.opts.exclude(d, side * 1.2, 'door')).sort((u, v) => Math.abs(u - p.x) - Math.abs(v - p.x));
      const door = doors[0];
      const start = Math.max(t0 + rnd() * 0.6, (doorT[door] || 0)) + (mode === 'terminal' ? rnd() * 3.5 : 0);
      doorT[door] = start + 0.75;
      const far = Math.sign(door || 1) * (46 + rnd() * 12);
      const path = [];
      if (p.seat) path.push([p.x, p.seat.s * 0.5]);
      path.push([door + (rnd() - 0.5) * 0.3, side * 0.6], [door + (rnd() - 0.5) * 0.4, side * 1.6], [door + (rnd() - 0.5) * 2, side * (2.8 + rnd())], [far, side * (3.2 + rnd() * 2)]);
      if (p.seat) { p.seat.occ = null; p.seat = null; }
      Object.assign(p, { frame: 'plat', slot, startAt: start, path, pi: 0, onDone: 'vanish', speed: 1.25 + rnd() * 0.25, getUp: p.sit > 0 });
      if (p.act === 'handle' || p.act === 'pole') p.act = 'idle';
      p.doorLast = door;
    }
    if (mode === 'terminal') return;
    // 上车
    for (const p of this.people) {
      if (p.slot !== slot || p.door == null || p.dead) continue;
      const car = this.carOf(p.door);
      if (this.carPeople(car).length > (this.level === 2 ? 52 : 24)) continue;
      const start = Math.max(t0 + 1.1, (doorT[p.door] || 0) + 0.6) + p.queue * 0.75 + rnd() * 0.3;
      const path = [[p.door + (p.x - p.door) * 0.3, side * 2.0], [p.door + (rnd() - 0.5) * 0.3, side * 1.3], [p.door + (rnd() - 0.5) * 0.3, side * 0.5]];
      let seat = null, stand = null;
      if (p.prefersSeat) seat = this.freeSeat(car, p.door, true);
      if (!seat) stand = this.freeStand(car, p.door);
      if (!seat && !stand) seat = this.freeSeat(car, p.door, true);
      if (!seat && !stand) continue;
      if (seat) { seat.occ = p; path.push([seat.x, seat.s * 0.45]); p.dest = { seat }; }
      else { path.push([stand.x, stand.z]); p.dest = { stand }; p.dx = stand.x; p.dz = stand.z; }
      Object.assign(p, { startAt: start, path, pi: 0, onDone: 'settle', speed: 1.2 + rnd() * 0.25, door: null, wander: false });
      if (p.act === 'hip') p.act = 'idle';
    }
  }
  hurry() { for (const p of this.people) if (p.path) p.speed *= 1.7; }
  // 关门：未完成者直接就位
  finalize() {
    for (const p of this.people) {
      if (!p.path) continue;
      if (p.onDone === 'settle') { if (this.t >= p.startAt) this.settle(p); else this.abort(p); }
      else if (p.onDone === 'vanish') { if (Math.abs(p.z) < 2.05) { p.x = p.path[p.path.length - 2][0]; p.z = p.path[p.path.length - 2][1]; p.pi = p.path.length - 1; } p.sit = 0; p.getUp = false; }
    }
  }
  abort(p) {
    if (p.dest && p.dest.seat) p.dest.seat.occ = null;
    p.path = null; p.dest = null; p.dx = p.dz = undefined; p.walk = false;
  }
  settle(p) {
    const d = p.dest;
    p.path = null; p.walk = false; p.dx = p.dz = undefined;
    if (d && d.seat) this.seatPerson(p, d.seat);
    else if (d && d.stand) this.standPerson(p, d.stand);
    p.dest = null;
  }
  // ---- 每帧 ----
  update(dt, env) {
    this.t += dt;
    const t = this.t;
    for (const p of this.people) {
      if (p.dead) continue;
      if (p.path) {
        if (t < p.startAt) continue;
        if (p.getUp) { p.sit = Math.max(0, p.sit - dt / 0.7); if (p.sit > 0) continue; p.getUp = false; }
        const [tx, tz] = p.path[p.pi];
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
        const stepL = p.speed * dt * (p.type === 'elder' || p.type === 'pregnant' ? 0.75 : 1);
        p.walk = true;
        p.wph = (p.wph || 0) + stepL / 0.68 * Math.PI;
        if (d > 0.02) {
          const ty = Math.atan2(dx, dz);
          let dy = ty - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          p.yaw += dy * Math.min(1, dt * 9);
        }
        if (d <= stepL) {
          p.x = tx; p.z = tz;
          if (++p.pi >= p.path.length) {
            if (p.onDone === 'vanish') p.dead = true;
            else if (p.onDone === 'wander') { p.path = null; p.walk = false; p.nextWander = t + 3 + rnd() * 8; }
            else this.settle(p);
          }
        } else { p.x += dx / d * stepL; p.z += dz / d * stepL; }
      } else if (p.wander && p.frame === 'plat' && env.dwell !== false) {
        if (p.nextWander == null) p.nextWander = t + rnd() * 6;
        if (t > p.nextWander) {
          const side = Math.sign(p.z) || -1;
          const nx = Math.max(-56, Math.min(56, p.x + (rnd() - 0.5) * 24));
          const nz = side * Math.max(2.8, Math.min(Math.abs(p.z) + (rnd() - 0.5) * 2, 6.0));
          if (!this.opts.exclude(nx, nz, 'plat', p.slot)) { p.path = [[nx, nz]]; p.pi = 0; p.startAt = t; p.onDone = 'wander'; p.speed = 0.9 + rnd() * 0.3; }
          else p.nextWander = t + 2;
        }
      }
    }
    if (this.people.some((p) => p.dead)) this.people = this.people.filter((p) => !p.dead);
    this.draw(env);
  }
  draw(env) {
    const M = this.meshes;
    for (const k in M) this.n[k] = 0;
    let nb = 0;
    const t = this.t;
    const push = (k, mat, col) => {
      const m = M[k], i = this.n[k];
      if (i >= m.instanceMatrix.count) return;
      m.setMatrixAt(i, mat);
      m.setColorAt(i, col);
      this.n[k] = i + 1;
    };
    const lean = THREE.MathUtils.clamp(env.aS * 0.03, -0.05, 0.05);
    const camera = env.camera;
    this.frustum.setFromProjectionMatrix(_tmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let np = 0;
    for (const p of this.people) {
      if (np >= this.MAXP) break;
      let wx = p.x;
      if (p.frame === 'plat') {
        if (!p.slot || !p.slot.group.visible) continue;
        wx += p.slot.x;
      }
      this.bounds.center.set(wx, FLOOR + 0.9, p.z);
      if (!this.frustum.intersectsSphere(this.bounds)) continue;
      np++;
      const o = poseOf(p, t);
      const sway = p.frame === 'car' && p.sit < 0.5 && !p.walk ? lean + Math.sin(t * 1.1 + p.ph) * 0.004 * Math.min(1, env.v / 10) : 0;
      // 基础变换
      _e.set(0, p.yaw, sway, 'ZYX');
      _b.makeRotationFromEuler(_e);
      _b.setPosition(wx, FLOOR, p.z);
      _b.scale(_v.set(p.s, p.s, p.s));
      // 阴影
      _tmp.makeScale(p.s * 0.7, 1, p.s * 0.7); _tmp.setPosition(wx, FLOOR + 0.004, p.z);
      if (p.sit < 0.5) { this.blob.setMatrixAt(nb++, _tmp); }
      // 骨盆
      joint(_b, 0, o.hipH / p.s, 0, 0, 0, 0, _pv);
      push('pelvis', _pv, p.cBot);
      for (const [sx, hip, kn] of [[1, o.hipL, o.knL], [-1, o.hipR, o.knR]]) {
        joint(_pv, sx * 0.088, 0, 0, -hip, 0, 0, _j[0]);
        push('thigh', _j[0], p.cSkirt || p.cDress ? p.cSkin : p.cBot);
        joint(_j[0], 0, -0.45, 0, kn, 0, 0, _j[1]);
        push('shin', _j[1], p.cSkirt || p.cDress ? p.cSkin : p.cBot);
      }
      if (p.sit > 0.5 && (p.cSkirt || p.cDress)) push('lap', _pv, p.cSkirt || p.cDress);
      else if (p.cSkirt) push('skirt', _pv, p.cSkirt);
      else if (p.cDress) push('dress', _pv, p.cDress);
      if (p.extras.sbag) push('sbag', _pv, p.extras.sbag);
      // 躯干
      joint(_pv, 0, 0.06, 0, o.lean, 0, 0, _to);
      push('torso', _to, p.cTop);
      if (p.extras.belly) push('belly', _to, p.cDress || p.cTop);
      if (p.extras.backpack && p.sit < 0.5) push('backpack', _to, p.extras.backpack);
      if (p.extras.cape) push('cape', _to, p.extras.cape);
      if (p.extras.sailor) push('sailor', _to, WHITE);
      for (const [sx, sh, ab, el, right] of [[1, o.shL, o.abL, o.elL, false], [-1, o.shR, o.abR, o.elR, true]]) {
        joint(_to, sx * 0.205, 0.43, 0, -sh, 0, sx * ab, _j[2]);
        push('uarm', _j[2], p.cTop);
        joint(_j[2], 0, -0.29, 0, -el, 0, 0, _j[3]);
        push('farm', _j[3], p.cSkin);
        if (right && p.act === 'phone') push('phone', _j[3], WHITE);
        if (!right && p.extras.cane) {
          // 手柄跟随手掌，杖尖始终落地，不随前臂水平翻转。
          _v.set(0, -0.31, 0).applyMatrix4(_j[3]);
          const h = Math.max(0.1, (_v.y - FLOOR) / 0.81);
          _tmp.makeRotationY(p.yaw).scale(_vCane.set(1, h, 1));
          _tmp.setPosition(_v.x, _v.y + 0.31 * h, _v.z);
          push('cane', _tmp, WHITE);
        }
      }
      // 头
      joint(_to, 0, 0.475, 0, o.hp, o.hy, 0, _m);
      if (p.headS !== 1) _m.scale(_v.set(p.headS, p.headS, p.headS));
      push('head', _m, p.cSkin);
      push(p.style, _m, p.cHair);
      if (p.extras.ears) push('ears', _m, p.cHair);
    }
    for (const k in M) {
      const m = M[k];
      m.count = this.n[k];
      if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
    this.blob.count = nb;
    if (nb) this.blob.instanceMatrix.needsUpdate = true;
  }
}
