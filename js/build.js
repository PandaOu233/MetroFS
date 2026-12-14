// 程序化几何：列车、隧道、轨道、车站。全部合并为少量网格以降低 draw call。
import * as THREE from 'three';
import { adUV } from './tex.js';

export const PITCH = 19.6;
export const CAR_HALF = 9.5;
export const NCARS = 6;
export const carCenter = (i) => (2.5 - i) * PITCH;
export const DOORS = [-7.0, -2.33, 2.33, 7.0];
export const FLOOR = 1.1;
export const TUN_MOD = 12;
export const ST_HALF = 70;
export const PLAT_HALF = 62;

const C = (h) => new THREE.Color(h);
const _vertexColor = new THREE.Color();
const UB = new THREE.BoxGeometry(1, 1, 1);
const UC = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
const UC16 = new THREE.CylinderGeometry(1, 1, 1, 18, 1);
const UP = new THREE.PlaneGeometry(1, 1);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _s = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _nv = new THREE.Vector3();
const _n3 = new THREE.Matrix3();

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.vc = 0; }
  add(g, t = {}, color = C('#fff'), shade = null) {
    if (t.q) _q.copy(t.q); else { _e.set(t.rx || 0, t.ry || 0, t.rz || 0, t.order || 'XYZ'); _q.setFromEuler(_e); }
    _p.set(t.x || 0, t.y || 0, t.z || 0);
    _s.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    _m.compose(_p, _q, _s);
    _n3.getNormalMatrix(_m);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const base = this.vc, start = this.i.length;
    const ur = t.uv, us = t.uvs;
    for (let k = 0; k < pos.count; k++) {
      _v.fromBufferAttribute(pos, k).applyMatrix4(_m);
      _nv.fromBufferAttribute(nor, k).applyMatrix3(_n3).normalize();
      this.p.push(_v.x, _v.y, _v.z);
      this.n.push(_nv.x, _nv.y, _nv.z);
      const c = color === null ? _vertexColor.fromBufferAttribute(g.attributes.color, k)
        : typeof color === 'function' ? color(_v, _nv) : color;
      const f = shade ? shade(_v, _nv) : 1;
      this.c.push(c.r * f, c.g * f, c.b * f);
      let u = uv ? uv.getX(k) : 0, w = uv ? uv.getY(k) : 0;
      if (us) { u *= us[0]; w *= us[1]; }
      if (ur) { u = ur[0] + u * (ur[2] - ur[0]); w = ur[1] + w * (ur[3] - ur[1]); }
      this.u.push(u, w);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k));
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    if (_m.determinant() < 0) for (let k = start; k < this.i.length; k += 3) { const a = this.i[k + 1]; this.i[k + 1] = this.i[k + 2]; this.i[k + 2] = a; }
    this.vc += pos.count;
    return this;
  }
  box(x0, x1, y0, y1, z0, z1, color, shade, extra) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1), az = Math.min(z0, z1), bz = Math.max(z0, z1);
    return this.add(UB, Object.assign({ x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, sx: bx - ax, sy: by - ay, sz: bz - az }, extra || {}), color, shade);
  }
  // 竖直平面，朝向 face: '+x' '-x' '+z' '-z'
  quad(cx, cy, cz, w, h, face, color, uv) {
    const ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
    return this.add(UP, { x: cx, y: cy, z: cz, ry, sx: w, sy: h, uv }, color);
  }
  cylX(x0, x1, y, z, r, color, hi) { return this.add(hi ? UC16 : UC, { x: (x0 + x1) / 2, y, z, rz: Math.PI / 2, sx: r, sy: Math.abs(x1 - x0), sz: r }, color); }
  cylY(x, y0, y1, z, r, color, hi) { return this.add(hi ? UC16 : UC, { x, y: (y0 + y1) / 2, z, sx: r, sy: Math.abs(y1 - y0), sz: r }, color); }
  cylZ(x, y, z0, z1, r, color) { return this.add(UC, { x, y, z: (z0 + z1) / 2, rx: Math.PI / 2, sx: r, sy: Math.abs(z1 - z0), sz: r }, color); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.vc > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
  get empty() { return this.vc === 0; }
}

function spans(a, b, holes) {
  const out = [];
  let cur = a;
  for (const [h0, h1] of holes.slice().sort((p, q) => p[0] - q[0])) {
    if (h0 > cur) out.push([cur, Math.min(h0, b)]);
    cur = Math.max(cur, h1);
  }
  if (cur < b) out.push([cur, b]);
  return out.filter(([p, q]) => q - p > 0.005);
}

// 内饰烘焙明暗
const shInt = (p, n) => {
  if (n.y < -0.5) return 0.8;
  if (n.y > 0.5) return 1.0;
  return 0.84 + 0.16 * THREE.MathUtils.clamp((p.y - 1.1) / 2.3, 0, 1);
};
const shEnv = (p, n) => (n.y > 0.5 ? 1 : n.y < -0.5 ? 0.7 : 0.85);

// ================= 列车 =================
const P = {
  body: C('#eef1f4'), bodyShade: C('#d9dee4'), band: C('#141a22'), stripe: C('#1650a8'), stripe2: C('#5fa4ff'),
  wall: C('#f1f3f5'), frame: C('#aeb6bf'), ceil: C('#f6f7f8'), vent: C('#c9ced4'), seat: C('#2457b3'), seatGap: C('#173a7a'),
  skirt: C('#8f99a4'), steel: C('#d5dbe1'), door: C('#e3e7eb'), rubber: C('#2a2d31'), dark: C('#3a3f46'), yellow: C('#e8b400'),
  under: C('#2b2e33'), glass: C('#a9bfd6'), roof: C('#c9ced5'), bellow: C('#4a4f56'), bellow2: C('#3a3e44'), led: C('#160604'),
};

