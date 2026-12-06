// 轻量 Web Audio 民俗氛围音效（零外部音频依赖，支持一键静音）

const COMBAT_INTERVAL = 0.045;
const MIX_LEVEL = 0.82;
const ENVELOPE_FLOOR = 0.0001;

// 谱面依次记录波形、起止频率、时长、峰值音量和可选起音延迟。
const HIT = [
  ['triangle', 280, 92, 0.068, 0.24],
];
const CRIT = [
  ['triangle', 360, 100, 0.078, 0.28],
  ['sine', 1320, 730, 0.085, 0.11, 0.004],
];
const KILL = [
  ['triangle', 440, 310, 0.095, 0.15],
  ['sine', 760, 1140, 0.16, 0.12, 0.033],
];
const IMPACT = [
  ['sine', 155, 45, 0.19, 0.38],
  ['triangle', 560, 138, 0.073, 0.15, 0.004],
];
const THUNDER = [
  ['sine', 135, 34, 0.29, 0.32],
  ['sawtooth', 230, 55, 0.15, 0.085, 0.014],
];

const ULT_SIGNATURES = {
  U01: [['triangle', 320, 130, 0.13, 0.22], ['triangle', 430, 160, 0.16, 0.18, 0.075]],
  U02: [['sine', 160, 42, 0.27, 0.34], ['triangle', 520, 125, 0.12, 0.18, 0.05]],
  U03: [['sine', 220, 510, 0.21, 0.18], ['triangle', 640, 205, 0.16, 0.13, 0.1]],
  U04: [['sine', 840, 1040, 0.25, 0.15], ['sine', 1705, 2080, 0.17, 0.085, 0.03]],
  U05: [['triangle', 475, 780, 0.11, 0.13], ['sine', 780, 1160, 0.18, 0.15, 0.095]],
  U06: [['triangle', 980, 250, 0.12, 0.21], ['sine', 230, 65, 0.21, 0.24, 0.018]],
  U07: [['sawtooth', 420, 96, 0.18, 0.13], ['sine', 225, 54, 0.24, 0.26, 0.021]],
  U08: [['sine', 175, 340, 0.25, 0.22], ['triangle', 345, 520, 0.22, 0.13, 0.07]],
  U09: [['triangle', 370, 930, 0.18, 0.16], ['sine', 890, 430, 0.23, 0.17, 0.08]],
};
const DEFAULT_SIGNATURE = [['sine', 260, 640, 0.17, 0.16], ['triangle', 490, 190, 0.21, 0.14, 0.10]];

// 噪声谱面依次记录带通频率、时长和峰值音量。
const HIT_NOISE = [1510, 0.036, 0.23];
const CRIT_NOISE = [2400, 0.052, 0.32];
const IMPACT_NOISE = [790, 0.095, 0.26];
const THUNDER_NOISE = [1050, 0.19, 0.31];

class FolkSfx {
  constructor() {
    this.ctx = null;
    this.mix = null;
    this.output = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.lastCombatTime = new Map();
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.mix = this.ctx.createDynamicsCompressor();
      this.mix.threshold.value = -9;
      this.mix.knee.value = 12;
      this.mix.ratio.value = 12;
      this.mix.attack.value = 0.003;
      this.mix.release.value = 0.12;
      // 压缩器控制叠音，软限幅曲线为瞬时峰值保留余量。
      const limiter = this.ctx.createWaveShaper();
      const curve = new Float32Array(1025);
      for (let i = 0; i < curve.length; i++) {
        const sample = i / 512 - 1;
        curve[i] = sample - 0.2 * sample ** 5;
      }
      limiter.curve = curve;
      this.output = this.ctx.createGain();
      this.output.gain.value = MIX_LEVEL;
      this.mix.connect(limiter).connect(this.output).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.output) {
      this.output.gain.setTargetAtTime(this.muted ? 0 : MIX_LEVEL, this.ctx.currentTime, 0.006);
    }
    return this.muted;
  }

  // 木鱼轻敲（选卡/点击/建塔）
  woodblock(pitch = 520) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.62, now + 0.09);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(this.mix);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // 铜铃/法宝清响
  bell(freq = 880) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1, 2.02].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.12 : 0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain).connect(this.mix);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  // 落雷/重击
  thunder() {
    this.playCombat('thunder', THUNDER, THUNDER_NOISE);
  }

  // 大招/镇魂符爆发低鸣
  ultCast() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.34);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain).connect(this.mix);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  // 低频触感与短促击打声，共用普攻/暴击节流。
  hit(isCrit = false) {
    this.playCombat('hit', isCrit ? CRIT : HIT, isCrit ? CRIT_NOISE : HIT_NOISE);
  }

  kill() {
    this.playCombat('kill', KILL);
  }

  heavyImpact() {
    this.playCombat('impact', IMPACT, IMPACT_NOISE);
  }

  ultSignature(heroId) {
    const tones = Object.hasOwn(ULT_SIGNATURES, heroId) ? ULT_SIGNATURES[heroId] : DEFAULT_SIGNATURE;
    this.playCombat('ult', tones);
  }

  playCombat(cue, tones, noise) {
    const ctx = this.ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now < (this.lastCombatTime.get(cue) ?? -Infinity) + COMBAT_INTERVAL) return;
    this.lastCombatTime.set(cue, now);

    // 同一击的各音层共用微小音高变化，保留相对音程。
    const pitch = 0.94 + Math.random() * 0.12;
    for (const [wave, from, to, duration, level, delay = 0] of tones) {
      const start = now + delay;
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(from * pitch, start);
      osc.frequency.exponentialRampToValueAtTime(to * pitch, start + duration * 0.88);
      this.playVoice(osc, start, duration, level);
    }
    if (noise) {
      const [frequency, duration, level] = noise;
      if (!this.noiseBuffer) {
        this.noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
        const samples = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = frequency * pitch;
      band.Q.value = 0.85;
      this.playVoice(source, now, duration, level, band, Math.random() * 0.08);
    }
  }

  playVoice(source, start, duration, level, filter = null, offset = 0) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(ENVELOPE_FLOOR, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(ENVELOPE_FLOOR, start + duration);
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(this.mix);
    if (filter) source.start(start, offset);
    else source.start(start);
    source.stop(start + duration + 0.004);
  }
}

export const sfx = new FolkSfx();
