// 画布贴图：站名牌、车内LCD、LED走字屏、广告、隧道/地面纹理
import * as THREE from 'three';

export const LINE = '#1650a8';
export const LINE_DEEP = '#0c3478';
export const CN = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Source Han Sans SC",sans-serif';
export const EN = 'Bahnschrift,"DIN Alternate","Segoe UI","Helvetica Neue",Arial,sans-serif';

export const XFER = {
  GZ7: { t: '广州7号线', s: '7', c: '#86b81b' },
  GF: { t: '广佛线', s: 'GF', c: '#b5c900' },
  L2: { t: '2号线', s: '2', c: '#e0344a' },
  HSR: { t: '高铁', s: '铁', c: '#4a5668' },
  IC: { t: '城际', s: '城', c: '#7a6a5a' },
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function toTex(c, repeat = false, aniso = 4) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function fit(ctx, text, maxW, weight, size, family) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 8) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function noise(ctx, w, h, n, a, light = false) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
function badge(ctx, x, y, s) {
  // 线路徽标：圆角方块 + 数字3
  rr(ctx, x, y, s, s, s * 0.22);
  ctx.fillStyle = '#fff';
  ctx.fill();
  rr(ctx, x + s * 0.07, y + s * 0.07, s * 0.86, s * 0.86, s * 0.17);
  ctx.fillStyle = LINE;
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${s * 0.72}px ${EN}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('3', x + s / 2, y + s * 0.54);
  ctx.textAlign = 'left';
}

// ---------- 站名牌（墙面大牌 4:1） ----------
export function drawSign(c, st) {
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#174a9c');
  g.addColorStop(1, '#0d3479');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, W, H * 0.04);
  ctx.fillStyle = '#e8eef8';
  ctx.fillRect(0, H * 0.94, W, H * 0.06);
  badge(ctx, H * 0.16, H * 0.2, H * 0.6);
  const x0 = H * 0.95;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  fit(ctx, st.zh, W - x0 - 40, 700, H * 0.42, CN);
  ctx.fillText(st.zh, x0, H * 0.56);
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  fit(ctx, st.en, W - x0 - 40, 500, H * 0.17, EN);
  ctx.fillText(st.en, x0, H * 0.82);
}
// ---------- 屏蔽门顶部窄条（8:1） ----------
export function drawStrip(c, st) {
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  ctx.fillStyle = '#0f3d86';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  ctx.fillRect(0, 0, W, 3);
  badge(ctx, H * 0.15, H * 0.15, H * 0.7);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  const s = fit(ctx, st.zh, W * 0.42, 700, H * 0.58, CN);
  ctx.fillText(st.zh, H * 1.05, H * 0.54);
  const wz = ctx.measureText(st.zh).width;
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  fit(ctx, st.en, W - H * 1.05 - wz - 60, 500, H * 0.32, EN);
  ctx.fillText(st.en, H * 1.05 + wz + 28, H * 0.56);
  void s;
}

