// 声音：广播（解码后经 Web Audio 播放，带空间混响）+ 程序合成的列车音效
export class Sound {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 3;
    this.master.connect(this.comp).connect(ctx.destination);

    // 混响
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(1.4, 2.6);
    this.verbGain = ctx.createGain();
    this.verbGain.gain.value = 0.12;
    this.verb.connect(this.verbGain).connect(this.master);

    // 广播链路：高通+中频提升 模拟车厢扬声器
    this.ann = ctx.createGain();
    this.ann.gain.value = 1.0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2600; pk.gain.value = 2.5; pk.Q.value = 0.8;
    this.ann.connect(hp).connect(pk);
    pk.connect(this.master);
    this.annSend = ctx.createGain();
    this.annSend.gain.value = 0.35;
    pk.connect(this.annSend).connect(this.verb);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);
    const sfxSend = ctx.createGain(); sfxSend.gain.value = 0.25;
    this.sfx.connect(sfxSend).connect(this.verb);

    this.noiseBuf = this.makeNoise(3, 'brown');
    this.whiteBuf = this.makeNoise(1.5, 'white');
    this.buildEngine();
    this.cur = null;
    this.nextClack = 0;
    this.dist = 0;
  }
  impulse(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }
  makeNoise(sec, kind) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }
  loopNoise(buf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true;
    s.start();
    return s;
  }
  buildEngine() {
    const ctx = this.ctx;
    this.engine = ctx.createGain();
    this.engine.gain.value = 1;
    this.engine.connect(this.sfx);
    // 轮轨滚动噪声
    this.roll = ctx.createGain(); this.roll.gain.value = 0;
    this.rollF = ctx.createBiquadFilter(); this.rollF.type = 'lowpass'; this.rollF.frequency.value = 200;
    this.loopNoise(this.noiseBuf).connect(this.rollF).connect(this.roll).connect(this.engine);
    // 隧道风噪
    this.wind = ctx.createGain(); this.wind.gain.value = 0;
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 700; this.windF.Q.value = 0.6;
    this.loopNoise(this.whiteBuf).connect(this.windF).connect(this.wind).connect(this.engine);
    // 牵引电机
    this.mot = ctx.createGain(); this.mot.gain.value = 0;
    this.motF = ctx.createBiquadFilter(); this.motF.type = 'lowpass'; this.motF.frequency.value = 1400;
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = 40;
    this.o2 = ctx.createOscillator(); this.o2.type = 'sawtooth'; this.o2.frequency.value = 80; this.o2.detune.value = 7;
    const g2 = ctx.createGain(); g2.gain.value = 0.5;
    this.o1.connect(this.motF); this.o2.connect(g2).connect(this.motF);
    this.motF.connect(this.mot).connect(this.engine);
    // 逆变器啸叫
    this.inv = ctx.createGain(); this.inv.gain.value = 0;
    this.o3 = ctx.createOscillator(); this.o3.type = 'triangle'; this.o3.frequency.value = 900;
    this.o4 = ctx.createOscillator(); this.o4.type = 'sine'; this.o4.frequency.value = 1350;
    const g4 = ctx.createGain(); g4.gain.value = 0.4;
    this.o3.connect(this.inv); this.o4.connect(g4).connect(this.inv);
    this.inv.connect(this.engine);
    // 空调底噪
    this.hvac = ctx.createGain(); this.hvac.gain.value = 0.05;
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 380;
    this.loopNoise(this.noiseBuf).connect(hf).connect(this.hvac).connect(this.sfx);
    [this.o1, this.o2, this.o3, this.o4].forEach((o) => o.start());
  }
  async decode(arrayBuffer) {
    const copy = arrayBuffer.slice(0);
    return await new Promise((res, rej) => this.ctx.decodeAudioData(copy, res, rej));
  }
  playAnn(buffer, delay = 0, offset = 0) {
    this.stopAnn();
    if (offset >= buffer.duration) return;
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.connect(this.ann);
    const t0 = this.ctx.currentTime + delay;
    s.start(t0, offset);
    s.onended = () => { if (this.cur && this.cur.src === s) { this.cur = null; } };
    this.cur = { src: s, t0: t0 - offset, dur: buffer.duration };
    return this.cur;
  }
  stopAnn() {
    if (this.cur) {
      const s = this.cur.src;
      this.cur = null;
      try { s.onended = null; s.stop(); } catch (e) { /* noop */ }
    }
  }
  annTime() {
    if (!this.cur) return -1;
    return this.ctx.currentTime - this.cur.t0;
  }
  annProgress() {
    if (!this.cur) return -1;
    return (this.ctx.currentTime - this.cur.t0) / this.cur.dur;
  }
  setSpace(kind) {
    const t = this.ctx.currentTime;
    if (kind === 'platform') {
      this.verbGain.gain.setTargetAtTime(0.32, t, 0.3);
      this.annSend.gain.setTargetAtTime(0.7, t, 0.3);
      this.hvac.gain.setTargetAtTime(0.02, t, 0.5);
    } else {
      this.verbGain.gain.setTargetAtTime(0.12, t, 0.3);
      this.annSend.gain.setTargetAtTime(0.35, t, 0.3);
      this.hvac.gain.setTargetAtTime(0.05, t, 0.5);
    }
  }
  // 每帧：速度 m/s，加速度 m/s²，环境 0..1（隧道=1，站内=0），near 外部视角时的距离衰减
  update(dt, v, a, tunnel, near = 1) {
    const t = this.ctx.currentTime, k = 0.08;
    const sp = Math.min(1, v / 22);
    const traction = Math.min(1, Math.abs(a) / 0.9) * (v > 0.05 || a > 0 ? 1 : 0);
    this.roll.gain.setTargetAtTime((0.05 + 0.32 * sp) * (0.6 + 0.4 * tunnel) * near * (v > 0.05 ? 1 : 0), t, k);
    this.rollF.frequency.setTargetAtTime(160 + v * 32, t, k);
    this.wind.gain.setTargetAtTime(sp * sp * 0.05 * tunnel * near, t, k);
    this.windF.frequency.setTargetAtTime(400 + v * 30, t, k);
    const f = 12 + v * 11.5;
    this.o1.frequency.setTargetAtTime(f, t, 0.05);
    this.o2.frequency.setTargetAtTime(f * 2, t, 0.05);
    this.mot.gain.setTargetAtTime((traction * 0.05 + sp * 0.012) * near, t, k);
    // 逆变器：低速异步调制（恒定载波），高速同步调制（随速度升高）
    let fi;
    if (v < 3) fi = 1050;
    else if (v < 9) fi = 640 + v * 46;
    else fi = v * 58;
    this.o3.frequency.setTargetAtTime(fi, t, 0.06);
    this.o4.frequency.setTargetAtTime(fi * 1.5, t, 0.06);
    this.inv.gain.setTargetAtTime(traction * 0.022 * near * (v < 20 || a < 0 ? 1 : 0.5), t, 0.12);
    // 轨缝撞击声
    this.dist += v * dt;
    if (v > 1.5 && this.dist > this.nextClack) {
      this.nextClack = this.dist + 38 + Math.random() * 40;
      const axles = [0, 2.2, 12.6, 14.8];
      axles.forEach((d) => this.thump(t + d / v, 0.12 + 0.25 * sp * near));
    }
  }
  thump(when, vol) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(when, Math.random(), 0.12);
    const o = ctx.createOscillator(); o.frequency.value = 70;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0, when);
    og.gain.linearRampToValueAtTime(vol * 0.8, when + 0.005);
    og.gain.exponentialRampToValueAtTime(0.001, when + 0.12);
    o.connect(og).connect(this.sfx);
    o.start(when); o.stop(when + 0.15);
  }
  tone(freq, when, dur, vol, type = 'sine') {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.01);
    g.gain.setValueAtTime(vol, when + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    o.connect(g).connect(this.sfx);
    o.start(when); o.stop(when + dur + 0.05);
  }
  chimeOpen() {
    const t = this.ctx.currentTime + 0.02;
    this.tone(1046.5, t, 0.55, 0.13);
    this.tone(784, t + 0.32, 0.9, 0.13);
    this.tone(2093, t, 0.3, 0.02);
  }
  beepClose(n = 7) {
    const t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < n; i++) this.tone(1250, t + i * 0.42, 0.24, 0.07, 'square');
  }
  hiss(vol = 0.18, dur = 1.3) {
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, 0, dur + 0.1);
  }
  doorMotor(dur = 2.2) {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 95;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.035, t + 0.2);
    g.gain.setValueAtTime(0.035, t + dur - 0.4);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f).connect(g).connect(this.sfx);
    o.start(t); o.stop(t + dur + 0.1);
    this.thump(t + dur, 0.12);
  }
  setVolume(v) { this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
}
