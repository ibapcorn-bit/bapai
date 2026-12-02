import React, { useEffect, useRef, useState } from 'react';

interface IntroSplashProps {
  brandTitle?: string;
  onFinish: () => void;
}

const LOG_STEPS: [number, string][] = [
  [0.4, 'boot field engine'],
  [1.2, 'load 13 scenes'],
  [2.0, 'route packets'],
  [2.8, 'sync dashboards'],
  [3.6, 'system online'],
];

const EXIT_DURATION_MS = 900;
const col = (h: number, a = 1, l = 65) => `hsla(${h},95%,${l}%,${a})`;

export function IntroSplash({ brandTitle = 'AI / OPS', onFinish }: IntroSplashProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exitingRef = useRef(false);
  const exitStartRef = useRef(0);
  const finishTimerRef = useRef<number | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const [exiting, setExiting] = useState(false);
  const [typedTitle, setTypedTitle] = useState('');
  const [visibleLogs, setVisibleLogs] = useState<[number, string][]>([]);
  const [progressPct, setProgressPct] = useState(0);
  const [readyPrompt, setReadyPrompt] = useState(false);

  const dismiss = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    exitStartRef.current = performance.now();
    setExiting(true);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = reduced ? 200 : EXIT_DURATION_MS;
    finishTimerRef.current = window.setTimeout(() => {
      onFinishRef.current();
    }, delay);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!exitingRef.current) {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ig = cv.getContext('2d');
    if (!ig) return;

    const R = Math.random;
    const S = Math.sin;
    const C = Math.cos;
    const TAU = Math.PI * 2;

    let iw = window.innerWidth;
    let ih = window.innerHeight;

    const resize = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      iw = cv.clientWidth || window.innerWidth;
      ih = cv.clientHeight || window.innerHeight;
      cv.width = iw * d;
      cv.height = ih * d;
      ig.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 1100 }, () => {
      const a = R() * TAU;
      return {
        sx: R(),
        sy: R(),
        a,
        q: 0.55 + R() * 0.6,
        h: R() * 150 + 180,
        s: R(),
        drift: 0.55 + R() * 1.45,
        twist: (R() - 0.5) * 0.9,
      };
    });

    const titleText = brandTitle || 'AI / OPS';
    const t0 = performance.now();
    let lastShownCount = 0;
    let lastTitleLen = -1;
    let promptShown = false;
    let rafId = 0;
    let lastPosTime = t0;

    const frame = (now: number) => {
      const freezeT = exitingRef.current ? exitStartRef.current : now;
      const t = (freezeT - t0) / 1000;
      const exitElapsed = exitingRef.current ? (now - exitStartRef.current) / 1000 : 0;
      const exitP = Math.min(1, exitElapsed / (EXIT_DURATION_MS / 1000));
      const dt = Math.min(0.05, (now - lastPosTime) / 1000);
      lastPosTime = now;

      if (exitingRef.current) {
        // Erase background cleanly so dispersed glowing particles fade over the live stage
        ig.globalCompositeOperation = 'destination-out';
        ig.fillStyle = `rgba(0,0,0,${(0.18 + exitP * 0.22).toFixed(3)})`;
        ig.fillRect(0, 0, iw, ih);
        ig.globalCompositeOperation = 'lighter';
      } else {
        ig.globalCompositeOperation = 'source-over';
        ig.fillStyle = 'rgba(4,5,8,0.22)';
        ig.fillRect(0, 0, iw, ih);
        ig.globalCompositeOperation = 'lighter';
      }

      const e = Math.min(1, Math.max(0, (t - 0.2) / 3));
      const ee = e * e * (3 - 2 * e);
      const cx = iw / 2;
      const cy = ih / 2;
      const rr = Math.min(iw * 0.42, ih * 0.5);
      const scatterEase = exitP * exitP;
      const fadeMul = Math.max(0, 1 - Math.pow(exitP, 1.35));

      if (fadeMul > 0.01) {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const an = p.a + t * (0.3 + p.s * 0.25) * ee + p.twist * exitP * 1.4;
          const baseTx = cx + C(an) * rr * p.q * 1.1;
          const baseTy = cy + S(an) * rr * p.q * 0.4;
          let x = p.sx * iw + (baseTx - p.sx * iw) * ee;
          let y = p.sy * ih + (baseTy - p.sy * ih) * ee;

          if (exitingRef.current) {
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.hypot(dx, dy) || 1;
            const burst = scatterEase * rr * p.drift * 1.35;
            x += (dx / dist) * burst + C(an + 1.1) * exitP * 28 * dt * 60 * 0.08;
            y += (dy / dist) * burst + S(an + 1.1) * exitP * 28 * dt * 60 * 0.08;
          }

          const alpha = (0.35 + 0.55 * ee) * fadeMul;
          const size = (1 + ee * 1.6) * (1 - exitP * 0.45);
          ig.fillStyle = col(p.h, alpha, 65);
          ig.fillRect(x, y, size, size);
        }

        const gr = ig.createRadialGradient(cx, cy, 0, cx, cy, rr * (0.9 + exitP * 0.5));
        gr.addColorStop(0, col(300, 0.22 * ee * fadeMul, 60));
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ig.fillStyle = gr;
        ig.fillRect(0, 0, iw, ih);
      }

      if (!exitingRef.current) {
        const nextTitleLen = Math.min(
          titleText.length,
          Math.max(0, Math.floor((t - 1) / 0.12))
        );
        if (nextTitleLen !== lastTitleLen) {
          lastTitleLen = nextTitleLen;
          setTypedTitle(titleText.slice(0, nextTitleLen));
        }

        let nextCount = 0;
        for (let i = 0; i < LOG_STEPS.length; i++) {
          if (t >= LOG_STEPS[i][0]) nextCount = i + 1;
        }
        if (nextCount !== lastShownCount) {
          lastShownCount = nextCount;
          setVisibleLogs(LOG_STEPS.slice(Math.max(0, nextCount - 4), nextCount));
        }

        setProgressPct(Math.min(100, (t / 4) * 100));

        if (t > 4.2 && !promptShown) {
          promptShown = true;
          setReadyPrompt(true);
        }

        if (t > 8) {
          dismiss();
        }
      }

      if (!exitingRef.current || exitP < 1) {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [brandTitle]);

  return (
    <div
      role="dialog"
      aria-label="Workspace boot intro"
      onClick={dismiss}
      className={`fixed inset-0 z-[99] flex items-center justify-center select-none ${
        exiting ? 'pointer-events-none' : 'cursor-pointer'
      }`}
    >
      {/* Backdrop layer fades cleanly while dispersed particles remain luminous above the stage */}
      <div
        className={`absolute inset-0 bg-[#040508] transition-opacity duration-700 ${
          exiting ? 'opacity-0' : 'opacity-100'
        }`}
      />

      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block pointer-events-none" />

      <div
        className={`relative z-10 text-center w-[min(560px,90vw)] font-mono transition-all duration-500 ${
          exiting ? 'opacity-0 scale-[1.03]' : 'opacity-100 scale-100'
        }`}
      >
        <div
          className="text-[clamp(28px,8.5vw,74px)] tracking-[0.26em] sm:tracking-[0.3em] mr-[-0.26em] sm:mr-[-0.3em] text-white min-h-[1.2em]"
          style={{ textShadow: '0 0 30px #7fe9ff, 0 0 60px #ff6edc' }}
        >
          {typedTitle}
        </div>

        <div className="text-[#5b6676] text-left h-[84px] my-[18px] mb-[10px] text-[11px] sm:text-[12px] overflow-hidden leading-relaxed">
          {visibleLogs.map(([, label]) => (
            <div key={label}>
              <b className="text-[#7fe9ff] font-normal">&gt;</b> {label}{' '}
              {'·'.repeat(Math.max(2, 22 - label.length))}{' '}
              <b className="text-[#7fe9ff] font-normal">ok</b>
            </div>
          ))}
        </div>

        <div className="h-[2px] bg-[#161b26] w-full overflow-hidden">
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg,#7fe9ff,#ff6edc,#ffc850)',
            }}
          />
        </div>

        <div
          className={`mt-[18px] text-white tracking-[0.18em] sm:tracking-[0.2em] text-[10px] sm:text-[11px] transition-opacity ${
            readyPrompt ? 'opacity-100 animate-pulse' : 'opacity-0'
          }`}
        >
          TAP, CLICK OR PRESS ANY KEY TO ENTER
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
        className={`absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 min-h-[38px] px-3.5 py-1.5 border border-[#161b26] bg-[#040508]/80 text-[#5b6676] hover:text-white hover:border-white/25 font-mono text-[11px] tracking-[0.12em] cursor-pointer transition-opacity duration-300 ${
          exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        SKIP &#9656;
      </button>
    </div>
  );
}