export function buildCar() {
  const g = new Geo(), lights = new Geo(), glass = new Geo(), lcdL = new Geo(), lcdR = new Geo(), led = new Geo(), ads = new Geo(), floor = new Geo(), lamps = new Geo();
  const HX = CAR_HALF;
  const doorH = DOORS.map((d) => [d - 0.65, d + 0.65]);
  const winH = [[-6.2, -3.13], [-1.53, 1.53], [3.13, 6.2], [-9.1, -7.85], [7.85, 9.1]];
  const seatX = [[-6.14, -3.19], [-1.5, 1.5], [3.19, 6.14], [-9.3, -7.88], [7.88, 9.3]];
  for (const s of [-1, 1]) {
    const zc = s * 1.36, z0 = zc - 0.04, z1 = zc + 0.04;
    const wc = (ext) => (p, n) => (n.z * s > 0.5 ? ext : n.z * s < -0.5 ? P.wall : P.frame);
    g.box(-HX, HX, 0.35, 1.1, z0, z1, wc(P.bodyShade), shInt);
    for (const [a, b] of spans(-HX, HX, doorH)) {
      g.box(a, b, 1.1, 1.95, z0, z1, wc(P.body), shInt);
      g.box(a, b, 2.8, 3.0, z0, z1, wc(P.band), shInt);
      // 外侧腰带
      g.box(a, b, 1.48, 1.7, s * 1.4, s * 1.412, P.stripe);
      g.box(a, b, 1.72, 1.75, s * 1.4, s * 1.41, P.stripe2);
    }
    for (const [a, b] of spans(-HX, HX, [...doorH, ...winH])) g.box(a, b, 1.95, 2.8, z0, z1, wc(P.band), shInt);
    g.box(-HX, HX, 3.0, 3.62, z0, z1, wc(P.body), shInt);
    for (const [a, b] of winH) {
      glass.box(a, b, 1.95, 2.8, zc - 0.004, zc + 0.004, P.glass);
      // 内侧窗框的密封条与金属窗台
      g.box(a, b, 2.77, 2.805, s * 1.305, s * 1.33, P.rubber);
      for (const edge of [a, b]) g.box(edge - 0.014, edge + 0.014, 1.95, 2.79, s * 1.305, s * 1.33, P.rubber);
      // 窗框内衬
      g.box(a, b, 1.93, 1.96, s * 1.26, s * 1.32, P.frame);
    }
    // 门上方 LCD 与门灯
    for (const d of DOORS) {
      const zf = s * 1.30;
      g.box(d - 0.5, d + 0.5, 3.0, 3.26, s * 1.3, s * 1.32, P.dark);
      (s < 0 ? lcdL : lcdR).quad(d, 3.13, zf - s * 0.002, 0.92, 0.23, s < 0 ? '+z' : '-z', C('#fff'));
      lamps.box(d - 0.14, d + 0.14, 2.965, 2.99, s * 1.30, s * 1.32, C('#fff'));
      // 门槛黄线
      g.box(d - 0.65, d + 0.65, 1.1, 1.104, s * 1.12, s * 1.34, P.yellow);
      // 门框
      g.box(d - 0.7, d - 0.65, 1.1, 3.0, s * 1.26, s * 1.34, P.frame, shInt);
      g.box(d + 0.65, d + 0.7, 1.1, 3.0, s * 1.26, s * 1.34, P.frame, shInt);
    }
    // 海报
    const adx = [-5.4, -3.95, -0.75, 0.75, 3.95, 5.4];
    adx.forEach((x, k) => {
      g.box(x - 0.33, x + 0.33, 2.82, 3.24, s * 1.31, s * 1.32, P.frame);
      ads.quad(x, 3.03, s * 1.305, 0.6, 0.4, s < 0 ? '+z' : '-z', C('#fff'), adUV((k + (s > 0 ? 3 : 0)) % 6));
    });
    // 天花弧板 + 灯带
    const th = Math.atan2(0.22, 0.37);
    g.add(UB, { x: 0, y: 3.36, z: s * 1.135, rx: s * th, sx: HX * 2, sy: 0.03, sz: 0.44 }, P.ceil, shInt);
    lights.box(-HX + 0.25, HX - 0.25, 3.425, 3.445, s * 0.80, s * 0.95, C('#ffffff'));
    // 扶手横杆 + 支架
    g.cylX(-HX + 0.3, HX - 0.3, 3.08, s * 0.78, 0.017, P.steel);
    for (let x = -8.2; x <= 8.3; x += 2.05) g.cylY(x, 3.08, 3.45, s * 0.78, 0.012, P.steel);
    // 座椅
    for (const [a, b] of seatX) {
      g.box(a, b, 1.49, 1.56, s * 0.89, s * 1.31, P.seat, shInt);
      g.cylX(a, b, 1.525, s * 0.89, 0.035, P.seat);
      g.box(a, b, 1.465, 1.49, s * 0.90, s * 1.31, P.frame, shInt);
      g.box(a + 0.04, b - 0.04, 1.12, 1.49, s * 0.93, s * 0.98, P.skirt, shInt);
      g.add(UB, { x: (a + b) / 2, y: 1.82, z: s * 1.255, rx: s * 0.12, sx: b - a, sy: 0.52, sz: 0.05 }, P.seat, shInt);
      const n = Math.max(1, Math.round((b - a) / 0.5));
      for (let k = 1; k < n; k++) {
        const x = a + (b - a) * k / n;
        g.box(x - 0.008, x + 0.008, 1.56, 1.566, s * 0.87, s * 1.28, P.seatGap);
        g.box(x - 0.008, x + 0.008, 1.6, 2.06, s * 1.225, s * 1.235, P.seatGap);
      }
    }
    // 座位端立杆 + 挡风玻璃
    for (const d of DOORS) {
      for (const e of [-1, 1]) {
        const x = d + e * 0.86;
        if (Math.abs(x) > HX - 0.1) continue;
        g.cylY(x, 1.1, 3.45, s * 0.84, 0.018, P.steel);
        g.cylZ(x, 2.32, s * 0.84, s * 1.3, 0.016, P.steel);
        g.cylZ(x, 1.62, s * 0.84, s * 1.3, 0.014, P.steel);
        glass.box(x - 0.006, x + 0.006, 1.64, 2.3, s * 0.86, s * 1.3, P.glass);
      }
    }
  }
  // 车门中间立杆
  for (const d of DOORS) {
    g.cylY(d, 1.1, 3.45, 0, 0.019, P.steel);
    g.cylY(d, 1.1, 1.135, 0, 0.068, P.frame);
    g.cylY(d, 3.39, 3.45, 0, 0.049, P.frame);
    for (const y of [2.18, 2.54]) g.cylY(d, y, y + 0.045, 0, 0.021, P.stripe);
  }
  // 地板
  floor.add(UP, { x: 0, y: 1.1, z: 0, rx: -Math.PI / 2, sx: HX * 2, sy: 2.64, uvs: [9.5, 1.3] }, C('#fff'));
  g.box(-HX, HX, 0.98, 1.098, -1.32, 1.32, P.under);
  // 天花板
  g.box(-HX, HX, 3.45, 3.5, -0.96, 0.96, P.ceil, shInt);
  g.box(-HX, HX, 3.443, 3.45, -0.1, 0.1, P.vent);
  for (let x = -8; x <= 8; x += 4) {
    g.box(x - 0.6, x + 0.6, 3.44, 3.445, -0.3, 0.3, P.vent);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = s * (0.135 + 0.037 * i);
        g.box(x - 0.52, x + 0.52, 3.437, 3.44, z, z + s * 0.018, P.frame, shInt);
      }
      g.box(x - 1.5, x - 1.486, 3.42, 3.448, s * 0.11, s * 0.95, P.frame);
    }
  }
  // 端墙 (贯通道)
  for (const e of [-1, 1]) {
    const x0 = e * HX - 0.05, x1 = e * HX + 0.05;
    const ec = (p, n) => (n.x * e > 0.5 ? P.dark : P.wall);
    g.box(x0, x1, 1.1, 3.62, 0.92, 1.4, ec, shInt);
    g.box(x0, x1, 1.1, 3.62, -1.4, -0.92, ec, shInt);
    g.box(x0, x1, 3.0, 3.62, -0.92, 0.92, ec, shInt);
    g.box(x0, x1, 0.35, 1.1, -1.4, 1.4, P.under);
    g.box(e * (HX - 0.07), e * (HX - 0.052), 3.05, 3.3, -0.54, 0.54, P.dark);
    led.quad(e * (HX - 0.075), 3.175, 0, 1.0, 0.2, e > 0 ? '-x' : '+x', C('#fff'));
  }
  // 车顶
  g.box(-HX, HX, 3.62, 3.72, -1.38, 1.38, P.roof, shEnv);
  g.box(-HX, HX, 3.72, 3.84, -1.22, 1.22, P.roof, shEnv);
  for (const x of [-5.2, 5.2]) g.box(x - 1.4, x + 1.4, 3.84, 4.05, -0.85, 0.85, C('#b9bfc7'), shEnv);
  g.box(-8.5, 8.5, 0.4, 0.98, -1.15, 1.15, P.under);
  return { g: g.build(), lights: lights.build(), glass: glass.build(), lcdL: lcdL.build(), lcdR: lcdR.build(), led: led.build(), ads: ads.build(), floor: floor.build(), lamps: lamps.build() };
}

export function buildLeaf() {
  const g = new Geo(), gl = new Geo();
  const c = (p, n) => (n.z > 0.5 ? P.body : n.z < -0.5 ? P.door : P.rubber);
  g.box(-0.325, 0.325, 1.1, 1.95, -0.025, 0.025, c, shInt);
  g.box(-0.325, 0.325, 2.75, 3.0, -0.025, 0.025, c, shInt);
  g.box(-0.325, -0.24, 1.95, 2.75, -0.025, 0.025, c, shInt);
  g.box(0.24, 0.325, 1.95, 2.75, -0.025, 0.025, c, shInt);
  g.box(-0.325, 0.325, 1.48, 1.7, 0.025, 0.03, P.stripe);
  for (const x of [-0.24, 0.24]) g.box(x - 0.012, x + 0.012, 1.94, 2.76, -0.03, 0.03, P.rubber);
  for (const y of [1.95, 2.75]) g.box(-0.24, 0.24, y - 0.012, y + 0.012, -0.03, 0.03, P.rubber);
  for (const x of [-0.317, 0.317]) g.box(x - 0.008, x + 0.008, 1.1, 3.0, -0.028, 0.028, P.rubber);
  g.box(-0.235, 0.235, 1.86, 1.89, -0.028, -0.025, P.yellow);
  gl.box(-0.24, 0.24, 1.95, 2.75, -0.004, 0.004, P.glass);
  return { g: g.build(), glass: gl.build() };
}

export function buildHandle() {
  const g = new Geo();
  g.box(-0.012, 0.012, -0.2, 0, -0.004, 0.004, C('#2a4f8f'));
  g.add(new THREE.TorusGeometry(0.055, 0.011, 6, 14), { y: -0.255, ry: Math.PI / 2 }, C('#f3f3ef'));
  return g.build();
}