// ---------- 导向牌 ----------
export function makeWayfinding() {
  const c = canvas(1024, 192);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#20252c';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.fillRect(0, 0, 1024, 6);
  // 出口
  ctx.fillStyle = '#ffcc1a';
  rr(ctx, 26, 36, 120, 120, 14); ctx.fill();
  ctx.fillStyle = '#20252c';
  ctx.beginPath();
  ctx.moveTo(86, 54); ctx.lineTo(126, 100); ctx.lineTo(100, 100); ctx.lineTo(100, 140);
  ctx.lineTo(72, 140); ctx.lineTo(72, 100); ctx.lineTo(46, 100); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffcc1a';
  ctx.font = `700 64px ${CN}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText('出口', 168, 104);
  ctx.font = `500 34px ${EN}`;
  ctx.fillText('Exit', 170, 148);
  // 分隔
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(400, 30, 3, 132);
  // 方向
  badge(ctx, 432, 48, 96);
  ctx.fillStyle = '#fff';
  ctx.font = `700 54px ${CN}`;
  ctx.fillText('往 佛山大学', 552, 100);
  ctx.font = `500 30px ${EN}`;
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.fillText('To Foshan University', 554, 144);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(1000, 96); ctx.lineTo(950, 56); ctx.lineTo(950, 80); ctx.lineTo(900, 80);
  ctx.lineTo(900, 112); ctx.lineTo(950, 112); ctx.lineTo(950, 136); ctx.closePath(); ctx.fill();
  return toTex(c);
}

// ---------- 广告/公益海报图集（2列×3行，每格 3:2） ----------
export const AD_CELLS = 6;
export function adUV(i) {
  const col = i % 2, row = Math.floor(i / 2) % 3;
  return [col * 0.5, 1 - (row + 1) / 3, col * 0.5 + 0.5, 1 - row / 3];
}
export function makeAds() {
  const c = canvas(1024, 1023);
  const ctx = c.getContext('2d');
  const W = 512, H = 341;
  const cells = [
    (x, y) => { // 功夫之城
      const g = ctx.createLinearGradient(x, y, x + W, y + H);
      g.addColorStop(0, '#b3121f'); g.addColorStop(1, '#5d0710');
      ctx.fillStyle = g; ctx.fillRect(x, y, W, H);
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = `rgba(255,200,60,${0.15 + i * 0.08})`;
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(x + 390, y + 170, 30 + i * 22, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#ffd24a'; ctx.font = `800 70px ${CN}`; ctx.fillText('功夫之城', x + 34, y + 140);
      ctx.fillStyle = '#fff'; ctx.font = `500 30px ${CN}`; ctx.fillText('醒狮 · 粤剧 · 陶艺', x + 38, y + 196);
      ctx.font = `500 22px ${EN}`; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText('CITY OF KUNG FU', x + 38, y + 290);
    },
    (x, y) => { // 文明乘车
      ctx.fillStyle = '#eaf1fb'; ctx.fillRect(x, y, W, H);
      ctx.fillStyle = LINE; ctx.fillRect(x, y, W, 70);
      ctx.fillStyle = '#fff'; ctx.font = `700 34px ${CN}`; ctx.fillText('文明乘车', x + 30, y + 48);
      ctx.fillStyle = '#0c2d66'; ctx.font = `800 58px ${CN}`; ctx.fillText('先下后上', x + 30, y + 160);
      ctx.font = `700 46px ${CN}`; ctx.fillText('有序排队', x + 30, y + 230);
      ctx.font = `500 22px ${EN}`; ctx.fillStyle = '#4a5f80'; ctx.fillText('Let passengers off first', x + 32, y + 300);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(22,80,168,${0.25 + i * 0.25})`; ctx.beginPath(); ctx.arc(x + 400 + i * 30, y + 200, 22, 0, Math.PI * 2); ctx.fill(); }
    },
    (x, y) => { // 美食
      const g = ctx.createLinearGradient(x, y, x, y + H);
      g.addColorStop(0, '#ff9a3c'); g.addColorStop(1, '#e8541b');
      ctx.fillStyle = g; ctx.fillRect(x, y, W, H);
      ctx.fillStyle = '#fff6e8'; ctx.beginPath(); ctx.ellipse(x + 380, y + 210, 100, 40, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 6;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 340 + i * 40, y + 170); ctx.bezierCurveTo(x + 320 + i * 40, y + 130, x + 360 + i * 40, y + 110, x + 340 + i * 40, y + 70); ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.font = `800 60px ${CN}`; ctx.fillText('寻味顺德', x + 32, y + 130);
      ctx.font = `500 28px ${CN}`; ctx.fillText('双皮奶 · 鱼生 · 煲仔饭', x + 34, y + 186);
      ctx.font = `500 22px ${EN}`; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText('A TASTE OF SHUNDE', x + 34, y + 296);
    },
    (x, y) => { // 请勿倚靠车门
      ctx.fillStyle = '#ffd400'; ctx.fillRect(x, y, W, H);
      ctx.fillStyle = '#1b1b1b';
      ctx.beginPath(); ctx.moveTo(x + 400, y + 60); ctx.lineTo(x + 480, y + 200); ctx.lineTo(x + 320, y + 200); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd400'; ctx.font = `900 90px ${EN}`; ctx.fillText('!', x + 386, y + 190);
      ctx.fillStyle = '#1b1b1b'; ctx.font = `800 52px ${CN}`; ctx.fillText('请勿倚靠', x + 30, y + 120);
      ctx.fillText('车门', x + 30, y + 182);
      ctx.font = `600 24px ${EN}`; ctx.fillText('Do not lean on the doors', x + 32, y + 290);
    },
    (x, y) => { // 岭南水乡
      const g = ctx.createLinearGradient(x, y, x, y + H);
      g.addColorStop(0, '#0f8a8a'); g.addColorStop(1, '#064a5a');
      ctx.fillStyle = g; ctx.fillRect(x, y, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 4;
      for (let j = 0; j < 5; j++) { ctx.beginPath(); for (let i = 0; i <= 20; i++) { const px = x + 250 + i * 13, py = y + 210 + j * 22 + Math.sin(i * 0.9 + j) * 6; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.font = `800 58px ${CN}`; ctx.fillText('岭南水乡', x + 32, y + 120);
      ctx.font = `500 28px ${CN}`; ctx.fillText('周末，坐地铁出发', x + 34, y + 176);
      ctx.font = `500 22px ${EN}`; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('WEEKEND BY METRO', x + 34, y + 296);
    },
    (x, y) => { // 让座
      ctx.fillStyle = '#e9f6ee'; ctx.fillRect(x, y, W, H);
      ctx.fillStyle = '#1f9d55'; ctx.beginPath(); ctx.arc(x + 410, y + 170, 80, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.moveTo(x + 410, y + 215); ctx.bezierCurveTo(x + 330, y + 160, x + 370, y + 110, x + 410, y + 145);
      ctx.bezierCurveTo(x + 450, y + 110, x + 490, y + 160, x + 410, y + 215); ctx.fill();
      ctx.fillStyle = '#126b39'; ctx.font = `800 56px ${CN}`; ctx.fillText('主动让座', x + 30, y + 130);
      ctx.font = `600 32px ${CN}`; ctx.fillText('让爱同行', x + 32, y + 186);
      ctx.font = `500 22px ${EN}`; ctx.fillStyle = '#3d7a57'; ctx.fillText('Offer your seat', x + 32, y + 296);
    },
  ];
  cells.forEach((f, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(col * W, row * H, W, H); ctx.clip();
    ctx.textBaseline = 'alphabetic';
    f(col * W, row * H);
    ctx.restore();
  });
  return toTex(c);
}

// ---------- 隧道管片纹理（v方向 = 隧道轴向 12m，8环） ----------
export function makeTunnelTex() {
  const W = 256, H = 512;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7a7a76';
  ctx.fillRect(0, 0, W, H);
  noise(ctx, W, H, 9000, 0.16);
  noise(ctx, W, H, 4000, 0.08, true);
  const ring = H / 8;
  for (let r = 0; r < 8; r++) {
    const y = r * ring;
    // 管片纵缝（错缝拼装）
    const off = (r % 2) * (W / 12);
    for (let k = 0; k < 6; k++) {
      const x = (off + k * W / 6) % W;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(x, y, 2, ring);
      // 螺栓孔
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(x - 7, y + ring * 0.3, 5, 4);
      ctx.fillRect(x + 4, y + ring * 0.7, 5, 4);
    }
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(0, y + 3, W, 2);
  }
  // 底部潮湿污渍（u≈0.75 为底部）
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0.6, 'rgba(30,25,20,0)');
  g.addColorStop(0.75, 'rgba(30,25,20,.35)');
  g.addColorStop(0.9, 'rgba(30,25,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const t = toTex(c, true, 8);
  return t;
}

// ---------- 站台地砖 ----------
export function makeFloorTex() {
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c9ccd0';
  ctx.fillRect(0, 0, S, S);
  noise(ctx, S, S, 16000, 0.12);
  noise(ctx, S, S, 6000, 0.25, true);
  const n = 4, t = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    ctx.fillStyle = `rgba(${(i + j) % 2 ? 255 : 0},${(i + j) % 2 ? 255 : 0},${(i + j) % 2 ? 255 : 0},0.04)`;
    ctx.fillRect(i * t, j * t, t, t);
  }
  ctx.fillStyle = 'rgba(60,64,70,.55)';
  for (let i = 0; i <= n; i++) { ctx.fillRect(i * t - 1, 0, 2, S); ctx.fillRect(0, i * t - 1, S, 2); }
  return toTex(c, true, 8);
}

// ---------- 车厢地板 ----------
export function makeCarFloorTex() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7c8591';
  ctx.fillRect(0, 0, S, S);
  noise(ctx, S, S, 5000, 0.18);
  noise(ctx, S, S, 2500, 0.2, true);
  return toTex(c, true, 8);
}

