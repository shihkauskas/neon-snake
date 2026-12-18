import { describe, it, expect } from 'vitest';
import {
  nextHead, isWallCollision, wrapPoint, isSelfCollision, isOppositeDir,
  isBonusCollision, applyBonus, currentStepMs, randomFreeCell,
  shouldSpawnBonus, pickBonusType,
  GRID, NORMAL_STEP_MS, SLOW_STEP_MS, SPEED_STEP_MS,
  BONUS_DURATION_MS, BONUS_SPAWN_CHANCE,
  type Point, type Timers,
} from './game';

const emptyTimers: Timers = { slowUntil: 0, speedUntil: 0, wallpassUntil: 0 };

describe('nextHead', () => {
  it('moves up',    () => expect(nextHead({ x: 5, y: 5 }, 'up')).toEqual({ x: 5, y: 4 }));
  it('moves down',  () => expect(nextHead({ x: 5, y: 5 }, 'down')).toEqual({ x: 5, y: 6 }));
  it('moves left',  () => expect(nextHead({ x: 5, y: 5 }, 'left')).toEqual({ x: 4, y: 5 }));
  it('moves right', () => expect(nextHead({ x: 5, y: 5 }, 'right')).toEqual({ x: 6, y: 5 }));
});

describe('isWallCollision', () => {
  it('left wall',   () => expect(isWallCollision({ x: -1, y: 5 })).toBe(true));
  it('right wall',  () => expect(isWallCollision({ x: GRID, y: 5 })).toBe(true));
  it('top wall',    () => expect(isWallCollision({ x: 5, y: -1 })).toBe(true));
  it('bottom wall', () => expect(isWallCollision({ x: 5, y: GRID })).toBe(true));
  it('corner 0,0 is not wall',         () => expect(isWallCollision({ x: 0, y: 0 })).toBe(false));
  it('last cell is not wall',          () => expect(isWallCollision({ x: GRID - 1, y: GRID - 1 })).toBe(false));
  it('middle is not wall',             () => expect(isWallCollision({ x: 10, y: 10 })).toBe(false));
});

describe('wrapPoint', () => {
  it('wraps left edge',    () => expect(wrapPoint({ x: -1, y: 5 })).toEqual({ x: GRID - 1, y: 5 }));
  it('wraps right edge',   () => expect(wrapPoint({ x: GRID, y: 5 })).toEqual({ x: 0, y: 5 }));
  it('wraps top edge',     () => expect(wrapPoint({ x: 5, y: -1 })).toEqual({ x: 5, y: GRID - 1 }));
  it('wraps bottom edge',  () => expect(wrapPoint({ x: 5, y: GRID })).toEqual({ x: 5, y: 0 }));
  it('leaves middle',      () => expect(wrapPoint({ x: 10, y: 10 })).toEqual({ x: 10, y: 10 }));
  it('wraps diagonal corner', () => expect(wrapPoint({ x: -1, y: GRID })).toEqual({ x: GRID - 1, y: 0 }));
});

describe('isSelfCollision', () => {
  const snake: Point[] = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
  it('detects head cell',  () => expect(isSelfCollision({ x: 5, y: 5 }, snake)).toBe(true));
  it('detects body cell',  () => expect(isSelfCollision({ x: 3, y: 5 }, snake)).toBe(true));
  it('free cell ok',       () => expect(isSelfCollision({ x: 6, y: 5 }, snake)).toBe(false));
  it('empty snake ok',     () => expect(isSelfCollision({ x: 0, y: 0 }, [])).toBe(false));
});

describe('isOppositeDir', () => {
  it('up vs down',    () => expect(isOppositeDir('up', 'down')).toBe(true));
  it('down vs up',    () => expect(isOppositeDir('down', 'up')).toBe(true));
  it('left vs right', () => expect(isOppositeDir('left', 'right')).toBe(true));
  it('right vs left', () => expect(isOppositeDir('right', 'left')).toBe(true));
  it('same dir',      () => expect(isOppositeDir('up', 'up')).toBe(false));
  it('perpendicular', () => expect(isOppositeDir('up', 'left')).toBe(false));
});