export function buildBellows() {
  const g = new Geo();
  g.box(-0.32, 0.32, 1.02, 1.1, -0.92, 0.92, P.frame);
  for (let k = 0; k < 8; k++) {
    const x0 = -0.32 + k * 0.08;
    const col = k % 2 ? P.bellow : P.bellow2;
    g.box(x0, x0 + 0.08, 1.1, 3.0, 0.9, 0.96, col);
    g.box(x0, x0 + 0.08, 1.1, 3.0, -0.96, -0.9, col);
    g.box(x0, x0 + 0.08, 2.98, 3.06, -0.96, 0.96, col);
  }
  g.box(-0.3, 0.3, 0.5, 3.6, 0.96, 1.28, P.under);
  g.box(-0.3, 0.3, 0.5, 3.6, -1.28, -0.96, P.under);
  g.box(-0.3, 0.3, 3.06, 3.6, -0.96, 0.96, P.under);
  return g.build();
}

export function buildCab() {
  // 局部坐标：x=0 为客室端墙，x 正向为车头
  const g = new Geo(), lights = new Geo(), glass = new Geo(), dest = new Geo(), screen = new Geo();
  const X1 = 2.1;
  const wc = (s, ext) => (p, n) => (n.z * s > 0.5 ? ext : n.z * s < -0.5 ? C('#d9dde2') : P.frame);
  // 隔墙（带大窗与门）
  const pc = (p, n) => (n.x < -0.5 ? P.wall : C('#cfd4da'));
  g.box(0.08, 0.14, 1.1, 1.9, -1.32, 1.32, pc, shInt);
  g.box(0.08, 0.14, 2.75, 3.45, -1.32, 1.32, pc, shInt);
  g.box(0.08, 0.14, 1.9, 2.75, -1.32, -0.85, pc, shInt);
  g.box(0.08, 0.14, 1.9, 2.75, 0.35, 1.32, pc, shInt);
  g.box(0.08, 0.14, 1.9, 2.75, -0.42, -0.36, pc, shInt);
  glass.box(0.105, 0.115, 1.9, 2.75, -0.85, 0.35, P.glass);
  g.box(0.07, 0.08, 1.15, 2.8, -0.38, 0.38, C('#c2c8cf'));
  // 地板/天花
  g.box(0.1, X1, 0.98, 1.1, -1.36, 1.36, C('#51575f'));
  g.box(0.1, X1 - 0.1, 3.4, 3.5, -1.32, 1.32, C('#e9ecef'), shInt);
  // 侧墙（带侧窗）
  for (const s of [-1, 1]) {
    const z0 = s * 1.32, z1 = s * 1.4;
    g.box(0.1, X1 - 0.15, 0.35, 1.95, z0, z1, wc(s, P.body), shInt);
    g.box(0.1, X1 - 0.15, 2.8, 3.62, z0, z1, wc(s, P.body), shInt);
    g.box(0.1, 0.45, 1.95, 2.8, z0, z1, wc(s, P.band), shInt);
    g.box(1.5, X1 - 0.15, 1.95, 2.8, z0, z1, wc(s, P.band), shInt);
    glass.box(0.45, 1.5, 1.95, 2.8, s * 1.355, s * 1.365, P.glass);
    g.box(0.1, X1 - 0.15, 1.48, 1.7, s * 1.4, s * 1.412, P.stripe);
  }
  // 车头前脸
  const fc = (p, n) => (n.x > 0.5 ? P.body : C('#30353c'));
  g.box(X1 - 0.18, X1, 0.3, 2.0, -1.4, 1.4, fc, shEnv);
  g.box(X1 - 0.18, X1 + 0.06, 0.3, 1.05, -1.3, 1.3, C('#1c2026'), shEnv);
  g.box(X1 - 0.18, X1 - 0.02, 3.1, 3.62, -1.4, 1.4, fc, shEnv);
  g.box(X1 - 0.18, X1 - 0.02, 2.0, 3.1, -1.4, -1.12, fc, shEnv);
  g.box(X1 - 0.18, X1 - 0.02, 2.0, 3.1, 1.12, 1.4, fc, shEnv);
  g.box(X1, X1 + 0.012, 1.48, 1.7, -1.4, 1.4, P.stripe);
  g.box(X1 - 0.04, X1 + 0.004, 1.96, 2.04, -1.14, 1.14, C('#0c0f14'));
  g.box(X1 - 0.04, X1 + 0.004, 3.06, 3.14, -1.14, 1.14, C('#0c0f14'));
  g.box(X1 - 0.12, X1 - 0.1, 2.04, 3.06, -0.02, 0.02, C('#0c0f14'));
  glass.box(X1 - 0.11, X1 - 0.1, 2.0, 3.1, -1.12, 1.12, P.glass);
  g.box(X1 - 0.18, X1 - 0.02, 3.62, 3.8, -1.3, 1.3, P.roof, shEnv);
  // 头灯
  for (const z of [-0.98, 0.98]) {
    lights.box(X1 + 0.06, X1 + 0.07, 1.4, 1.58, z - 0.18, z + 0.18, C('#ffffff'));
    lights.box(X1 + 0.06, X1 + 0.07, 1.4, 1.58, z - 0.32 * Math.sign(z) - 0.06, z - 0.32 * Math.sign(z) + 0.06, C('#ffe2b0'));
  }
  dest.quad(X1 + 0.002, 3.36, 0, 1.4, 0.18, '+x', C('#fff'));
  // 司机台
  g.box(1.25, X1 - 0.18, 1.1, 1.92, -1.3, 1.3, C('#2f343b'), shEnv);
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.38));
  g.add(UB, { x: 1.6, y: 1.98, z: 0, q: tilt, sx: 0.75, sy: 0.05, sz: 2.6 }, C('#3a4048'), shEnv);
  const o = new THREE.Object3D();
  o.position.set(1.62, 2.05, -0.45);
  o.lookAt(1.62 - Math.cos(0.38) * 1, 2.05 + Math.sin(0.38) * 1, -0.45);
  g.add(UB, { x: 1.65, y: 2.098, z: -0.45, q: o.quaternion, sx: 0.55, sy: 0.30, sz: 0.06 }, C('#111923'));
  screen.add(UP, { x: 1.616, y: 2.112, z: -0.45, q: o.quaternion, sx: 0.5, sy: 0.25 }, C('#fff'));
  o.position.set(1.62, 2.05, 0.3);
  o.lookAt(1.62 - Math.cos(0.38), 2.05 + Math.sin(0.38), 0.3);
  g.add(UB, { x: 1.65, y: 2.098, z: 0.3, q: o.quaternion, sx: 0.46, sy: 0.30, sz: 0.06 }, C('#111923'));
  // 右侧编组示意屏
  const panel = (z, y, w, h, color, layer = 0) => {
    lights.add(UP, { x: 1.616 + y * Math.sin(0.38) - layer * 0.001, y: 2.112 + y * Math.cos(0.38),
      z: 0.3 + z, q: o.quaternion, sx: w, sy: h }, C(color));
  };
  panel(0, 0, 0.42, 0.25, '#061522');
  panel(0, 0.082, 0.37, 0.006, '#30779a', 1);
  for (let k = 0; k < NCARS; k++) {
    const z = (k - 2.5) * 0.062;
    panel(z, 0.019, 0.054, 0.044, k === 0 ? '#a7edff' : '#6498b3', 1);
    panel(z, 0.019, 0.042, 0.032, '#0a293e', 2);
    for (const dz of [-0.012, 0.012]) panel(z + dz, 0.019, 0.01, 0.014, '#55d3c3', 3);
    panel(z, -0.031, 0.026, 0.007, '#51d69c', 1);
  }
  // 仪表台下沿，按钮与旋钮
  g.box(1.22, 1.32, 1.81, 1.89, -1.28, 1.28, C('#151c25'));
  for (const z of [-0.95, -0.85, 0.75, 0.85, 0.95]) {
    g.cylY(1.41, 1.92, 2.012, z, 0.037, C('#131a22'));
    lights.cylY(1.41, 2.012, 2.032, z, 0.025, C(z > 0 ? '#3be38a' : '#ffb340'));
  }
  for (const z of [-0.08, 0.035]) {
    g.cylY(1.41, 1.93, 1.98, z, 0.041, P.frame);
    g.cylY(1.41, 1.98, 2.04, z, 0.03, P.rubber);
  }
  // 司机座椅
  g.box(0.55, 0.95, 1.5, 1.62, -0.75, -0.25, C('#23272d'), shEnv);
  g.add(UB, { x: 0.52, y: 1.95, z: -0.5, rz: 0.15, sx: 0.08, sy: 0.65, sz: 0.48 }, C('#23272d'), shEnv);
  g.cylY(0.75, 1.1, 1.5, -0.5, 0.05, C('#555b63'));
  lights.box(0.3, X1 - 0.3, 3.395, 3.4, -0.2, 0.2, C('#e8f0ff'));
  return { g: g.build(), lights: lights.build(), glass: glass.build(), dest: dest.build(), screen: screen.build() };
}

