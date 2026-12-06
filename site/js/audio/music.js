import { sfx } from './sfx.js';

const TRACKS = {
  city: { file: 'city.mp3', loop: true },
  ch1: { file: 'village.mp3', loop: true },
  ch2: { file: 'ghost-ferry.mp3', loop: true },
  ch3: { file: 'ghost-ferry.mp3', loop: true },
  victory: { file: 'victory.mp3', loop: false },
  defeat: { file: 'defeat.mp3', loop: false },
};
const MUSIC_LEVEL = 0.25;
const DUCK_LEVEL = 0.105;
const FADE_SECONDS = 0.14;

class GameMusic {
  scene = null;
  active = null;
  pending = null;
  bus = null;
  buffers = new Map();
  duckUntil = 0;
  hidden = false;

  unlock() {
    const ctx = sfx.ensureCtx();
    if (!ctx) return;
    if (!this.bus) {
      this.bus = ctx.createGain();
      this.bus.gain.value = this.hidden ? 0 : MUSIC_LEVEL;
      this.bus.connect(ctx.destination);
    }
    if (ctx.state === 'running') this.start();
    else ctx.resume().then(() => this.start()).catch(() => {});
  }

  setScene(scene) {
    if (scene === this.scene) return;
    this.stop();
    this.scene = scene;
    this.duckUntil = 0;
    this.updateLevel();
    this.start();
  }

  setMuted(muted) {
    if (muted) this.stop();
    else this.unlock();
  }

  setHidden(hidden) {
    this.hidden = hidden;
    this.updateLevel();
  }

  duck(seconds = 0.75) {
    if (!this.bus || sfx.muted || !TRACKS[this.scene]?.loop) return;
    this.duckUntil = Math.max(this.duckUntil, sfx.ctx.currentTime + seconds);
    this.updateLevel();
  }

  updateLevel() {
    if (!this.bus) return;
    const now = sfx.ctx.currentTime;
    const gain = this.bus.gain;
    const ducking = !this.hidden && this.duckUntil > now;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(this.hidden ? 0 : ducking ? DUCK_LEVEL : MUSIC_LEVEL, now, 0.035);
    if (ducking) gain.setTargetAtTime(MUSIC_LEVEL, this.duckUntil, 0.22);
  }

  stop() {
    this.pending = null;
    if (!this.active) return;
    const { source, gain } = this.active;
    this.active = null;
    const now = sfx.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, FADE_SECONDS / 4);
    source.stop(now + FADE_SECONDS);
  }

  load(file) {
    if (!this.buffers.has(file)) {
      const url = new URL(`../../assets/audio/${file}`, import.meta.url);
      const loading = fetch(url).then(response => {
        if (!response.ok) throw new Error(`Audio ${response.status}: ${file}`);
        return response.arrayBuffer();
      }).then(bytes => sfx.ctx.decodeAudioData(bytes)).catch(error => {
        this.buffers.delete(file);
        throw error;
      });
      this.buffers.set(file, loading);
    }
    return this.buffers.get(file);
  }

  async start() {
    const track = TRACKS[this.scene];
    const ctx = sfx.ctx;
    if (!track || sfx.muted || !this.bus || ctx.state !== 'running' || this.pending || this.active) return;
    const request = {};
    this.pending = request;
    try {
      const buffer = await this.load(track.file);
      if (this.pending !== request || ctx.state !== 'running') return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = track.loop;
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, ctx.currentTime, FADE_SECONDS / 3);
      source.connect(gain).connect(this.bus);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (this.active?.source !== source) return;
        this.active = null;
        if (!track.loop) this.scene = null;
      };
      source.start();
      this.active = { source, gain };
    } catch (error) {
      if (this.pending === request) console.warn('Unable to play game music', error);
    } finally {
      if (this.pending === request) this.pending = null;
    }
  }
}

export const music = new GameMusic();