// ---------- 光晕 ----------
export function makeGlowTex() {
  const S = 128;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, 'rgba(255,240,210,.85)');
  g.addColorStop(0.35, 'rgba(255,220,170,.25)');
  g.addColorStop(1, 'rgba(255,200,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- LED 点阵走字 ----------
export class LedBoard {
  constructor(panelAspect = 5) {
    this.H = 64;
    this.aspect = panelAspect;
    this.c = canvas(2048, this.H);
    this.tex = toTex(this.c, true, 4);
    this.tex.wrapT = THREE.ClampToEdgeWrapping;
    this.set('欢迎乘坐3号线  Welcome aboard Line 3');
  }
  set(text) {
    const ctx = this.c.getContext('2d');
    const H = this.H;
    ctx.font = `700 ${H * 0.72}px ${CN}`;
    const view = H * this.aspect;
    const w = Math.ceil(ctx.measureText(text).width + view * 0.6);
    const W = Math.min(4096, Math.max(Math.ceil(view), w));
    if (this.c.width !== W) {
      this.c.width = W;
      this.tex.dispose();
      this.tex.image = this.c;
    }
    ctx.fillStyle = '#120402';
    ctx.fillRect(0, 0, W, H);
    ctx.font = `700 ${H * 0.72}px ${CN}`;
    ctx.fillStyle = '#ff7a1a';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,90,0,.9)';
    ctx.shadowBlur = 6;
    ctx.fillText(text, view * 0.3, H * 0.54);
    ctx.shadowBlur = 0;
    // 点阵遮罩
    ctx.fillStyle = 'rgba(18,4,2,.82)';
    const p = 4;
    for (let x = 0; x < W; x += p) ctx.fillRect(x, 0, 1.4, H);
    for (let y = 0; y < H; y += p) ctx.fillRect(0, y, W, 1.4);
    this.tex.repeat.set(view / W, 1);
    this.tex.needsUpdate = true;
    this.scroll = 0;
    this.W = W;
  }
  update(dt) {
    this.scroll += dt * 90 / this.W;
    this.tex.offset.x = this.scroll % 1;
  }
}

