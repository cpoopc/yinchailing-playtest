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
  U03: [['sine', 380, 147, 0.31, 0.16], ['triangle', 680, 360, 0.14, 0.10, 0.07], ['sine', 526, 248, 0.17, 0.08, 0.17]],
  U04: [['sine', 1240, 805, 0.26, 0.13], ['triangle', 2180, 1240, 0.13, 0.08, 0.035], ['sine', 1560, 1170, 0.24, 0.07, 0.11]],
  U05: [['triangle', 440, 420, 0.08, 0.10], ['triangle', 660, 630, 0.09, 0.10, 0.075], ['sine', 880, 825, 0.18, 0.12, 0.15]],
  U06: [['triangle', 1070, 240, 0.075, 0.16], ['sine', 188, 70, 0.20, 0.22, 0.095]],
  U07: [['sine', 340, 82, 0.30, 0.20], ['sawtooth', 480, 173, 0.11, 0.12, 0.075], ['triangle', 910, 360, 0.24, 0.13, 0.15]],
  U08: [['sine', 123, 62, 0.40, 0.19], ['triangle', 310, 168, 0.25, 0.11, 0.095], ['sine', 495, 250, 0.20, 0.08, 0.18]],
  U09: [['triangle', 302, 845, 0.16, 0.13], ['triangle', 450, 1160, 0.17, 0.12, 0.095], ['sine', 1400, 540, 0.26, 0.15, 0.19]],
};
const DEFAULT_SIGNATURE = [['sine', 260, 640, 0.17, 0.16], ['triangle', 490, 190, 0.21, 0.14, 0.10]];

const ATTACK_SIGNATURES = {
  U03: [['sine', 610, 265, 0.10, 0.10]],
  U04: [['sine', 1620, 1140, 0.12, 0.09], ['triangle', 1030, 820, 0.07, 0.05, 0.02]],
  U05: [['triangle', 720, 490, 0.045, 0.08], ['triangle', 970, 620, 0.052, 0.06, 0.033]],
  U06: [['triangle', 430, 149, 0.082, 0.12]],
  U07: [['sawtooth', 890, 280, 0.095, 0.075]],
  U08: [['triangle', 375, 122, 0.12, 0.12], ['sine', 700, 440, 0.055, 0.06, 0.043]],
  U09: [['triangle', 505, 1120, 0.092, 0.10]],
};

const ELEMENT_SIGNATURES = {
  fire: [['triangle', 320, 104, 0.10, 0.10]],
  thunder: [['sawtooth', 680, 160, 0.073, 0.095]],
  frost: [['sine', 1730, 1160, 0.15, 0.09], ['sine', 2330, 1780, 0.10, 0.042, 0.024]],
  soul: [['sine', 440, 665, 0.15, 0.082], ['triangle', 326, 195, 0.13, 0.065, 0.051]],
};

// 噪声谱面依次记录带通频率、时长和峰值音量。
const HIT_NOISE = [1510, 0.036, 0.23];
const CRIT_NOISE = [2400, 0.052, 0.32];
const IMPACT_NOISE = [790, 0.095, 0.26];
const THUNDER_NOISE = [1050, 0.19, 0.31];

