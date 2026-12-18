export type Point = { x: number; y: number };
export type Dir = 'up' | 'down' | 'left' | 'right';
export type BonusType = 'slow' | 'speed' | 'wallpass';
export type Bonus = { x: number; y: number; type: BonusType };
export type Timers = { slowUntil: number; speedUntil: number; wallpassUntil: number };

export const GRID = 20;
export const CELL = 20;
export const NORMAL_STEP_MS = 110;
export const SLOW_STEP_MS = 200;
export const SPEED_STEP_MS = 60;
export const BONUS_DURATION_MS = 10000;
export const BONUS_SPAWN_CHANCE = 0.15;
export const BONUS_TYPES: BonusType[] = ['slow', 'speed', 'wallpass'];
export const BONUS_COLORS: Record<BonusType, string> = {
  slow: '#ffdd00',
  speed: '#00ff66',
  wallpass: '#aa66ff',
};

export function nextHead(head: Point, dir: Dir): Point {
  switch (dir) {
    case 'up':    return { x: head.x,     y: head.y - 1 };
    case 'down':  return { x: head.x,     y: head.y + 1 };
    case 'left':  return { x: head.x - 1, y: head.y     };
    case 'right': return { x: head.x + 1, y: head.y     };
  }
}

export function isWallCollision(p: Point, grid = GRID): boolean {
  return p.x < 0 || p.x >= grid || p.y < 0 || p.y >= grid;
}

export function wrapPoint(p: Point, grid = GRID): Point {
  let { x, y } = p;
  if (x < 0) x = grid - 1; else if (x >= grid) x = 0;
  if (y < 0) y = grid - 1; else if (y >= grid) y = 0;
  return { x, y };
}

export function isSelfCollision(head: Point, snake: Point[]): boolean {
  return snake.some(p => p.x === head.x && p.y === head.y);
}

export function isOppositeDir(a: Dir, b: Dir): boolean {
  return (a === 'up'    && b === 'down')  ||
         (a === 'down'  && b === 'up')    ||
         (a === 'left'  && b === 'right') ||
         (a === 'right' && b === 'left');
}

export function isBonusCollision(head: Point, bonus: Bonus | null): boolean {
  return bonus !== null && head.x === bonus.x && head.y === bonus.y;
}

/** Не суммируется: таймер перезапускается, не прибавляется. Slow и Speed взаимно гасятся. */
export function applyBonus(type: BonusType, now: number, timers: Timers): Timers {
  const until = now + BONUS_DURATION_MS;
  switch (type) {
    case 'slow':     return { ...timers, slowUntil: until,     speedUntil: 0           };
    case 'speed':    return { ...timers, speedUntil: until,    slowUntil: 0            };
    case 'wallpass': return { ...timers, wallpassUntil: until                          };
  }
}

export function currentStepMs(now: number, timers: Timers): number {
  if (now < timers.speedUntil) return SPEED_STEP_MS;
  if (now < timers.slowUntil)  return SLOW_STEP_MS;
  return NORMAL_STEP_MS;
}

export function randomFreeCell(occupied: Point[], grid = GRID, rng: () => number = Math.random): Point {
  for (let i = 0; i < 1000; i++) {
    const x = Math.floor(rng() * grid);
    const y = Math.floor(rng() * grid);
    if (!occupied.some(p => p.x === x && p.y === y)) return { x, y };
  }
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      if (!occupied.some(p => p.x === x && p.y === y)) return { x, y };
    }
  }
  return { x: 0, y: 0 };
}

export function shouldSpawnBonus(rng: () => number = Math.random): boolean {
  return rng() < BONUS_SPAWN_CHANCE;
}

export function pickBonusType(rng: () => number = Math.random): BonusType {
  return BONUS_TYPES[Math.floor(rng() * BONUS_TYPES.length)];
}