// ================= 隧道 =================
export function buildTunnel(x0, n) {
  const shell = new Geo(), g = new Geo(), lights = new Geo();
  const R = 2.75, CY = 1.6;
  const cyl = new THREE.CylinderGeometry(R, R, TUN_MOD, 28, 1, true);
  const wallZ = (y) => Math.sqrt(Math.max(0, R * R - (y - CY) * (y - CY)));
  const conc = C('#5b5c5b'), dark = C('#1c1e21'), steel = C('#6d737a');
  for (let k = 0; k < n; k++) {
    const xm = x0 + k * TUN_MOD, xc = xm + TUN_MOD / 2;
    shell.add(cyl, { x: xc, y: CY, z: 0, rz: Math.PI / 2, rx: 0 }, C('#ffffff'));
    // 道床
    g.box(xm, xm + TUN_MOD, -1.15, -0.25, -2.04, 2.04, C('#4b4b49'), shEnv);
    g.box(xm, xm + TUN_MOD, -0.252, -0.25, -0.12, 0.12, C('#26282a'));
    // 疏散平台（右侧）
    g.box(xm, xm + TUN_MOD, -0.25, 0.92, 1.72, wallZ(0.92) - 0.02, C('#6b6b68'), shEnv);
    g.box(xm, xm + TUN_MOD, 0.92, 0.95, 1.72, 1.76, C('#c9a800'));
    g.cylX(xm, xm + TUN_MOD, 1.95, wallZ(1.95) - 0.12, 0.022, C('#9aa1a8'));
    for (let x = xm + 0.75; x < xm + TUN_MOD; x += 1.5) g.box(x - 0.015, x + 0.015, 1.7, 1.97, wallZ(1.9) - 0.13, wallZ(1.9) - 0.04, steel);
    // 左侧电缆支架 + 电缆
    for (let x = xm + 0.6; x < xm + TUN_MOD; x += 1.2) {
      g.box(x - 0.02, x + 0.02, 1.15, 2.6, -wallZ(1.9) + 0.02, -wallZ(1.9) + 0.07, steel);
      for (const y of [1.3, 1.62, 1.94, 2.3]) g.box(x - 0.015, x + 0.015, y - 0.015, y, -wallZ(y) + 0.02, -wallZ(y) + 0.32, steel);
    }
    [[1.33, 0.035, dark], [1.4, 0.028, dark], [1.65, 0.04, dark], [1.97, 0.03, C('#7a3c18')], [2.0, 0.026, dark], [2.33, 0.032, dark], [2.38, 0.024, C('#2b3a52')]].forEach(([y, r, c], i) => {
      g.cylX(xm - 0.01, xm + TUN_MOD + 0.01, y + r, -wallZ(y) + 0.12 + (i % 2) * 0.1, r, c);
    });
    // 右侧电缆
    for (const [y, r] of [[2.95, 0.03], [3.05, 0.025]]) g.cylX(xm - 0.01, xm + TUN_MOD + 0.01, y, wallZ(y) - 0.12, r, dark);
    // 接触网（刚性悬挂）
    g.box(xm, xm + TUN_MOD, 4.08, 4.16, -0.05, 0.05, C('#8a9097'));
    g.box(xm, xm + TUN_MOD, 4.03, 4.08, -0.012, 0.012, C('#b07a3a'));
    for (const x of [xm + 3, xm + 9]) { g.box(x - 0.03, x + 0.03, 4.16, 4.34, -0.03, 0.03, steel); g.box(x - 0.25, x + 0.25, 4.14, 4.17, -0.03, 0.03, steel); }
    // 隧道灯
    const lz = wallZ(2.62) - 0.08;
    g.box(xc - 0.28, xc + 0.28, 2.54, 2.72, lz - 0.1, lz + 0.06, C('#3a3d41'));
    lights.box(xc - 0.24, xc + 0.24, 2.57, 2.69, lz - 0.112, lz - 0.1, C('#fff1d6'));
    // 疏散指示
    if (k % 2 === 0) {
      const sz = wallZ(1.35) - 0.04;
      lights.box(xm + 2.2, xm + 2.6, 1.28, 1.44, sz - 0.02, sz, C('#20d07a'));
      lights.box(xm + 2.25, xm + 2.32, 1.31, 1.41, sz - 0.022, sz - 0.02, C('#ffffff'));
    }
    if (k % 4 === 1) {
      // 里程标
      const sz = -wallZ(0.9) + 0.06;
      g.box(xm + 5.8, xm + 6.2, 0.75, 1.05, sz, sz + 0.02, C('#f0f0f0'));
    }
  }
  return { shell: shell.build(), g: g.build(), lights: lights.build() };
}

export function buildTrack(x0, n) {
  const g = new Geo();
  const rail = (p, nn) => (nn.y > 0.5 ? C('#cfd3d8') : C('#6a6f75'));
  for (let k = 0; k < n; k++) {
    const xm = x0 + k * TUN_MOD;
    for (const z of [-0.7175, 0.7175]) {
      g.box(xm, xm + TUN_MOD, -0.17, 0, z - 0.036, z + 0.036, rail);
      g.box(xm, xm + TUN_MOD, -0.2, -0.17, z - 0.075, z + 0.075, C('#55595e'));
    }
    for (let x = xm + 0.3; x < xm + TUN_MOD; x += 0.6) {
      for (const z of [-0.72, 0.72]) g.box(x - 0.13, x + 0.13, -0.27, -0.19, z - 0.3, z + 0.3, C('#7d7b76'), shEnv);
    }
  }
  return g.build();
}

