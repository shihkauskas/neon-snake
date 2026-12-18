import { useEffect, useRef, useState } from 'react';
import {
  GRID, CELL, BONUS_DURATION_MS, BONUS_COLORS,
  type Point, type Dir, type Bonus, type Timers,
  nextHead, isWallCollision, wrapPoint, isSelfCollision,
  isOppositeDir, isBonusCollision, applyBonus, currentStepMs,
  randomFreeCell, shouldSpawnBonus, pickBonusType,
} from './game';
import { marked } from 'marked';

const KEY_MAP: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [timers, setTimers] = useState({ slow: 0, speed: 0, wallpass: 0 });
  const [showReadme, setShowReadme] = useState(false);
  const [readmeContent, setReadmeContent] = useState<string | null>(null);
  const [readmeLoading, setReadmeLoading] = useState(false);

  const snakeRef = useRef<Point[]>([{ x: 10, y: 10 }]);
  const dirRef = useRef<Dir>('right');
  const nextDirRef = useRef<Dir>('right');
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const bonusRef = useRef<Bonus | null>(null);
  const slowUntilRef = useRef(0);
  const speedUntilRef = useRef(0);
  const wallpassUntilRef = useRef(0);

  const reset = () => {
    snakeRef.current = [{ x: 10, y: 10 }];
    dirRef.current = 'right';
    nextDirRef.current = 'right';
    foodRef.current = { x: 15, y: 10 };
    bonusRef.current = null;
    slowUntilRef.current = 0;
    speedUntilRef.current = 0;
    wallpassUntilRef.current = 0;
    setScore(0);
    setGameOver(false);
    setTimers({ slow: 0, speed: 0, wallpass: 0 });
    setRunning(true);
  };
  const openReadme = async () => {
  setShowReadme(true);
  if (readmeContent !== null) return;
  setReadmeLoading(true);
  try {
    const res = await fetch('/README.md');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setReadmeContent(await res.text());
  } catch (e) {
    setReadmeContent(
      `Не удалось загрузить README.md\n\n${e instanceof Error ? e.message : String(e)}`
    );
  } finally {
    setReadmeLoading(false);
  }
};
  useEffect(() => {
  if (!showReadme) return;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setShowReadme(false);
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}, [showReadme]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const nd = KEY_MAP[e.key];
      if (!nd) return;
      e.preventDefault();
      if (isOppositeDir(nextDirRef.current, nd)) return;
      nextDirRef.current = nd;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTimers({
        slow:     Math.ceil(Math.max(0, slowUntilRef.current - now) / 1000),
        speed:    Math.ceil(Math.max(0, speedUntilRef.current - now) / 1000),
        wallpass: Math.ceil(Math.max(0, wallpassUntilRef.current - now) / 1000),
      });
    }, 200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let rafId = 0;
    let lastStep = performance.now();
    let alive = true;

    const die = () => {
      slowUntilRef.current = 0;
      speedUntilRef.current = 0;
      wallpassUntilRef.current = 0;
      setRunning(false);
      setGameOver(true);
    };

    const step = () => {
      dirRef.current = nextDirRef.current;
      let nh = nextHead(snakeRef.current[0], dirRef.current);
      const now = Date.now();

      if (now < wallpassUntilRef.current) {
        nh = wrapPoint(nh);
      } else if (isWallCollision(nh)) {
        die();
        return;
      }

      if (isSelfCollision(nh, snakeRef.current)) {
        die();
        return;
      }

      snakeRef.current = [nh, ...snakeRef.current];

      if (isBonusCollision(nh, bonusRef.current)) {
        const nextTimers = applyBonus(bonusRef.current!.type, now, {
          slowUntil: slowUntilRef.current,
          speedUntil: speedUntilRef.current,
          wallpassUntil: wallpassUntilRef.current,
        });
        slowUntilRef.current = nextTimers.slowUntil;
        speedUntilRef.current = nextTimers.speedUntil;
        wallpassUntilRef.current = nextTimers.wallpassUntil;
        bonusRef.current = null;
      }

      if (nh.x === foodRef.current.x && nh.y === foodRef.current.y) {
        setScore(s => s + 1);
        const blocked = [...snakeRef.current];
        if (bonusRef.current) blocked.push({ x: bonusRef.current.x, y: bonusRef.current.y });
        foodRef.current = randomFreeCell(blocked);

        if (!bonusRef.current && shouldSpawnBonus()) {
          const pos = randomFreeCell([...snakeRef.current, foodRef.current]);
          bonusRef.current = { ...pos, type: pickBonusType() };
        }
      } else {
        snakeRef.current.pop();
      }
    };

    const drawDiamond = (x: number, y: number, r: number) => {
      const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
      ctx.closePath(); ctx.fill();
    };
    const drawTriangle = (x: number, y: number, r: number) => {
      const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy + r * 0.8);
      ctx.lineTo(cx - r, cy + r * 0.8);
      ctx.closePath(); ctx.fill();
    };
    const drawHexagon = (x: number, y: number, r: number) => {
      const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    };

    const draw = () => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(0,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL + 0.5, 0);
        ctx.lineTo(i * CELL + 0.5, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL + 0.5);
        ctx.lineTo(canvas.width, i * CELL + 0.5); ctx.stroke();
      }

      const now = Date.now();
      const isSlow = now < slowUntilRef.current;
      const isSpeed = now < speedUntilRef.current;
      const isWall = now < wallpassUntilRef.current;
      let snakeColor = '#00ffff';
      if (isSpeed) snakeColor = '#00ff66';
      else if (isSlow) snakeColor = '#ffdd00';
      else if (isWall) snakeColor = '#aa66ff';

      if (isWall) {
        ctx.strokeStyle = 'rgba(170,102,255,0.6)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
        ctx.setLineDash([]);
      }

      ctx.shadowColor = snakeColor;
      ctx.shadowBlur = 15;
      ctx.fillStyle = snakeColor;
      snakeRef.current.forEach((p, i) => {
        ctx.globalAlpha = i === 0 ? 1 : 0.75;
        ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2);
      });
      ctx.globalAlpha = 1;

      ctx.shadowColor = '#ff00ff';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#ff00ff';
      ctx.fillRect(foodRef.current.x * CELL + 3, foodRef.current.y * CELL + 3, CELL - 6, CELL - 6);

      if (bonusRef.current) {
        const b = bonusRef.current;
        ctx.shadowColor = BONUS_COLORS[b.type];
        ctx.shadowBlur = 20;
        ctx.fillStyle = BONUS_COLORS[b.type];
        const r = CELL / 2 - 3;
        if (b.type === 'slow') drawDiamond(b.x, b.y, r);
        else if (b.type === 'speed') drawTriangle(b.x, b.y, r);
        else drawHexagon(b.x, b.y, r);
      }
      ctx.shadowBlur = 0;
    };

    const loop = (ts: number) => {
      if (!alive) return;
      const stepMs = currentStepMs(Date.now(), {
        slowUntil: slowUntilRef.current,
        speedUntil: speedUntilRef.current,
        wallpassUntil: wallpassUntilRef.current,
      });
      if (running && ts - lastStep >= stepMs) {
        step();
        lastStep = ts;
      }
      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(rafId); };
  }, [running]);

  return (
    <div className="wrap">
      <h1>Neon Snake</h1>
      <div className="byline">by ivan</div>
      <div className="hud">
        <span>Score: {score}</span>
        <span>Len: {snakeRef.current.length}</span>
      </div>
      <div className="hud effects">
        {timers.slow > 0     && <span className="slow">SLOW {timers.slow}s</span>}
        {timers.speed > 0    && <span className="speed">FAST {timers.speed}s</span>}
        {timers.wallpass > 0 && <span className="wallpass">PASS {timers.wallpass}s</span>}
      </div>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} width={GRID * CELL} height={GRID * CELL} />
        {gameOver && <div className="over">GAME OVER</div>}
      </div>
      <button onClick={reset}>{running ? 'Restart' : gameOver ? 'Play again' : 'Start'}</button>
      <button onClick={openReadme}>README</button>
      <div className="hint">
        WASD / ← ↑ → ↓ · ◆ slow ▲ fast ⬢ pass · build {import.meta.env.VITE_COMMIT_SHA ?? 'dev'}
      </div>

{showReadme && (
  <div className="readme-modal" onClick={() => setShowReadme(false)}>
    <div className="readme-content" onClick={(e) => e.stopPropagation()}>
      <button
        className="readme-close"
        onClick={() => setShowReadme(false)}
        aria-label="Close"
      >
        ×
      </button>
      {readmeLoading
        ? <div className="readme-loading">Loading…</div>
        : <div
            className="readme-md"
            dangerouslySetInnerHTML={{ __html: marked.parse(readmeContent ?? '') as string }}
          />}     
    </div>
  </div>
)}
    </div>
  );
}