// ---------- 车门上方 LCD 动态地图 ----------
export function drawPIDS(c, S, panelSide) {
  // S: {stations, cur, next, phase:'run'|'arrive'|'dwell'|'idle', blink, doorSide:'L'|'R'|'B'}
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1424');
  bg.addColorStop(1, '#050a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // 顶栏
  ctx.fillStyle = LINE;
  ctx.fillRect(0, 0, W, 40);
  badge(ctx, 8, 5, 30);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.font = `700 22px ${CN}`;
  ctx.fillText('开往 佛山大学', 48, 21);
  ctx.font = `500 16px ${EN}`;
  ctx.fillText('To Foshan University', 205, 22);
  const sts = S.stations;
  const moving = S.phase === 'run' || S.phase === 'arrive';
  const target = moving ? S.next : S.cur;
  const st = sts[target];
  const label = S.phase === 'run' ? ['下一站', 'Next'] : (S.phase === 'arrive' ? ['即将到达', 'Arriving'] : ['本站', 'This stop']);
  ctx.textAlign = 'right';
  ctx.font = `600 18px ${CN}`;
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  const now = new Date();
  ctx.fillText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, W - 12, 21);
  ctx.textAlign = 'left';

  // 左侧：站名
  ctx.fillStyle = S.phase === 'run' ? '#7fb2ff' : '#ffb340';
  ctx.font = `700 22px ${CN}`;
  ctx.fillText(label[0], 16, 70);
  ctx.font = `500 15px ${EN}`;
  ctx.fillText(label[1], 16 + ctx.measureText(label[0]).width * 0 + 96, 71);
  ctx.fillStyle = '#fff';
  fit(ctx, st.zh, 330, 800, 54, CN);
  ctx.fillText(st.zh, 14, 118);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  fit(ctx, st.en, 330, 500, 19, EN);
  ctx.fillText(st.en, 16, 156);

  // 右侧：开门提示
  const ds = S.doorSide;
  const thisSide = ds === 'B' || ds === panelSide;
  const bx = 820;
  if (S.phase !== 'idle') {
    ctx.fillStyle = thisSide ? 'rgba(40,200,110,.16)' : 'rgba(255,80,80,.12)';
    rr(ctx, bx - 6, 52, 196, 120, 12);
    ctx.fill();
    const on = thisSide && (S.phase !== 'run' || S.blink);
    // 门图标
    const col = thisSide ? (on ? '#3be38a' : '#1f7a4c') : '#ff6b6b';
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.strokeRect(bx + 14, 64, 26, 52);
    ctx.strokeRect(bx + 44, 64, 26, 52);
    ctx.fillStyle = col;
    if (thisSide) {
      ctx.beginPath(); ctx.moveTo(bx + 2, 90); ctx.lineTo(bx + 10, 82); ctx.lineTo(bx + 10, 98); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + 82, 90); ctx.lineTo(bx + 74, 82); ctx.lineTo(bx + 74, 98); ctx.fill();
    } else {
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bx + 8, 66); ctx.lineTo(bx + 76, 114); ctx.stroke();
    }
    ctx.font = `700 24px ${CN}`;
    ctx.fillText(thisSide ? '本侧开门' : '对侧开门', bx + 90, 86);
    ctx.font = `500 15px ${EN}`;
    ctx.fillText(thisSide ? 'Doors open' : 'Opposite side', bx + 92, 112);
    ctx.fillText(thisSide ? 'this side' : 'doors open', bx + 92, 132);
  }

  // 中部：线路条（显示附近站）
  const x0 = 370, x1 = 790, y = 120;
  const span = 6;
  let a = Math.max(0, target - 2);
  let b = Math.min(sts.length - 1, a + span);
  a = Math.max(0, b - span);
  const n = b - a;
  const pos = (i) => x0 + (i - a) * (x1 - x0) / n;
  ctx.lineCap = 'round';
  // 已过
  ctx.strokeStyle = '#3a4352'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(pos(a), y); ctx.lineTo(pos(Math.min(b, Math.max(a, S.cur))), y); ctx.stroke();
  ctx.strokeStyle = '#2f7bff';
  ctx.beginPath(); ctx.moveTo(pos(Math.min(b, Math.max(a, S.cur))), y); ctx.lineTo(pos(b), y); ctx.stroke();
  if (a > 0) { ctx.fillStyle = '#3a4352'; ctx.font = `600 18px ${EN}`; ctx.fillText('···', x0 - 34, y + 2); }
  if (b < sts.length - 1) { ctx.fillStyle = '#2f7bff'; ctx.font = `600 18px ${EN}`; ctx.fillText('···', x1 + 14, y + 2); }
  ctx.textAlign = 'center';
  for (let i = a; i <= b; i++) {
    const px = pos(i);
    const passed = i < S.cur || (i === S.cur && moving);
    const isT = i === target;
    ctx.beginPath();
    ctx.arc(px, y, isT ? 11 : 8, 0, Math.PI * 2);
    if (isT) {
      ctx.fillStyle = S.blink ? '#ff4d4d' : '#ffb340';
      ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    } else {
      ctx.fillStyle = passed ? '#5a6474' : '#fff';
      ctx.fill();
      ctx.strokeStyle = passed ? '#3a4352' : '#2f7bff'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.fillStyle = isT ? '#ffd27a' : (passed ? '#7d8796' : '#e8eefc');
    const name = sts[i].zh;
    ctx.font = `${isT ? 700 : 500} ${name.length > 4 ? 15 : 18}px ${CN}`;
    ctx.fillText(name, px, y - (i % 2 ? 26 : 52), 95);
    if (sts[i].x.length) {
      let bxp = px - (sts[i].x.length * 22) / 2 + 11;
      for (const k of sts[i].x) {
        const xf = XFER[k];
        ctx.fillStyle = xf.c;
        rr(ctx, bxp - 10, y + 18, 20, 20, 5); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${xf.s.length > 1 ? 10 : 13}px ${CN}`;
        ctx.fillText(xf.s, bxp, y + 29);
        bxp += 22;
      }
    }
  }
  ctx.textAlign = 'left';
  // 底部换乘提示
  if (st.x.length) {
    ctx.font = `600 16px ${CN}`;
    ctx.fillStyle = '#ffd27a';
    ctx.fillText('可换乘 ' + st.x.map((k) => XFER[k].t).join(' / '), 16, 196);
  }
  // 屏幕玻璃高光
  const gl = ctx.createLinearGradient(0, 0, W, H);
  gl.addColorStop(0, 'rgba(255,255,255,.06)');
  gl.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, W, H);
}

// ---------- 车头目的地屏 ----------
export function makeDestLED() {
  const c = canvas(512, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#100402';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#ff8a1e';
  ctx.textBaseline = 'middle';
  ctx.font = `800 44px ${EN}`;
  ctx.fillText('3', 18, 34);
  ctx.font = `700 38px ${CN}`;
  ctx.fillText('佛山大学', 70, 34);
  ctx.font = `600 22px ${EN}`;
  ctx.fillText('Foshan University', 240, 36);
  ctx.fillStyle = 'rgba(16,4,2,.8)';
  for (let x = 0; x < 512; x += 4) ctx.fillRect(x, 0, 1.3, 64);
  for (let y = 0; y < 64; y += 4) ctx.fillRect(0, y, 512, 1.3);
  return toTex(c);
}

// ---------- 站台候车信息屏 ----------
export function drawPlatformPIDS(c, mins, arriving) {
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  ctx.fillStyle = '#04070d';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = LINE;
  ctx.fillRect(0, 0, W, 54);
  badge(ctx, 10, 7, 40);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.font = `700 28px ${CN}`;
  ctx.fillText('往 佛山大学方向', 62, 28);
  ctx.font = `500 18px ${EN}`;
  ctx.textAlign = 'right';
  ctx.fillText('Platform 1', W - 14, 28);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.font = `500 22px ${CN}`;
  ctx.fillText('本次列车', 22, 96);
  ctx.fillText('Next train', 22, 124);
  ctx.fillStyle = arriving ? '#ffb340' : '#3be38a';
  ctx.font = `800 64px ${CN}`;
  ctx.fillText(arriving ? '列车进站' : `${mins} 分钟`, 22, 196);
  ctx.font = `600 24px ${EN}`;
  ctx.fillText(arriving ? 'Train arriving' : `${mins} min`, 24, 248);
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.font = `500 18px ${CN}`;
  ctx.textAlign = 'right';
  ctx.fillText('终点 佛山大学 · 6节编组', W - 18, 250);
  ctx.textAlign = 'left';
}

// ---------- 驾驶台屏 ----------
export function drawCabScreen(c, kmh, nextName, dist) {
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  ctx.fillStyle = '#03101a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f3a4d'; ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = '#39e6ff';
  ctx.textBaseline = 'middle';
  ctx.font = `700 56px ${EN}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(kmh)), 138, 62);
  ctx.textAlign = 'left';
  ctx.font = `500 16px ${EN}`;
  ctx.fillText('km/h', 144, 76);
  // 速度条
  ctx.fillStyle = '#0d2836';
  ctx.fillRect(14, 100, W - 28, 10);
  ctx.fillStyle = kmh > 75 ? '#ffb340' : '#39e6ff';
  ctx.fillRect(14, 100, (W - 28) * Math.min(1, kmh / 90), 10);
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(14 + (W - 28) * 80 / 90, 96, 3, 18);
  ctx.fillStyle = '#9fd9e6';
  ctx.font = `600 16px ${CN}`;
  ctx.fillText((dist >= 0 ? '前方 ' : '本站 ') + nextName, 14, 22, 158);
  ctx.textAlign = 'right';
  ctx.font = `600 16px ${EN}`;
  ctx.fillText(dist >= 0 ? `${Math.round(dist)} m` : '--', W - 12, 22);
  ctx.textAlign = 'left';
}

// ================= 站台主题壁画 =================
export const THEMES = {
  1: ['campus', '书香 · 启程'], 2: ['harbour', '欢乐 · 海岸'], 3: ['school', '学而不已'], 4: ['opera', '粤韵悠扬'], 5: ['music', '乐动东乐'],
  6: ['clock', '钟楼时光'], 7: ['city', '城市脉动'], 8: ['health', '健康 · 守护'], 9: ['lychee', '荔枝红了'], 10: ['cake', '伦教糕 · 晶莹如玉'],
  11: ['ponds', '桑基鱼塘'], 12: ['park', '绿意盎然'], 13: ['lingnan', '岭南印象'], 14: ['rail', '城际相连'], 15: ['expo', '会展之城'],
  16: ['lion', '醒狮腾跃'], 17: ['papercut', '剪纸 · 吉祥'], 18: ['river', '水韵东平'], 19: ['river', '湾华水岸'], 20: ['art', '艺术之园'],
  21: ['city', '季华大道'], 22: ['lingnan', '古镇安澜'], 23: ['osmanthus', '桂花飘香'], 24: ['lion', '醒狮贺岁'], 25: ['dragon', '龙舟漂移'],
  26: ['park', '中山公园'], 27: ['papercut', '敦厚传家'], 28: ['rail', '站城相融'], 29: ['city', '联通四方'], 30: ['lingnan', '孝德传承'],
  31: ['ceramic', '陶韵千年'], 32: ['hsr', '高铁时代'], 33: ['city', '兴业之路'], 34: ['tech', '科技之光'], 35: ['love', '博爱之心'],
  36: ['campus', '大学城'], 37: ['campus', '学海无涯'],
};
// 花卉主题：颜色（null 为无花箱）
export const FLOWERS = {
  park: ['#ff5c8a', '#ffd23f', '#ff8c42', '#ffffff', '#c86bfa'], osmanthus: ['#ffc83d', '#ffb21a', '#ffd86b'], lychee: ['#e8343c', '#ff5a4f', '#ffffff'],
  art: ['#ff9ec4', '#ffffff', '#ff6fa5'], health: ['#ffffff', '#9be38a', '#ffe680'], harbour: ['#ff5c8a', '#3fc1ff', '#ffd23f'], campus: ['#ffd23f', '#ffffff', '#ff8c42'],
  cake: ['#ffffff', '#ffe9b0'], ponds: ['#ff9ec4', '#ffffff'], lingnan: ['#e8343c', '#ffd23f'], river: ['#3fc1ff', '#ffffff'], dragon: ['#e8343c', '#ffd23f'],
};
export const FLOWER_DENSE = { park: 1, osmanthus: 1, lychee: 1, art: 1, harbour: 1 };

function stars(ctx, W, H, n, col, r0 = 2, r1 = 6, seed = 1) {
  let a = seed;
  const R = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < n; i++) { ctx.fillStyle = col; ctx.globalAlpha = 0.2 + R() * 0.6; ctx.beginPath(); ctx.arc(R() * W, R() * H, r0 + R() * (r1 - r0), 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function bgGrad(ctx, W, H, a, b, dir = 0) {
  const g = dir ? ctx.createLinearGradient(0, 0, W, 0) : ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function petal(ctx, x, y, r, n, col, core) {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, r * 0.32, a, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
}
function roofLingnan(ctx, x, y, w, h, col) {
  // 镬耳墙 + 坡屋顶
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + w / 2, y - h * 0.35); ctx.lineTo(x + w + 10, y); ctx.fill();
  for (const ex of [x - 6, x + w - 24]) {
    ctx.beginPath(); ctx.moveTo(ex, y + 10); ctx.quadraticCurveTo(ex + 15, y - h * 0.9, ex + 30, y + 10); ctx.fill();
  }
}
function lionHead(ctx, x, y, r, c1, c2) {
  ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x, y - r * 0.55, r * 0.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff'; for (const dx of [-0.38, 0.38]) { ctx.beginPath(); ctx.arc(x + dx * r, y - r * 0.12, r * 0.22, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#111'; for (const dx of [-0.38, 0.38]) { ctx.beginPath(); ctx.arc(x + dx * r, y - r * 0.1, r * 0.1, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.45, r * 0.55, r * 0.22, 0, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = c2; ctx.lineWidth = r * 0.08;
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + i * 0.1); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25); ctx.stroke(); }
}
function trainSide(ctx, x, y, w, h, body, stripe, nose = 'round') {
  ctx.fillStyle = body;
  rr(ctx, x, y, w, h, h * 0.3); ctx.fill();
  if (nose === 'hsr') { ctx.beginPath(); ctx.moveTo(x + w - 10, y); ctx.quadraticCurveTo(x + w + h * 2.2, y + h * 0.6, x + w - 10, y + h); ctx.fill(); }
  ctx.fillStyle = stripe; ctx.fillRect(x, y + h * 0.62, w + (nose === 'hsr' ? h * 1.5 : 0), h * 0.1);
  ctx.fillStyle = 'rgba(20,30,45,.85)';
  for (let k = x + 30; k < x + w - 50; k += 70) { rr(ctx, k, y + h * 0.2, 46, h * 0.3, 6); ctx.fill(); }
}

export function drawMural(c, st, now) {
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  const [theme, caption] = THEMES[st.n] || ['city', ''];
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  const T = {
    campus() {
      bgGrad(ctx, W, H, '#1d3f7a', '#0d2450');
      stars(ctx, W, H, 60, '#9ec5ff', 1, 3, 7);
      for (let i = 0; i < 9; i++) { // 书本
        const x = 760 + i * 120, h = 160 + (i % 3) * 40;
        ctx.fillStyle = ['#ffd23f', '#ff8c42', '#4fc3f7', '#ffffff', '#81c784'][i % 5];
        ctx.fillRect(x, H - 60 - h, 90, h);
        ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(x + 10, H - 60 - h + 20, 70, 8); ctx.fillRect(x + 10, H - 60 - h + 36, 50, 6);
      }
      ctx.fillStyle = '#0b1a36'; ctx.fillRect(700, H - 60, 1200, 20);
      // 学士帽
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(1640, 130); ctx.lineTo(1800, 70); ctx.lineTo(1960, 130); ctx.lineTo(1800, 190); ctx.fill();
      ctx.fillRect(1730, 150, 140, 70);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(1800, 130); ctx.lineTo(1940, 170); ctx.lineTo(1940, 240); ctx.stroke();
    },
    harbour() {
      bgGrad(ctx, W, H, '#43c6ff', '#ff9ec4');
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(1500, 250, 190, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(1500, 250); ctx.lineTo(1500 + Math.cos(a) * 190, 250 + Math.sin(a) * 190); ctx.stroke(); ctx.fillStyle = ['#ff5c8a', '#ffd23f', '#3f7bff'][i % 3]; ctx.beginPath(); ctx.arc(1500 + Math.cos(a) * 190, 250 + Math.sin(a) * 190 + 18, 20, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(1440, H); ctx.lineTo(1500, 250); ctx.lineTo(1560, H); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 90 + i * 22 + Math.sin(x / 90 + i) * 10); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill(); }
      for (let i = 0; i < 7; i++) { const x = 820 + i * 80, y = 120 + (i % 3) * 50; ctx.fillStyle = ['#ff5c8a', '#ffd23f', '#3f7bff', '#7cff8a'][i % 4]; ctx.beginPath(); ctx.ellipse(x, y, 32, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x + 10, y + 160); ctx.stroke(); }
    },
    school() {
      bgGrad(ctx, W, H, '#21483c', '#173328');
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4;
      ctx.font = `500 56px ${EN}`;
      ctx.fillText('E = mc²', 800, 170); ctx.fillText('a² + b² = c²', 1250, 300); ctx.fillText('∫ f(x)dx', 1650, 150);
      ctx.font = `500 60px ${CN}`; ctx.fillText('学而时习之', 900, 420);
      ctx.beginPath(); ctx.arc(1750, 360, 80, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(1670, 360); ctx.lineTo(1830, 360); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1500, 120); ctx.lineTo(1600, 160); ctx.lineTo(1520, 170); ctx.closePath(); ctx.stroke(); // 纸飞机
      ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.moveTo(1180, 230); ctx.quadraticCurveTo(1350, 60, 1500, 140); ctx.stroke(); ctx.setLineDash([]);
    },
    opera() {
      bgGrad(ctx, W, H, '#5e0b16', '#2a0409');
      const faces = [['#ffffff', '#d7262e'], ['#d7262e', '#111'], ['#1f4bd6', '#fff'], ['#f2c230', '#111'], ['#111111', '#fff']];
      faces.forEach(([a, b], i) => {
        const x = 820 + i * 245, y = 270;
        ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(x, y, 92, 120, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(x - 70, y - 30); ctx.quadraticCurveTo(x - 30, y - 70, x - 10, y - 20); ctx.quadraticCurveTo(x - 40, y - 10, x - 70, y - 30); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 70, y - 30); ctx.quadraticCurveTo(x + 30, y - 70, x + 10, y - 20); ctx.quadraticCurveTo(x + 40, y - 10, x + 70, y - 30); ctx.fill();
        ctx.fillRect(x - 6, y - 110, 12, 90);
        ctx.beginPath(); ctx.ellipse(x, y + 60, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, y, 98, 126, 0, 0, Math.PI * 2); ctx.stroke();
      });
    },
    music() {
      bgGrad(ctx, W, H, '#2b1b5e', '#5b2a86', 1);
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
      for (let k = 0; k < 5; k++) { ctx.beginPath(); for (let x = 700; x <= W; x += 20) ctx.lineTo(x, 180 + k * 28 + Math.sin(x / 160) * 40); ctx.stroke(); }
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 12; i++) { const x = 780 + i * 105, y = 210 + Math.sin((780 + i * 105) / 160) * 40 + ((i * 37) % 5 - 2) * 14; ctx.beginPath(); ctx.ellipse(x, y, 18, 13, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(x + 14, y - 70, 5, 70); if (i % 2) ctx.fillRect(x + 14, y - 70, 40, 8); }
    },
    clock() {
      bgGrad(ctx, W, H, '#3a2a1a', '#1b130b');
      // 钟楼剪影
      ctx.fillStyle = '#c8a46a';
      ctx.fillRect(1380, 150, 200, 400); ctx.beginPath(); ctx.moveTo(1360, 150); ctx.lineTo(1480, 40); ctx.lineTo(1600, 150); ctx.fill();
      const d = now || new Date();
      const cx = 1480, cy = 250, R = 80;
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 6; ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8); ctx.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); ctx.stroke(); }
      const hA = ((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2 - Math.PI / 2, mA = d.getMinutes() / 60 * Math.PI * 2 - Math.PI / 2;
      ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hA) * R * 0.5, cy + Math.sin(hA) * R * 0.5); ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(mA) * R * 0.75, cy + Math.sin(mA) * R * 0.75); ctx.stroke();
      ctx.strokeStyle = 'rgba(200,164,106,.35)'; ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(1900, 260, 60 + i * 45, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#ffd79a'; ctx.font = `700 64px ${EN}`; ctx.fillText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, 820, 300);
    },
    city() {
      bgGrad(ctx, W, H, '#0f2a52', '#ff8a5c');
      let x = 700; let s = 3;
      while (x < W) { s = (s * 9301 + 49297) % 233280; const w = 60 + (s % 90), h = 120 + (s % 300); ctx.fillStyle = 'rgba(10,20,40,.85)'; ctx.fillRect(x, H - h, w, h); ctx.fillStyle = 'rgba(255,220,140,.7)'; for (let yy = H - h + 14; yy < H - 10; yy += 22) for (let xx = x + 8; xx < x + w - 10; xx += 16) if ((xx * yy) % 7 < 4) ctx.fillRect(xx, yy, 7, 9); x += w + 8; }
    },
    health() {
      bgGrad(ctx, W, H, '#e8f7ef', '#c4ead6');
      ctx.fillStyle = '#2fae6a'; ctx.fillRect(1460, 150, 80, 240); ctx.fillRect(1380, 230, 240, 80);
      for (let i = 0; i < 16; i++) { ctx.fillStyle = `rgba(47,174,106,${0.2 + (i % 4) * 0.15})`; ctx.beginPath(); ctx.ellipse(800 + i * 75, 420 + Math.sin(i) * 40, 50, 20, i, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#2fae6a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(700, 120); for (let x = 700; x < 1300; x += 30) ctx.lineTo(x, 120 + ((x / 30) % 6 === 0 ? -60 : (x / 30) % 6 === 1 ? 50 : 0)); ctx.stroke();
    },
    lychee() {
      bgGrad(ctx, W, H, '#f6efe2', '#e9dcc5');
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(700, 60); ctx.bezierCurveTo(1100, 160, 1400, 40, 2000, 160); ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const x = 820 + i * 135, y = 120 + Math.sin(i) * 30;
        ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.ellipse(x - 40, y + 20, 60, 20, -0.5, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 4; k++) { const fx = x + (k % 2) * 46 - 10, fy = y + 70 + Math.floor(k / 2) * 46; ctx.fillStyle = '#d7262e'; ctx.beginPath(); ctx.arc(fx, fy, 26, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(fx - 8, fy - 8, 8, 0, Math.PI * 2); ctx.fill(); }
      }
    },
    cake() {
      bgGrad(ctx, W, H, '#fff7e8', '#f1e2c4');
      for (let i = 0; i < 6; i++) { // 伦教糕：半透明白色方块 + 气孔纹理
        const x = 760 + i * 210, y = 170 + (i % 2) * 60;
        ctx.fillStyle = 'rgba(255,255,255,.95)'; rr(ctx, x, y, 170, 170, 14); ctx.fill();
        ctx.strokeStyle = 'rgba(210,190,150,.8)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = 'rgba(220,200,160,.5)'; for (let k = 0; k < 26; k++) { ctx.beginPath(); ctx.arc(x + 15 + ((k * 37) % 140), y + 15 + ((k * 53) % 140), 3 + (k % 3), 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.fillStyle = '#8a6a3a'; ctx.font = `500 40px ${CN}`; ctx.fillText('松软 · 爽滑 · 清甜', 1700, 470);
    },
    ponds() {
      bgGrad(ctx, W, H, '#cfe9e3', '#9cc9bd');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const x = 760 + i * 300, y = 120 + j * 190;
        ctx.fillStyle = '#7fa64f'; rr(ctx, x - 14, y - 14, 268, 168, 18); ctx.fill();
        ctx.fillStyle = '#4f8f9c'; rr(ctx, x, y, 240, 140, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x + 60 + k * 60, y + 70, 12 + k * 4, 0, Math.PI); ctx.stroke(); }
        ctx.fillStyle = '#3e7d36'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(x - 6 + k * 34, y - 8, 12, 0, Math.PI * 2); ctx.fill(); }
      }
    },
    park() {
      bgGrad(ctx, W, H, '#bfe6ff', '#e9f8d9');
      ctx.fillStyle = '#7cc46a'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 120 - Math.sin(x / 260) * 50); ctx.lineTo(W, H); ctx.fill();
      for (let i = 0; i < 10; i++) { const x = 780 + i * 125, h = 150 + (i % 3) * 40; ctx.fillStyle = '#6b5240'; ctx.fillRect(x - 8, H - 150 - h * 0.5, 16, h * 0.6); ctx.fillStyle = ['#3f9a4a', '#5bb35a', '#2e8540'][i % 3]; ctx.beginPath(); ctx.arc(x, H - 160 - h * 0.6, 70, 0, Math.PI * 2); ctx.fill(); }
      const cols = ['#ff5c8a', '#ffd23f', '#ff8c42', '#ffffff', '#c86bfa'];
      for (let i = 0; i < 40; i++) petal(ctx, 720 + (i * 131) % 1300, H - 40 - (i * 47) % 70, 18, 5, cols[i % 5], '#ffcc33');
    },
    lingnan() {
      bgGrad(ctx, W, H, '#f3ead8', '#dccbaa');
      for (let i = 0; i < 5; i++) roofLingnan(ctx, 760 + i * 250, 260 + (i % 2) * 30, 190, 200, i % 2 ? '#5a5f66' : '#3e434a');
      ctx.fillStyle = '#d7262e'; for (let i = 0; i < 6; i++) { const x = 820 + i * 220; ctx.beginPath(); ctx.ellipse(x, 110, 24, 32, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 3, 140, 6, 24); ctx.fillStyle = '#d7262e'; }
    },
    rail() {
      bgGrad(ctx, W, H, '#e8eef6', '#c8d6e8');
      ctx.strokeStyle = '#8b97a6'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 430); ctx.lineTo(W, 430); ctx.stroke();
      trainSide(ctx, 760, 300, 900, 120, '#ffffff', '#1650a8');
      trainSide(ctx, 1700, 300, 300, 120, '#ffffff', '#1650a8');
      ctx.strokeStyle = 'rgba(22,80,168,.25)'; ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(700, 120 + i * 24); ctx.lineTo(1300, 120 + i * 24); ctx.stroke(); }
    },
    hsr() {
      bgGrad(ctx, W, H, '#dfe9f5', '#b9cde6');
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 4; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(700 + i * 40, 200 + i * 22); ctx.lineTo(1100 + i * 40, 200 + i * 22); ctx.stroke(); }
      trainSide(ctx, 900, 280, 900, 110, '#ffffff', '#d7262e', 'hsr');
      ctx.fillStyle = '#8b97a6'; ctx.fillRect(0, 420, W, 10);
    },
    expo() {
      bgGrad(ctx, W, H, '#14213d', '#283c6b', 1);
      const cols = ['#fca311', '#e5e5e5', '#3a86ff', '#ef476f'];
      for (let i = 0; i < 14; i++) { ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.85; const x = 760 + (i * 97) % 1250, y = 80 + (i * 61) % 360; if (i % 3 === 0) { ctx.beginPath(); ctx.arc(x, y, 40 + i * 2, 0, Math.PI * 2); ctx.fill(); } else if (i % 3 === 1) ctx.fillRect(x, y, 70, 70); else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 80, y + 90); ctx.lineTo(x - 80, y + 90); ctx.fill(); } }
      ctx.globalAlpha = 1;
    },
    lion() {
      bgGrad(ctx, W, H, '#ffcf3f', '#ff8a1f');
      lionHead(ctx, 1150, 270, 150, '#d7262e', '#ffd23f');
      lionHead(ctx, 1650, 300, 120, '#ffffff', '#1f6fd6');
      stars(ctx, W, H, 80, '#ffffff', 2, 6, 3);
    },
    papercut() {
      bgGrad(ctx, W, H, '#c81d25', '#8f0f15');
      ctx.fillStyle = 'rgba(255,215,120,.9)';
      for (let i = 0; i < 5; i++) {
        const cx = 840 + i * 270, cy = 270;
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70, 40, 14, a, 0, Math.PI * 2); ctx.fill(); }
        ctx.beginPath(); ctx.arc(cx, cy, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c81d25'; ctx.font = `800 44px ${CN}`; ctx.textAlign = 'center'; ctx.fillText(['福', '春', '喜', '安', '和'][i], cx, cy + 16); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,215,120,.9)';
      }
    },
    river() {
      bgGrad(ctx, W, H, '#bde3f7', '#3f86b8');
      for (let i = 0; i < 7; i++) { ctx.strokeStyle = `rgba(255,255,255,${0.2 + i * 0.08})`; ctx.lineWidth = 6; ctx.beginPath(); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, 200 + i * 45 + Math.sin(x / 120 + i) * 14); ctx.stroke(); }
      ctx.fillStyle = '#5a3a26'; ctx.beginPath(); ctx.moveTo(1300, 250); ctx.lineTo(1600, 250); ctx.lineTo(1560, 290); ctx.lineTo(1340, 290); ctx.fill();
      ctx.fillStyle = '#f5f0e6'; ctx.beginPath(); ctx.moveTo(1450, 250); ctx.lineTo(1450, 110); ctx.lineTo(1540, 240); ctx.fill();
    },
    art() {
      bgGrad(ctx, W, H, '#fbeff5', '#efd6e4');
      for (let i = 0; i < 8; i++) { // 荷花
        const x = 800 + i * 160, y = 360 + Math.sin(i) * 30;
        ctx.fillStyle = '#4e9a4a'; ctx.beginPath(); ctx.ellipse(x, y + 60, 70, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff8fb8'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x + k * 14, y, 14, 46, k * 0.35, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.strokeStyle = '#7a5ca8'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(1650, 170, 90, 0.3, Math.PI * 1.7); ctx.stroke(); ctx.beginPath(); ctx.arc(1650, 170, 40, Math.PI, Math.PI * 2.6); ctx.stroke();
    },
    osmanthus() {
      bgGrad(ctx, W, H, '#fff8e1', '#ffe8a3');
      ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(700, 80); ctx.bezierCurveTo(1100, 200, 1500, 40, 2040, 120); ctx.stroke();
      for (let i = 0; i < 70; i++) { const x = 720 + (i * 97) % 1320, y = 90 + (i * 53) % 330; if (i % 3 === 0) { ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.ellipse(x, y, 34, 12, i, 0, Math.PI * 2); ctx.fill(); } else petal(ctx, x, y, 12, 4, '#ffb21a', '#e07a00'); }
    },
    dragon() {
      bgGrad(ctx, W, H, '#cde9f7', '#2f7fae');
      for (let i = 0; i < 5; i++) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 5; ctx.beginPath(); for (let x = 600; x <= W; x += 30) ctx.lineTo(x, 330 + i * 40 + Math.sin(x / 80 + i) * 10); ctx.stroke(); }
      ctx.save(); ctx.translate(1350, 300); ctx.rotate(-0.12);
      ctx.fillStyle = '#d7262e'; ctx.beginPath(); ctx.moveTo(-520, 0); ctx.quadraticCurveTo(0, 70, 520, 0); ctx.lineTo(480, -30); ctx.lineTo(-480, -30); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(500, -30); ctx.lineTo(600, -110); ctx.lineTo(560, -20); ctx.fill();
      ctx.fillStyle = '#1b1b1b'; for (let k = -440; k <= 420; k += 70) { ctx.beginPath(); ctx.arc(k, -48, 16, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(k - 4, -40, 8, 30); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 6; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(820, 380, 40 + i * 30, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); }
    },
    ceramic() {
      bgGrad(ctx, W, H, '#efe6d8', '#d9c6a8');
      const cols = ['#2f6f8f', '#7a3b2e', '#4f7f5a', '#c58a3a', '#3a4f8f'];
      for (let i = 0; i < 6; i++) {
        const x = 830 + i * 210, h = 180 + (i % 3) * 50, y = 470;
        ctx.fillStyle = cols[i % 5];
        ctx.beginPath(); ctx.moveTo(x - 30, y - h); ctx.quadraticCurveTo(x - 110, y - h * 0.5, x - 50, y); ctx.lineTo(x + 50, y); ctx.quadraticCurveTo(x + 110, y - h * 0.5, x + 30, y - h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x - 60, y - h * 0.55, 120, 10);
      }
    },
    tech() {
      bgGrad(ctx, W, H, '#05162b', '#0a2f4f');
      ctx.strokeStyle = '#2ee6c9'; ctx.lineWidth = 4; ctx.fillStyle = '#2ee6c9';
      let s = 11;
      for (let i = 0; i < 26; i++) { s = (s * 9301 + 49297) % 233280; let x = 700 + (s % 1300), y = 60 + (s % 400); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { if (k % 2) x += 60 + (s % 80); else y += (k % 4 === 0 ? 1 : -1) * 40; ctx.lineTo(x, y); } ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#2ee6c9'; ctx.lineWidth = 6; ctx.strokeRect(1500, 160, 220, 220); ctx.font = `700 60px ${EN}`; ctx.fillText('AI', 1570, 290);
    },
    love() {
      bgGrad(ctx, W, H, '#ffe3ea', '#ffc2d1');
      const heart = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + r * 0.3); ctx.bezierCurveTo(x, y, x - r, y, x - r, y + r * 0.35); ctx.bezierCurveTo(x - r, y + r * 0.9, x, y + r * 1.1, x, y + r * 1.4); ctx.bezierCurveTo(x, y + r * 1.1, x + r, y + r * 0.9, x + r, y + r * 0.35); ctx.bezierCurveTo(x + r, y, x, y, x, y + r * 0.3); ctx.fill(); };
      for (let i = 0; i < 18; i++) heart(760 + (i * 113) % 1300, 60 + (i * 71) % 330, 26 + (i % 4) * 14, ['#ff4d6d', '#ff8fa3', '#c9184a', '#ffffff'][i % 4]);
    },
  };
  (T[theme] || T.city)();
  // 左侧标题牌
  const g = ctx.createLinearGradient(0, 0, 700, 0);
  g.addColorStop(0, 'rgba(8,16,32,.88)'); g.addColorStop(0.85, 'rgba(8,16,32,.55)'); g.addColorStop(1, 'rgba(8,16,32,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 720, H);
  ctx.fillStyle = '#fff';
  ctx.font = `800 92px ${CN}`;
  ctx.fillText(st.zh, 70, 230);
  ctx.fillStyle = 'rgba(255,255,255,.82)';
  fit(ctx, caption, 560, 600, 52, CN);
  ctx.fillText(caption, 74, 320);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  fit(ctx, st.en, 560, 500, 30, EN);
  ctx.fillText(st.en, 74, 380);
  ctx.fillStyle = LINE; ctx.fillRect(74, 420, 90, 8);
  ctx.restore();
}

