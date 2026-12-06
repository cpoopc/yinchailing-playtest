import { getAllMonsterConfigs } from '../data/chapters.js';

export const ALL_MONSTER_CONFIGS = getAllMonsterConfigs();

export const WORLD = {
  W: 400,
  H: 640,
  GRID: 64,
  ROAD_LEFT: 80,
  ROAD_RIGHT: 320,
  WALL_Y: 598,
  TOWER_SLOTS: [
    { id: 0, x: 46, y: 188 },
    { id: 1, x: 354, y: 188 },
    { id: 2, x: 46, y: 454 },
    { id: 3, x: 354, y: 454 },
  ],
  HERO_SLOTS: [
    { id: 0, row: 'front', x: 200, y: 474 },
    { id: 1, row: 'front', x: 128, y: 474 },
    { id: 2, row: 'front', x: 272, y: 474 },
    { id: 3, row: 'back', x: 200, y: 542 },
    { id: 4, row: 'back', x: 128, y: 542 },
    { id: 5, row: 'back', x: 272, y: 542 },
  ],
};

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