const CUES = {
  confirm: { tones: [['triangle', 465, 230, 0.095, 0.23], ['sine', 1187, 1130, 0.20, 0.14]], noise: [950, 0.043, 0.12] },
  summon: { tones: [
    ['triangle', 465, 230, 0.10, 0.24, 0.10], ['sine', 587, 587, 0.21, 0.10, 0.22],
    ['sine', 698, 698, 0.25, 0.11, 0.33], ['sine', 880, 880, 0.34, 0.13, 0.43],
  ], noise: [2700, 0.12, 0.15] },
  build: { tones: [['triangle', 390, 180, 0.085, 0.22]], noise: [1030, 0.063, 0.23] },
  upgrade: { tones: [
    ['triangle', 390, 180, 0.085, 0.20], ['sine', 1320, 1320, 0.21, 0.14, 0.063],
    ['sine', 1960, 1950, 0.27, 0.06, 0.10],
  ], noise: [1030, 0.053, 0.15] },
  intel: { tones: [['sine', 1175, 1047, 0.12, 0.10]], noise: [2950, 0.10, 0.055] },
  censer: { tones: [['sine', 1780, 840, 0.15, 0.07]], noise: [1720, 0.19, 0.12] },
  lantern: { tones: [['sine', 1047, 1053, 0.29, 0.11], ['sine', 1568, 1568, 0.33, 0.06, 0.035]] },
  bell: { tones: [['sine', 356, 345, 0.49, 0.19], ['sine', 861, 856, 0.30, 0.11], ['triangle', 561, 550, 0.085, 0.08]] },
  block: { tones: [['triangle', 575, 345, 0.083, 0.20], ['sine', 1560, 1210, 0.10, 0.12]], noise: [2250, 0.04, 0.13] },
  dodge: { tones: [['sine', 1020, 430, 0.12, 0.09]], noise: [2250, 0.14, 0.23] },
  shield: { tones: [['sine', 460, 190, 0.14, 0.17], ['sine', 870, 560, 0.075, 0.08, 0.045]], noise: [600, 0.10, 0.12] },
  shieldBreak: { tones: [
    ['triangle', 1760, 820, 0.075, 0.16], ['sine', 1100, 1430, 0.20, 0.11, 0.04],
  ], noise: [3050, 0.16, 0.27] },
  fog: { tones: [['sine', 230, 270, 0.54, 0.14], ['sine', 435, 390, 0.55, 0.09, 0.06]], noise: [720, 0.22, 0.11] },
  flank: { tones: [
    ['triangle', 982, 570, 0.09, 0.24], ['triangle', 1210, 700, 0.13, 0.27, 0.15],
  ], noise: [2100, 0.08, 0.16] },
  danger: { tones: [
    ['sine', 205, 82, 0.26, 0.30], ['sine', 186, 77, 0.30, 0.25, 0.25],
  ], noise: [490, 0.08, 0.13] },
  boss: { tones: [
    ['sine', 130, 89, 0.73, 0.29], ['sine', 340, 312, 0.59, 0.21], ['triangle', 619, 445, 0.24, 0.13],
  ], noise: [650, 0.22, 0.20] },
  bossPhase: { tones: [
    ['triangle', 240, 97, 0.20, 0.26], ['triangle', 282, 102, 0.23, 0.29, 0.16],
  ], noise: [780, 0.17, 0.20] },
};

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
      const AC = globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext;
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
    this.playCombat('hit', isCrit ? CRIT : HIT, isCrit ? CRIT_NOISE : HIT_NOISE, 0.1);
  }

  kill() {
    this.playCombat('kill', KILL);
  }

  heavyImpact() {
    this.playCombat('impact', IMPACT, IMPACT_NOISE);
  }

  heroAttack(heroId) {
    if (Object.hasOwn(ATTACK_SIGNATURES, heroId)) {
      this.playCombat('attack', ATTACK_SIGNATURES[heroId]);
    }
  }

  elementProc(elementId) {
    if (Object.hasOwn(ELEMENT_SIGNATURES, elementId)) {
      this.playCombat('element', ELEMENT_SIGNATURES[elementId]);
    }
  }

  ultSignature(heroId) {
    const tones = Object.hasOwn(ULT_SIGNATURES, heroId) ? ULT_SIGNATURES[heroId] : DEFAULT_SIGNATURE;
    this.playCombat('ult', tones);
  }

  cue(name) {
    const cue = CUES[name];
    if (cue) this.playCombat(name, cue.tones, cue.noise, 0.23);
  }

  playCombat(cue, tones, noise, interval = COMBAT_INTERVAL) {
    const ctx = this.ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now < (this.lastCombatTime.get(cue) ?? -Infinity) + interval) return;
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