// ================= 室外布景贴图 =================
export function makeFacadeTex() {
  const c = canvas(64, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#6f8aa3'; ctx.fillRect(10, 14, 44, 34);
  ctx.fillStyle = '#93abc0'; ctx.fillRect(10, 14, 44, 10);
  ctx.fillStyle = '#d9dde1'; ctx.fillRect(31, 14, 2, 34); ctx.fillRect(0, 56, 64, 3);
  const t = toTex(c, true, 8);
  return t;
}
export function makeGroundTex() {
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8ea36d'; ctx.fillRect(0, 0, S, S);
  noise(ctx, S, S, 9000, 0.18);
  noise(ctx, S, S, 4000, 0.15, true);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(${90 + i % 40},${110 + i % 30},70,.25)`; ctx.beginPath(); ctx.arc(Math.random() * S, Math.random() * S, 8 + Math.random() * 20, 0, Math.PI * 2); ctx.fill(); }
  return toTex(c, true, 8);
}
export function makeSkylineTex() {
  const W = 2048, H = 256;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // 远山
  ctx.fillStyle = 'rgba(120,145,165,.55)';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) ctx.lineTo(x, H - 70 - Math.sin(x / 210) * 30 - Math.sin(x / 67) * 12);
  ctx.lineTo(W, H); ctx.fill();
  // 远处楼群
  ctx.fillStyle = 'rgba(140,160,180,.75)';
  let s = 5;
  for (let x = 0; x < W;) { s = (s * 9301 + 49297) % 233280; const w = 14 + (s % 40), h = 20 + (s % 110); if (s % 5) ctx.fillRect(x, H - h, w, h); x += w + (s % 3) * 6; }
  return toTex(c, true, 4);
}
export function makeCloudTex() {
  const c = canvas(256, 128);
  const ctx = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 40, r = 22 + Math.random() * 30;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