// 灯光光晕（随速度拉长，可剔除站内部分）
export function buildGlows(points, w, h) {
  const n = points.length;
  const center = new Float32Array(n * 12), corner = new Float32Array(n * 8), idx = [];
  const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  points.forEach((p, i) => {
    for (let k = 0; k < 4; k++) {
      center.set([p[0], p[1], p[2]], (i * 4 + k) * 3);
      corner.set(cs[k], (i * 4 + k) * 2);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(center.slice(), 3));
  g.setAttribute('center', new THREE.BufferAttribute(center, 3));
  g.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

// ================= 车站 =================
export function trainDoorXs() {
  const xs = [];
  for (let i = 0; i < NCARS; i++) for (const d of DOORS) xs.push(carCenter(i) + d);
  return xs;
}

export function buildStation(sides) {
  // sides: {'-1': 'platform'|'wall', '1': ...}
  const base = new Geo(), accent = new Geo(), lights = new Geo(), signs = new Geo(), strips = new Geo(), ads = new Geo(), way = new Geo(), glass = new Geo(), floor = new Geo(), murals = new Geo();
  const planters = [];
  const HL = ST_HALF, PL = PLAT_HALF;
  const doorXs = trainDoorXs();
  const leaves = [];
  const zIn = {};
  const grey = C('#d7d9dc'), concrete = C('#8b8c8b'), darkC = C('#2d2f32'), alu = C('#b9c0c7'), white = C('#f2f3f4');
  for (const s of [-1, 1]) {
    const type = sides[s];
    const f = s < 0 ? '+z' : '-z';
    if (type === 'wall') {
      zIn[s] = 2.35;
      base.box(-HL, HL, -1.2, 5.6, s * 2.35, s * 2.6, concrete, shEnv);
      base.box(-HL, HL, -0.25, 0.7, s * 2.33, s * 2.35, C('#3a3c3f'));
      for (let x = -HL + 0.5; x < HL - 1; x += 2.0) accent.box(x + 0.03, x + 1.97, 0.7, 4.7, s * 2.31, s * 2.35, white, shEnv);
      base.box(-HL, HL, 4.7, 4.85, s * 2.3, s * 2.35, C('#9aa0a6'));
      [-50, -30, -10, 10, 30, 50].forEach((x) => {
        base.box(x - 2.1, x + 2.1, 1.75, 2.85, s * 2.29, s * 2.31, C('#1a1d22'));
        signs.quad(x, 2.3, s * 2.285, 4.0, 1.0, f, C('#fff'));
      });
      [-20, 20].forEach((x, k) => {
        lights.box(x - 1.45, x + 1.45, 1.45, 3.35, s * 2.295, s * 2.31, C('#ffffff'));
        ads.quad(x, 2.4, s * 2.29, 2.7, 1.8, f, C('#fff'), adUV(k * 2 + (s > 0 ? 1 : 0)));
      });
      // 主题壁画
      [-40, 0, 40].forEach((x) => {
        base.box(x - 6.15, x + 6.15, 0.85, 4.35, s * 2.29, s * 2.31, C('#2a2d31'));
        murals.quad(x, 2.6, s * 2.285, 12, 3.2, f, C('#fff'));
      });
    } else {
      zIn[s] = 1.62;
      const zb = 13.2;
      base.box(-PL, PL, -1.2, 1.1, s * 1.62, s * zb, (p, n) => (n.y > 0.5 ? grey : n.z * s < -0.5 ? C('#33363b') : C('#5d6066')), null);
      floor.add(UP, { x: 0, y: 1.102, z: s * (1.62 + zb) / 2, rx: -Math.PI / 2, sx: PL * 2, sy: zb - 1.62, uvs: [PL * 2 / 3.2, (zb - 1.62) / 3.2] }, C('#fff'));
      base.box(-PL, PL, 1.102, 1.108, s * 1.95, s * 2.25, C('#e2b100'));
      // 站台两端设备房
      for (const e of [-1, 1]) base.box(e * PL, e * HL, -1.2, 5.8, s * 1.62, s * zb, (p, n) => (n.x * e < -0.5 ? C('#c9cdd2') : concrete), shEnv);
      // 屏蔽门
      const holes = doorXs.map((x) => [x - 1.0, x + 1.0]);
      base.box(-PL + 1, PL - 1, 3.3, 3.86, s * 1.62, s * 1.92, (p, n) => (n.z * s < -0.5 ? C('#23272c') : C('#2e3238')), null);
      base.box(-PL + 1, PL - 1, 1.1, 1.18, s * 1.64, s * 1.76, alu);
      for (const [a, b] of spans(-PL + 1, PL - 1, holes)) {
        const np = Math.max(1, Math.round((b - a) / 1.6));
        for (let k = 0; k <= np; k++) {
          const x = a + (b - a) * k / np;
          base.box(x - 0.035, x + 0.035, 1.18, 3.3, s * 1.65, s * 1.75, alu);
        }
        glass.box(a, b, 1.18, 3.3, s * 1.695, s * 1.705, C('#b8cfe0'));
      }
      doorXs.forEach((x, k) => {
        base.box(x - 1.06, x - 1.0, 1.1, 3.3, s * 1.62, s * 1.8, C('#8e959c'));
        base.box(x + 1.0, x + 1.06, 1.1, 3.3, s * 1.62, s * 1.8, C('#8e959c'));
        lights.box(x - 0.1, x + 0.1, 3.36, 3.42, s * 1.617, s * 1.62, C('#ffb340'));
        lights.box(x - 0.1, x + 0.1, 3.36, 3.42, s * 1.92, s * 1.923, C('#ffb340'));
        leaves.push({ x, s });
        if (k % 2 === 0 && k + 1 < doorXs.length) {
          const xm = (x + doorXs[k + 1]) / 2;
          strips.quad(xm, 3.58, s * 1.615, 2.4, 0.3, f, C('#fff'));
          strips.quad(xm, 3.58, s * 1.925, 2.4, 0.3, s < 0 ? '-z' : '+z', C('#fff'));
        }
      });
      // 屏蔽门上方吊墙
      base.box(-PL, PL, 3.86, 5.8, s * 1.62, s * 2.1, (p, n) => (n.z * s < -0.5 ? C('#c4c8cd') : C('#e1e3e6')), shEnv);
      // 立柱
      for (let x = -52.5; x <= 52.6; x += 10.5) {
        accent.add(UC16, { x, y: 3.45, z: s * 7.4, sx: 0.45, sy: 4.7, sz: 0.45 }, white, shEnv);
        base.add(UC16, { x, y: 1.3, z: s * 7.4, sx: 0.47, sy: 0.4, sz: 0.47 }, C('#3b3f45'), shEnv);
        base.add(UC16, { x, y: 5.6, z: s * 7.4, sx: 0.5, sy: 0.2, sz: 0.5 }, alu, shEnv);
      }
      // 座椅
      for (let x = -47.25; x <= 47.3; x += 10.5) {
        base.box(x - 1.2, x + 1.2, 1.5, 1.56, s * 9.0, s * 9.5, alu, shEnv);
        base.box(x - 1.1, x + 1.1, 1.1, 1.5, s * 9.15, s * 9.35, C('#7a8189'), shEnv);
        base.box(x - 1.2, x + 1.2, 1.56, 2.0, s * 9.48, s * 9.55, alu, shEnv);
      }
      // 天花
      base.box(-PL, PL, 5.8, 6.0, s * 1.62, s * zb, C('#cfd2d6'), null);
      for (const z of [3.4, 5.6, 9.2, 11.4]) {
        lights.box(-PL + 1, PL - 1, 5.76, 5.8, s * (z - 0.1), s * (z + 0.1), C('#fffaf0'));
        base.box(-PL + 1, PL - 1, 5.74, 5.8, s * (z - 0.16), s * (z - 0.1), alu);
        base.box(-PL + 1, PL - 1, 5.74, 5.8, s * (z + 0.1), s * (z + 0.16), alu);
      }
      for (let x = -PL; x < PL; x += 1.2) base.box(x, x + 0.04, 5.78, 5.8, s * 2.1, s * zb, C('#b9bdc2'));
      // 后墙
      base.box(-PL, PL, 1.1, 6.0, s * zb, s * (zb + 0.25), concrete, shEnv);
      for (let x = -PL + 0.5; x < PL - 1; x += 2.4) accent.box(x + 0.03, x + 2.37, 1.1, 5.2, s * (zb - 0.03), s * zb, white, shEnv);
      [-45, -15, 15, 45].forEach((x) => {
        base.box(x - 2.1, x + 2.1, 2.05, 3.15, s * (zb - 0.05), s * (zb - 0.03), C('#1a1d22'));
        signs.quad(x, 2.6, s * (zb - 0.055), 4.0, 1.0, s < 0 ? '+z' : '-z', C('#fff'));
      });
      lights.box(-1.45, 1.45, 1.75, 3.65, s * (zb - 0.045), s * (zb - 0.03), C('#ffffff'));
      ads.quad(0, 2.7, s * (zb - 0.05), 2.7, 1.8, s < 0 ? '+z' : '-z', C('#fff'), adUV(s > 0 ? 4 : 5));
      [-30, 30].forEach((x) => {
        base.box(x - 6.15, x + 6.15, 1.35, 4.85, s * (zb - 0.04), s * (zb - 0.03), C('#2a2d31'));
        murals.quad(x, 3.1, s * (zb - 0.05), 12, 3.2, s < 0 ? '+z' : '-z', C('#fff'));
      });
      // 花箱位置
      for (let x = -57; x <= 57; x += 4.75) if (Math.abs(x) > 1.8) planters.push({ x, z: s * (zb - 0.6) });
      for (let x = -52.5; x <= 52.6; x += 10.5) { planters.push({ x, z: s * 6.15 }); planters.push({ x: x + 0.01, z: s * 8.65 }); }
      // 吊挂导向牌
      for (const x of [-36.75, -5.25, 26.25]) {
        base.box(x - 0.04, x + 0.04, 4.95, 5.8, s * 4.0 - 0.02, s * 4.0 + 0.02, alu);
        base.box(x - 0.06, x + 0.06, 4.28, 4.92, s * 2.35, s * 5.65, C('#20252c'));
        way.add(UP, { x: x + 0.065, y: 4.6, z: s * 4.0, ry: Math.PI / 2, sx: 3.2, sy: 0.6 }, C('#fff'));
        way.add(UP, { x: x - 0.065, y: 4.6, z: s * 4.0, ry: -Math.PI / 2, sx: 3.2, sy: 0.6 }, C('#fff'));
      }
    }
  }
  // 轨行区
  base.box(-HL, HL, -1.2, -0.27, -zIn[-1], zIn[1], C('#3d3e3f'), shEnv);
  base.box(-HL, HL, -0.272, -0.27, -0.15, 0.15, C('#1d1e20'));
  base.box(-HL, HL, 5.6, 6.0, -zIn[-1], zIn[1], C('#25282c'));
  for (let x = -HL; x < HL; x += 3) base.box(x, x + 0.2, 5.3, 5.6, -zIn[-1] + 0.1, zIn[1] - 0.1, C('#3a3e44'));
  // 接触网
  base.box(-HL, HL, 4.08, 4.16, -0.05, 0.05, C('#8a9097'));
  base.box(-HL, HL, 4.03, 4.08, -0.012, 0.012, C('#b07a3a'));
  for (let x = -HL + 3; x < HL; x += 8) base.box(x - 0.03, x + 0.03, 4.16, 5.3, -0.03, 0.03, C('#6d737a'));
  // 端墙（隧道口）
  const shape = new THREE.Shape();
  shape.moveTo(-14, -1.2); shape.lineTo(14, -1.2); shape.lineTo(14, 6.2); shape.lineTo(-14, 6.2); shape.lineTo(-14, -1.2);
  const hole = new THREE.Path();
  hole.absarc(0, 1.6, 2.75, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const sg = new THREE.ShapeGeometry(shape, 24);
  for (const e of [-1, 1]) {
    base.add(sg, { x: e * HL, ry: Math.PI / 2 }, C('#55585c'));
    // 出站信号机
    const zs = zIn[-1] > 2 ? -2.05 : (zIn[1] > 2 ? 2.05 : -1.9);
    base.box(e * HL - 4.2, e * HL - 4.0, 1.6, 2.6, zs - 0.12, zs + 0.12, C('#15171a'));
    lights.box(e * HL - 4.21, e * HL - 4.2, 2.3, 2.46, zs - 0.08, zs + 0.08, C('#22ff88'));
    lights.box(e * HL - 4.21, e * HL - 4.2, 1.95, 2.11, zs - 0.08, zs + 0.08, C('#3a0a0a'));
  }
  return {
    base: base.build(), accent: accent.build(), lights: lights.build(), signs: signs.build(), strips: strips.empty ? null : strips.build(),
    ads: ads.build(), way: way.empty ? null : way.build(), glass: glass.empty ? null : glass.build(), floor: floor.empty ? null : floor.build(), leaves,
    murals: murals.build(), planters, leafType: 'full',
  };
}

export function buildPsdLeaf() {
  const g = new Geo(), gl = new Geo();
  const alu = C('#aab2ba');
  g.box(-0.5, 0.5, 1.18, 1.3, -0.03, 0.03, alu);
  g.box(-0.5, 0.5, 3.2, 3.3, -0.03, 0.03, alu);
  g.box(-0.5, -0.45, 1.3, 3.2, -0.03, 0.03, alu);
  g.box(0.45, 0.5, 1.3, 3.2, -0.03, 0.03, C('#30343a'));
  g.box(-0.45, 0.45, 1.85, 1.95, -0.035, 0.035, C('#e04a3a'));
  gl.box(-0.45, 0.45, 1.3, 3.2, -0.006, 0.006, C('#b8cfe0'));
  return { g: g.build(), glass: gl.build() };
}

// ================= 地面段：高架桥 / U型槽 / 洞口 =================
export const VIA_MOD = 30;
export const OT_Z = -5.6;

function railsAt(g, x0, x1, z, step = 0.6) {
  const rail = (p, nn) => (nn.y > 0.5 ? C('#cfd3d8') : C('#6a6f75'));
  for (const zz of [z - 0.7175, z + 0.7175]) {
    g.box(x0, x1, -0.17, 0, zz - 0.036, zz + 0.036, rail);
    g.box(x0, x1, -0.2, -0.17, zz - 0.075, zz + 0.075, C('#55595e'));
  }
  for (let x = x0 + step / 2; x < x1; x += step) for (const zz of [z - 0.72, z + 0.72]) g.box(x - 0.13, x + 0.13, -0.27, -0.19, zz - 0.3, zz + 0.3, C('#8a8882'), shEnv);
}

export function buildViaduct(x0, n) {
  const g = new Geo(), walls = new Geo();
  const conc = C('#c4c2bb'), concD = C('#a6a49d'), cap = C('#dad8d1'), steel = C('#59616a'), cu = C('#b07a3a');
  for (let k = 0; k < n; k++) {
    const xm = x0 + k * VIA_MOD, x1 = xm + VIA_MOD;
    g.box(xm, x1, -0.45, -0.27, -8.2, 2.3, conc, shEnv);
    g.box(xm, x1, -2.5, -0.45, -6.9, 1.0, concD, shEnv);
    g.box(xm, x1, -0.27, 1.05, 2.05, 2.3, conc, shEnv);
    g.box(xm, x1, 1.05, 1.13, 2.0, 2.36, cap, shEnv);
    g.box(xm, x1, -0.27, 1.05, -8.2, -7.95, conc, shEnv);
    g.box(xm, x1, 1.05, 1.13, -8.26, -7.9, cap, shEnv);
    g.box(xm, x1, -0.27, 0.12, 1.55, 2.05, C('#9a9891'), shEnv);
    g.box(xm, x1, -0.27, 0.12, -7.95, -7.45, C('#9a9891'), shEnv);
    railsAt(g, xm, x1, OT_Z, 1.2);
    // 桥墩
    g.box(xm - 0.9, xm + 0.9, -60, -3.1, -4.4, -1.6, concD, shEnv);
    g.box(xm - 1.2, xm + 1.2, -3.1, -2.5, -6.2, 0.3, conc, shEnv);
    // 接触网
    for (const z of [0, OT_Z]) {
      g.box(xm, x1, 4.1, 4.13, z - 0.012, z + 0.012, cu);
      g.box(xm, x1, 5.15, 5.17, z - 0.01, z + 0.01, steel);
    }
    const xmast = xm + 15;
    g.box(xmast - 0.12, xmast + 0.12, 1.1, 6.6, 2.1, 2.3, steel);
    g.box(xmast - 0.12, xmast + 0.12, 1.1, 6.6, -8.15, -7.95, steel);
    g.box(xmast - 0.05, xmast + 0.05, 5.7, 5.8, -8.0, 2.2, steel);
    g.box(xmast - 0.03, xmast + 0.03, 6.4, 6.6, -8.0, 2.2, steel);
    for (const z of [0, OT_Z]) g.box(xmast - 0.02, xmast + 0.02, 4.13, 5.7, z - 0.02, z + 0.02, steel);
    // U型槽挡墙（由着色器按地面高度裁剪顶部）
    walls.box(xm, x1, -3, 9.5, 2.3, 3.6, conc, shEnv);
    walls.box(xm, x1, -3, 9.5, -9.0, -8.2, conc, shEnv);
  }
  return { g: g.build(), walls: walls.build() };
}

export function buildPortal() {
  const g = new Geo();
  const shape = new THREE.Shape();
  shape.moveTo(-8.5, -3); shape.lineTo(14.5, -3); shape.lineTo(14.5, 8.4); shape.lineTo(-8.5, 8.4); shape.lineTo(-8.5, -3);
  const h1 = new THREE.Path(); h1.absarc(0, 1.6, 2.78, 0, Math.PI * 2, true);
  const h2 = new THREE.Path(); h2.absarc(5.6, 1.6, 2.6, 0, Math.PI * 2, true);
  shape.holes.push(h1, h2);
  const sg = new THREE.ShapeGeometry(shape, 28);
  g.add(sg, { x: 0, ry: Math.PI / 2 }, C('#a9a7a0'));
  g.add(sg, { x: -0.8, ry: Math.PI / 2 }, C('#a9a7a0'));
  g.box(-1.0, 0.25, 8.4, 9.0, -14.8, 8.8, C('#cfcdc6'), shEnv);
  g.box(-0.9, 0.15, 7.7, 8.4, -14.6, 8.6, C('#b8b6af'), shEnv);
  g.box(-0.8, 0, -3, 8.4, -14.5, -8.5, C('#a9a7a0'), shEnv);
  g.box(-0.8, 0, -3, 8.4, 3.0, 8.5, C('#a9a7a0'), shEnv);
  // 洞口装饰线条
  g.add(new THREE.TorusGeometry(2.95, 0.16, 6, 36), { x: 0.12, y: 1.6, z: 0, ry: Math.PI / 2 }, C('#d6d4cd'));
  g.add(new THREE.TorusGeometry(2.78, 0.15, 6, 36), { x: 0.12, y: 1.6, z: OT_Z, ry: Math.PI / 2 }, C('#d6d4cd'));
  // 另一线隧道（暗）
  g.add(new THREE.CylinderGeometry(2.6, 2.6, 90, 20, 1, true), { x: -45, y: 1.6, z: OT_Z, rz: Math.PI / 2 }, C('#232426'));
  g.box(-90, -89.8, -1, 4.2, OT_Z - 2.6, OT_Z + 2.6, C('#050505'));
  railsAt(g, -60, 0, OT_Z);
  return g.build();
}

// ================= 高架车站 =================
export function buildHalfLeaf() {
  const g = new Geo(), gl = new Geo();
  const alu = C('#aab2ba');
  g.box(-0.5, 0.5, 1.12, 1.2, -0.03, 0.03, alu);
  g.box(-0.5, 0.5, 2.3, 2.4, -0.03, 0.03, alu);
  g.box(-0.5, -0.45, 1.2, 2.3, -0.03, 0.03, alu);
  g.box(0.45, 0.5, 1.2, 2.3, -0.03, 0.03, C('#30343a'));
  g.box(-0.45, 0.45, 1.68, 1.76, -0.035, 0.035, C('#e04a3a'));
  gl.box(-0.45, 0.45, 1.2, 2.3, -0.006, 0.006, C('#dbe8f2'));
  return { g: g.build(), glass: gl.build() };
}

export function buildElevStation(side) {
  const s = side === 'R' ? 1 : -1;
  const base = new Geo(), accent = new Geo(), lights = new Geo(), signs = new Geo(), ads = new Geo(), way = new Geo(), glass = new Geo(), floor = new Geo(), murals = new Geo();
  const planters = [], leaves = [];
  const HL = ST_HALF, PL = PLAT_HALF;
  const doorXs = trainDoorXs();
  const conc = C('#c4c2bb'), grey = C('#d7d9dc'), alu = C('#b9c0c7'), steel = C('#5c636c'), white = C('#f4f5f6');
  const zo = s > 0 ? OT_Z : -9.2;
  const slabs = s > 0 ? [[1.62, 7.6], [-7.22, -13.2]] : [[-1.62, -7.58]];
  const edges = s > 0 ? [{ z: 1.66, dir: 1, doors: true }, { z: -7.26, dir: -1, doors: false }] : [{ z: -1.66, dir: -1, doors: true }, { z: -7.54, dir: 1, doors: false }];
  const zMin = s > 0 ? -13.6 : -11.2, zMax = s > 0 ? 8.0 : 2.3;
  // 桥面与站房
  base.box(-HL, HL, -2.8, -0.27, zMin, zMax, conc, shEnv);
  base.box(-46, 46, -14, -2.8, zMin + 1.5, zMax - 1.5, C('#e6e3dc'), shEnv);
  base.box(-46.2, 46.2, -9.2, -5.4, zMin + 1.4, zMax - 1.4, C('#3d5468'), shEnv);
  base.box(-46.3, 46.3, -3.4, -2.8, zMin + 1.3, zMax - 1.3, C('#9aa3ab'), shEnv);
  for (let x = -42; x <= 42; x += 6) base.box(x - 0.12, x + 0.12, -9.2, -5.4, zMin + 1.3, zMax - 1.3, C('#d5d2cb'));
  for (const x of [-30, 0, 30]) base.box(x - 1.6, x + 1.6, -60, -14, zMin + 6, zMax - 6, C('#b3b1aa'), shEnv);
  railsAt(base, -HL, HL, zo);
  if (s < 0) {
    base.box(-HL, HL, -0.27, 1.05, 2.05, 2.3, conc, shEnv);
    base.box(-HL, HL, -0.27, 1.05, -11.2, -10.95, conc, shEnv);
  }
  for (const [a, b] of slabs) {
    const lo = Math.min(a, b), hi = Math.max(a, b), dirBack = Math.sign(b - a);
    base.box(-PL, PL, -0.27, 1.1, lo, hi, (p, n) => (n.y > 0.5 ? grey : C('#4f545a')), null);
    floor.add(UP, { x: 0, y: 1.102, z: (lo + hi) / 2, rx: -Math.PI / 2, sx: PL * 2, sy: hi - lo, uvs: [PL * 2 / 3.2, (hi - lo) / 3.2] }, C('#fff'));
    // 外侧玻璃栏板与竖向格栅
    if (!(s < 0)) {
      glass.box(-PL, PL, 1.1, 2.3, b - dirBack * 0.06, b - dirBack * 0.04, C('#cfe0ea'));
      base.box(-PL, PL, 2.3, 2.38, b - dirBack * 0.1, b, alu);
      for (let x = -PL; x <= PL; x += 1.6) base.box(x - 0.04, x + 0.04, 1.1, 7.9, b - dirBack * 0.5, b - dirBack * 0.1, C('#9fa7af'));
      for (let k = -4; k <= 4; k++) for (const d of [-3, 3]) planters.push({ x: 12 * k + d, z: b - dirBack * 0.75 });
      // 主题立牌
      for (const x of [-30, 30]) {
        base.box(x - 6.2, x + 6.2, 1.1, 4.8, b - dirBack * 1.75, b - dirBack * 1.65, C('#2a2d31'));
        murals.quad(x, 3.0, b - dirBack * 1.77, 12, 3.2, dirBack > 0 ? '-z' : '+z', C('#fff'));
      }
    } else {
      for (let x = -PL + 3; x < PL - 3; x += 4.6) if (Math.abs(x) > 2) planters.push({ x, z: (a + b) / 2 + 1.3 });
      for (const x of [-30, 30]) {
        base.box(x - 6.2, x + 6.2, 1.1, 4.8, (a + b) / 2 - 0.05, (a + b) / 2 + 0.05, C('#2a2d31'));
        murals.quad(x, 3.0, (a + b) / 2 + 0.06, 12, 3.2, '+z', C('#fff'));
        murals.quad(x, 3.0, (a + b) / 2 - 0.06, 12, 3.2, '-z', C('#fff'));
      }
    }
    // 立柱
    const zc = s < 0 ? (a + b) / 2 : b - dirBack * 0.9;
    for (let x = -54; x <= 54; x += 12) {
      accent.add(UC16, { x, y: 4.85, z: zc, sx: 0.32, sy: 7.5, sz: 0.32 }, white, shEnv);
      base.add(UC16, { x, y: 1.3, z: zc, sx: 0.36, sy: 0.4, sz: 0.36 }, C('#3b3f45'), shEnv);
    }
    // 座椅
    for (let x = -48; x <= 48; x += 12) {
      const zs = s < 0 ? (a + b) / 2 - 1.2 : b - dirBack * 2.4;
      base.box(x - 1.2, x + 1.2, 1.5, 1.56, zs - 0.25, zs + 0.25, alu, shEnv);
      base.box(x - 1.1, x + 1.1, 1.1, 1.5, zs - 0.1, zs + 0.1, C('#7a8189'), shEnv);
    }
  }
  // 站台边缘：半高安全门
  for (const E of edges) {
    const f = E.dir > 0 ? '-z' : '+z';
    base.box(-PL, PL, 1.102, 1.108, E.z + E.dir * 0.3, E.z + E.dir * 0.6, C('#e2b100'));
    const holes = E.doors ? doorXs.map((x) => [x - 1.0, x + 1.0]) : [];
    for (const [p0, p1] of spans(-PL + 1, PL - 1, holes)) {
      const np = Math.max(1, Math.round((p1 - p0) / 1.6));
      for (let k = 0; k <= np; k++) {
        const x = p0 + (p1 - p0) * k / np;
        base.box(x - 0.04, x + 0.04, 1.1, 2.45, E.z - 0.05, E.z + 0.05, alu);
      }
      glass.box(p0, p1, 1.2, 2.35, E.z - 0.006, E.z + 0.006, C('#dbe8f2'));
      base.box(p0, p1, 2.35, 2.45, E.z - 0.06, E.z + 0.06, alu);
    }
    if (E.doors) doorXs.forEach((x) => {
      base.box(x - 1.1, x - 1.0, 1.1, 2.6, E.z - 0.1, E.z + 0.1, C('#4a5058'));
      base.box(x + 1.0, x + 1.1, 1.1, 2.6, E.z - 0.1, E.z + 0.1, C('#4a5058'));
      lights.box(x - 1.09, x - 1.01, 2.5, 2.58, E.z - E.dir * 0.101, E.z - E.dir * 0.1, C('#ffb340'));
      leaves.push({ x, z: E.z - E.dir * 0.05 });
    });
    // 吊挂站名牌（面向轨道）
    for (let x = -55; x <= 56; x += 22) {
      const zz = E.z + E.dir * 1.2;
      base.box(x - 2.15, x + 2.15, 3.9, 5.0, zz - 0.06, zz + 0.06, C('#1a1d22'));
      signs.quad(x, 4.45, zz - E.dir * 0.065, 4.0, 1.0, f, C('#fff'));
      signs.quad(x, 4.45, zz + E.dir * 0.065, 4.0, 1.0, f === '-z' ? '+z' : '-z', C('#fff'));
      for (const dx of [-1.6, 1.6]) base.box(x + dx - 0.02, x + dx + 0.02, 5.0, 8.4, zz - 0.02, zz + 0.02, steel);
    }
  }
  // 雨棚（拱形）
  const zA = zMin - 1.2, zB = zMax + 1.2, N = 12;
  const yz = (z) => 8.2 + 2.0 * Math.sin(Math.PI * (z - zA) / (zB - zA));
  for (let i = 0; i < N; i++) {
    const z0 = zA + (zB - zA) * i / N, z1 = zA + (zB - zA) * (i + 1) / N;
    const y0 = yz(z0), y1 = yz(z1);
    const len = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(y1 - y0, z1 - z0);
    accent.add(UB, { x: 0, y: (y0 + y1) / 2, z: (z0 + z1) / 2, rx: -ang, sx: 2 * PL + 8, sy: 0.22, sz: len + 0.05 }, white, shEnv);
    if (i % 3 === 1) lights.add(UB, { x: 0, y: (y0 + y1) / 2 - 0.14, z: (z0 + z1) / 2, rx: -ang, sx: 2 * PL, sy: 0.04, sz: 0.3 }, C('#fffaf0'));
  }
  for (let x = -54; x <= 54; x += 12) {
    for (let i = 0; i < N; i++) {
      const z0 = zA + (zB - zA) * i / N, z1 = zA + (zB - zA) * (i + 1) / N;
      const y0 = yz(z0) - 0.35, y1 = yz(z1) - 0.35;
      base.add(UB, { x, y: (y0 + y1) / 2, z: (z0 + z1) / 2, rx: -Math.atan2(y1 - y0, z1 - z0), sx: 0.25, sy: 0.5, sz: Math.hypot(z1 - z0, y1 - y0) + 0.05 }, steel, shEnv);
    }
  }
  // 接触网
  for (const z of [0, zo]) {
    base.box(-HL, HL, 4.1, 4.13, z - 0.012, z + 0.012, C('#b07a3a'));
    for (let x = -60; x <= 60; x += 12) base.box(x - 0.02, x + 0.02, 4.13, yz(z) - 0.2, z - 0.02, z + 0.02, steel);
  }
  // 导向牌
  const ez = edges[0].z + edges[0].dir * 3.2;
  for (const x of [-36.75, -5.25, 26.25]) {
    base.box(x - 0.06, x + 0.06, 3.3, 3.95, ez - 1.6, ez + 1.6, C('#20252c'));
    way.add(UP, { x: x + 0.065, y: 3.62, z: ez, ry: Math.PI / 2, sx: 3.2, sy: 0.6 }, C('#fff'));
    way.add(UP, { x: x - 0.065, y: 3.62, z: ez, ry: -Math.PI / 2, sx: 3.2, sy: 0.6 }, C('#fff'));
  }
  return {
    base: base.build(), accent: accent.build(), lights: lights.build(), signs: signs.build(), strips: null, ads: ads.empty ? null : ads.build(),
    way: way.build(), glass: glass.build(), floor: floor.build(), murals: murals.build(), leaves, planters, leafType: 'half', elev: true,
  };
}

// ================= 花箱 =================
export function buildPlanterGeos() {
  const pot = new Geo(), leaf = new Geo();
  pot.box(-0.55, 0.55, 1.1, 1.62, -0.32, 0.32, C('#4a4f56'), shEnv);
  pot.box(-0.58, 0.58, 1.6, 1.66, -0.35, 0.35, C('#8c939b'), shEnv);
  const ico = new THREE.IcosahedronGeometry(1, 0);
  for (const [x, z, r] of [[-0.3, -0.08, 0.32], [0.05, 0.1, 0.36], [0.35, -0.05, 0.3], [-0.05, -0.12, 0.28]]) leaf.add(ico, { x, y: 1.78, z, sx: r, sy: r * 0.8, sz: r }, C('#3f8a3a'));
  const bloom = new THREE.IcosahedronGeometry(0.11, 0);
  return { pot: pot.build(), leaf: leaf.build(), bloom };
}

// ================= 城市布景（周期 P 的程序化城市） =================
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function buildTreeGeo() {
  const g = new Geo();
  g.add(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), { y: 1.6, sx: 0.22, sy: 3.2, sz: 0.22 }, C('#6b5240'));
  const ico = new THREE.IcosahedronGeometry(1, 0);
  g.add(ico, { y: 4.3, sx: 2.5, sy: 2.2, sz: 2.5 }, C('#ffffff'));
  g.add(ico, { x: 0.8, y: 5.4, z: 0.4, ry: 0.7, sx: 1.6, sy: 1.5, sz: 1.6 }, C('#f2f2f2'));
  return g.build();
}
export function buildCarGeo() {
  const g = new Geo();
  g.box(-2.2, 2.2, 0.3, 1.0, -0.9, 0.9, C('#ffffff'), shEnv);
  g.box(-1.15, 1.05, 1.46, 1.53, -0.84, 0.84, C('#ffffff'), shEnv);
  for (const z of [-0.85, 0.85]) {
    for (const x of [-1.14, -0.18, 1.04]) g.box(x - 0.04, x + 0.04, 1, 1.48, z - 0.02, z + 0.02, C('#f5f7fa'));
    g.box(2.2, 2.215, 0.68, 0.84, z * 0.6, z * 0.96, C('#fff6cb'));
    g.box(-2.215, -2.2, 0.68, 0.84, z * 0.6, z * 0.96, C('#ff3820'));
  }
  g.box(-1.15, 1.05, 1.0, 1.46, -0.84, 0.84, C('#2b3440'));
  for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) g.add(UC, { x, y: 0.32, z, rx: Math.PI / 2, sx: 0.32, sy: 0.2, sz: 0.32 }, C('#1a1a1a'));
  return g.build();
}
// 地标：河流、鱼塘、大学操场
export function buildRiver() {
  const g = new Geo();
  g.box(-70, 70, 0.02, 0.12, -1200, 1200, C('#4f7f9c'));
  g.box(-76, -70, 0, 0.6, -1200, 1200, C('#9a9a8e'));
  g.box(70, 76, 0, 0.6, -1200, 1200, C('#9a9a8e'));
  for (let z = -1150; z < 1150; z += 37) g.box(-60 + (((z * 7) % 100 + 100) % 100), -52 + (((z * 7) % 100 + 100) % 100), 0.121, 0.125, z, z + 1.2, C('#8fb3c8'));
  return g.build();
}
export function buildPonds(seed) {
  const g = new Geo(), r = rng(seed);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = -150 + i * 78 + r() * 6, z = side * (73 + j * 70 + r() * 8);
    const w = 62 + r() * 8, d = 54 + r() * 8;
    g.box(x - w / 2 - 3, x + w / 2 + 3, 0, 0.35, z - d / 2 - 3, z + d / 2 + 3, C('#8c9a5c'));
    g.box(x - w / 2, x + w / 2, 0.02, 0.38, z - d / 2, z + d / 2, C(r() < 0.5 ? '#5f8b8a' : '#6b9480'));
    for (let k = 0; k < 6; k++) g.add(new THREE.IcosahedronGeometry(1, 0), { x: x - w / 2 - 1.5, y: 2.2, z: z - d / 2 + k * d / 5, sx: 1.8, sy: 1.6, sz: 1.8 }, C('#5b8f4a'));
  }
  return g.build();
}
export function buildCampus() {
  const g = new Geo();
  // 操场（跑道 + 球场）
  g.box(-70, 70, 0, 0.08, 52, 140, C('#b9483c'));
  g.box(-52, 52, 0, 0.1, 64, 128, C('#4e9a4a'));
  for (let k = 1; k < 6; k++) g.box(-70 + k * 0.0, 70, 0.081, 0.085, 52 + k * 2, 52 + k * 2 + 0.1, C('#f1e9e2'));
  g.box(-0.1, 0.1, 0.101, 0.105, 64, 128, C('#ffffff'));
  // 教学楼（红砖 + 白窗带）
  const brick = C('#b5674e');
  for (const [x, z, w, d, h] of [[-120, 60, 60, 22, 22], [110, 70, 50, 24, 26], [-40, 190, 90, 26, 30], [90, 200, 50, 30, 40], [-160, -70, 70, 26, 24], [40, -80, 90, 24, 20]]) {
    g.box(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, brick, shEnv);
    for (let y = 3; y < h - 2; y += 3.6) g.box(x - w / 2 - 0.05, x + w / 2 + 0.05, y, y + 1.4, z - d / 2 - 0.05, z + d / 2 + 0.05, C('#e9edf0'));
    g.box(x - w / 2 - 0.3, x + w / 2 + 0.3, h, h + 0.6, z - d / 2 - 0.3, z + d / 2 + 0.3, C('#e9e5de'));
  }
  return g.build();
}