describe('isBonusCollision', () => {
  const bonus = { x: 5, y: 5, type: 'slow' as const };
  it('hit',     () => expect(isBonusCollision({ x: 5, y: 5 }, bonus)).toBe(true));
  it('miss',    () => expect(isBonusCollision({ x: 6, y: 5 }, bonus)).toBe(false));
  it('no bonus', () => expect(isBonusCollision({ x: 5, y: 5 }, null)).toBe(false));
});

describe('applyBonus', () => {
  const now = 1000;

  it('slow sets slowUntil, clears speedUntil', () => {
    const r = applyBonus('slow', now, { slowUntil: 0, speedUntil: 5000, wallpassUntil: 0 });
    expect(r.slowUntil).toBe(now + BONUS_DURATION_MS);
    expect(r.speedUntil).toBe(0);
  });

  it('speed sets speedUntil, clears slowUntil', () => {
    const r = applyBonus('speed', now, { slowUntil: 5000, speedUntil: 0, wallpassUntil: 0 });
    expect(r.speedUntil).toBe(now + BONUS_DURATION_MS);
    expect(r.slowUntil).toBe(0);
  });

  it('wallpass preserves slow/speed', () => {
    const r = applyBonus('wallpass', now, { slowUntil: 5000, speedUntil: 7000, wallpassUntil: 0 });
    expect(r.wallpassUntil).toBe(now + BONUS_DURATION_MS);
    expect(r.slowUntil).toBe(5000);
    expect(r.speedUntil).toBe(7000);
  });

  it('does not accumulate — resets timer', () => {
    const r = applyBonus('slow', 5000, { slowUntil: 8000, speedUntil: 0, wallpassUntil: 0 });
    // 5000 + 10000 = 15000, NOT 8000 + 10000 = 18000
    expect(r.slowUntil).toBe(15000);
  });
});

describe('currentStepMs', () => {
  it('normal by default', () => expect(currentStepMs(1000, emptyTimers)).toBe(NORMAL_STEP_MS));
  it('slow active', () => expect(currentStepMs(1000, { ...emptyTimers, slowUntil: 5000 })).toBe(SLOW_STEP_MS));
  it('speed active', () => expect(currentStepMs(1000, { ...emptyTimers, speedUntil: 5000 })).toBe(SPEED_STEP_MS));
  it('speed wins over slow', () => {
    expect(currentStepMs(1000, { slowUntil: 5000, speedUntil: 5000, wallpassUntil: 0 })).toBe(SPEED_STEP_MS);
  });
  it('expired ignored', () => expect(currentStepMs(1000, { ...emptyTimers, slowUntil: 500 })).toBe(NORMAL_STEP_MS));
});

describe('randomFreeCell', () => {
  it('returns free cell', () => {
    const occupied: Point[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    const cell = randomFreeCell(occupied);
    expect(occupied.some(p => p.x === cell.x && p.y === cell.y)).toBe(false);
  });
  it('deterministic rng → first cell', () => {
    expect(randomFreeCell([], 20, () => 0)).toEqual({ x: 0, y: 0 });
  });
  it('falls back to scan when random collides', () => {
    expect(randomFreeCell([{ x: 0, y: 0 }], 20, () => 0)).toEqual({ x: 1, y: 0 });
  });
});

describe('shouldSpawnBonus', () => {
  it('true below threshold',  () => expect(shouldSpawnBonus(() => BONUS_SPAWN_CHANCE - 0.01)).toBe(true));
  it('false above threshold', () => expect(shouldSpawnBonus(() => BONUS_SPAWN_CHANCE + 0.01)).toBe(false));
});

describe('pickBonusType', () => {
  it('slow at 0',       () => expect(pickBonusType(() => 0)).toBe('slow'));
  it('speed at 0.4',    () => expect(pickBonusType(() => 0.4)).toBe('speed'));
  it('wallpass at 0.8', () => expect(pickBonusType(() => 0.8)).toBe('wallpass'));
});