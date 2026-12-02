import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { VisualMode } from '../types';

export interface AiOpsModeSpec {
  id: VisualMode;
  key: string;
  name: string;
  formula: string;
  caption: string;
  h: [number, number, number, number];
  shortcut: string;
  planar?: boolean;
  delivery?: boolean;
}

export const AI_OPS_MODES: AiOpsModeSpec[] = [
  { id: 'live', key: 'LIVE', name: 'TORUS / CONTEXT RING', formula: 'v = ∇ × A', caption: '264 flow paths', h: [180, 195, 290, 320], shortcut: '1' },
  { id: 'agents', key: 'AGENTS', name: 'ORB / PARALLEL AGENTS', formula: 'Σ ψᵢ → agents', caption: 'parallel agents', h: [300, 320, 280, 340], shortcut: '2' },
  { id: 'skills', key: 'SKILLS', name: 'GRAPH / SECOND BRAIN', formula: 'G = (V, E)', caption: '144 linked notes', h: [42, 35, 28, 50], shortcut: '3' },
  { id: 'terrain', key: 'TERRAIN', name: 'WAVE / EVENT FIELD', formula: 'φ = sin(kx−ωt)+cos(ky+ωt)', caption: 'superposed wavefronts', h: [170, 200, 230, 260], shortcut: '4' },
  { id: 'knot', key: 'KNOT', name: 'KNOT / ORBITAL SYSTEM', formula: 'y(u+2π) = y(u)', caption: 'luminous section rings', h: [90, 120, 60, 150], shortcut: '5', delivery: true },
  { id: 'field', key: 'FIELD', name: 'VECTOR / SIGNAL ENGINE', formula: '∇·v = 0', caption: '264 flow paths', h: [280, 300, 320, 260], shortcut: '6', delivery: true },
  { id: 'signals', key: 'SIGNALS', name: 'LANDSCAPE / SIGNALS', formula: 'f(x,t) → signal', caption: 'beams routed to terrain', h: [45, 170, 300, 205], shortcut: '7', planar: true, delivery: true },
  { id: 'routes', key: 'ROUTES', name: 'CLAUDE.md / ROUTE BUNDLE', formula: 'A ∈ Rⁿ · converge', caption: 'routes converge', h: [32, 40, 25, 48], shortcut: '8', planar: true, delivery: true },
  { id: 'rings', key: 'RINGS', name: 'SPIRAL / LOG FIELD', formula: 'r(θ,t) = a + bθ', caption: 'spiral log field', h: [125, 140, 100, 160], shortcut: '9', planar: true },
  { id: 'gyroid', key: 'GYROID', name: 'GYROID / ZERO SURFACE', formula: 'sin x cos y + sin y cos z + sin z cos x = 0', caption: 'implicit geometry', h: [20, 350, 35, 340], shortcut: '0' },
  { id: 'graph', key: 'GRAPH', name: 'ROUTING / DECISION GRAPH', formula: 'A → Aᵢ · traverse / resolve', caption: 'active path propagated', h: [320, 300, 340, 280], shortcut: 'G', planar: true, delivery: true },
  { id: 'hopf', key: 'HOPF', name: 'SPACE / HOPF FIBRATION', formula: 'S³ → S² · interlinked fibers', caption: '70 stereographic fibers', h: [95, 120, 280, 70], shortcut: 'H', delivery: true },
  { id: 'cost', key: 'COST', name: 'COST MONITOR / BEAMS', formula: 'cost · latency · tokens', caption: '−256ms / 8.45', h: [325, 335, 300, 345], shortcut: 'C', planar: true, delivery: true },
];

export const hslCol = (h: number, a = 1, l = 62) => `hsla(${h},95%,${l}%,${a})`;

interface AiShardSpec {
  name: string;
  hue: number;
  parts: string[];
}

const AI_CARRIER_SHARDS: AiShardSpec[] = [
  { name: 'ChatGPT', hue: 156, parts: ['attn', 'gpt-4o', 'tools', 'ctx'] },
  { name: 'Gemini', hue: 198, parts: ['ctx-2m', 'flash', 'vision', 'ground'] },
  { name: 'Claude', hue: 26, parts: ['reason', 'plan', 'sonnet', 'code'] },
  { name: 'Llama', hue: 268, parts: ['weights', 'kv-cache', 'shard', 'infer'] },
  { name: 'DeepSeek', hue: 224, parts: ['moe', 'r1-step', 'route', 'fp8'] },
  { name: 'Grok', hue: 342, parts: ['stream', 'synth', 'token', 'eval'] },
  { name: 'Mistral', hue: 44, parts: ['sparse', 'embed', 'chunk', 'edge'] },
  { name: 'Qwen', hue: 174, parts: ['coder', 'q-head', 'align', 'vocab'] },
];

const SHARD_MODES = new Set<VisualMode>([
  'live',
  'knot',
  'field',
  'signals',
  'routes',
  'graph',
  'hopf',
  'cost',
]);

interface LinePath {
  p: [number, number, number][];
  b: number;
  pu?: number;
}

interface ShardTransfer {
  sx: number;
  sy: number;
  cxOff: number;
  cyOff: number;
  p: number;
  hue: number;
  label: string;
}

interface CoreRipple {
  p: number;
  hue: number;
}

interface AiOpsStageProps {
  mode: VisualMode;
  isStreaming: boolean;
  autoCycle: boolean;
  showGrid?: boolean;
  lightTheme?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onModeCycleNext?: () => void;
  activeModelLabel: string;
  mainAiName?: string;
}

export function AiOpsStage({
  mode,
  isStreaming,
  autoCycle,
  showGrid = true,
  lightTheme = false,
  isExpanded = false,
  onToggleExpand,
  onModeCycleNext,
  activeModelLabel,
  mainAiName = 'OMNI·AI',
}: AiOpsStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const capRef = useRef<HTMLDivElement | null>(null);

  const modeIdx = Math.max(
    0,
    AI_OPS_MODES.findIndex((m) => m.id === mode)
  );
  const modeSpec = AI_OPS_MODES[modeIdx];

  const stateRef = useRef({
    modeIdx,
    isStreaming,
    autoCycle,
    lightTheme,
    isExpanded,
    mainAiName: mainAiName.trim() || 'OMNI·AI',
    mx: 0,
    my: 0,
    tx: 0,
    ty: 0,
    zoom: 1,
    targetZoom: 1,
    drag: false,
    lx: 0,
    ly: 0,
    T: 0,
    at: 0,
    dlv: 0,
    coreIngest: 0,
    corePulse: 0,
    lastIngestText: '',
    lastIngestHue: 192,
    livePu: Array(16).fill(-1) as number[],
    transfers: [] as ShardTransfer[],
    ripples: [] as CoreRipple[],
    P: [[], [], [], []] as [number, number, number][][],
    L: [] as LinePath[],
    E: [] as [number, number][],
    NODES: [] as [number, number, number][],
    nodeNames: [
      'CLAUDE.md',
      'memory.md',
      'rules/',
      'skills/',
      'inbox/',
      'decisions.md',
      'projects/',
      'people/',
      'outs/',
      'index.md',
    ],
  });

  const cycleCallbackRef = useRef(onModeCycleNext);
  cycleCallbackRef.current = onModeCycleNext;

  const [reducedMotion, setReducedMotion] = useState(false);
  const [zoomDisplay, setZoomDisplay] = useState(100);

  const adjustZoom = (delta: number) => {
    const next = Math.min(2.4, Math.max(0.55, Number((stateRef.current.targetZoom + delta).toFixed(2))));
    stateRef.current.targetZoom = next;
    setZoomDisplay(Math.round(next * 100));
  };

  const resetCamera = () => {
    stateRef.current.tx = 0;
    stateRef.current.ty = 0;
    stateRef.current.targetZoom = 1;
    setZoomDisplay(100);
  };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const buildGeometry = (idx: number) => {
    const s = stateRef.current;
    const modeId = AI_OPS_MODES[idx]?.id ?? 'live';
    const R = Math.random;
    const TAU = Math.PI * 2;
    const S = Math.sin;
    const C = Math.cos;

    s.dlv = 0;
    s.coreIngest = 0;
    s.corePulse = 0;
    s.lastIngestText = '';
    s.lastIngestHue = AI_OPS_MODES[idx]?.h[0] ?? 192;
    s.livePu = Array(16).fill(-1);
    s.transfers = [];
    s.ripples = [];
    s.P = [[], [], [], []];
    s.L = [];
    s.E = [];
    s.NODES = [];

    if (modeId === 'live') {
      for (let i = 0; i < 7000; i++) {
        const u = R() * TAU;
        const v = R() * TAU;
        const r = 1.1 + 0.34 * C(v + u * 6);
        s.P[((u / TAU) * 4) | 0].push([r * C(u), 0.34 * S(v + u * 6) * 0.7, r * S(u)]);
      }
    } else if (modeId === 'agents') {
      for (let i = 0; i < 6000; i++) {
        const a = R() * TAU;
        const r = 0.95 + R() * R() * 1.7;
        s.P[r < 1.4 ? 0 : r < 1.9 ? 1 : r < 2.4 ? 2 : 3].push([
          r * C(a),
          (R() - 0.5) * 0.22 * r,
          r * S(a),
        ]);
      }
      for (let i = 0; i < 1200; i++) {
        const a = R() * TAU;
        const b = Math.acos(2 * R() - 1);
        const r = 0.72 * Math.pow(R(), 0.3);
        s.P[R() < 0.5 ? 0 : 1].push([r * S(b) * C(a), r * C(b), r * S(b) * S(a)]);
      }
    } else if (modeId === 'skills') {
      for (let i = 0; i < 90; i++) {
        const p: [number, number, number] = [(R() - 0.5) * 3.6, (R() - 0.5) * 2.4, (R() - 0.5) * 3.6];
        s.P[i % 4].push(p);
        s.NODES.push(p);
      }
      for (let i = 0; i < 90; i++) {
        let n = 1 + ((R() * 3) | 0);
        while (n--) s.E.push([i, i < 30 ? (R() * 30) | 0 : (R() * 90) | 0]);
      }
    } else if (modeId === 'knot') {
      for (let k = 0; k < 44; k++) {
        const th = (k / 44) * TAU;
        const pts: [number, number, number][] = [];
        for (let i = 0; i <= 220; i++) {
          const t = (i / 220) * TAU;
          const cx = (S(t) + 2 * S(2 * t)) * 0.6;
          const cy = (C(t) - 2 * C(2 * t)) * 0.6;
          const cz = -S(3 * t) * 0.9;
          const r = 0.2 + 0.05 * S(t * 5);
          pts.push([cx + r * C(th + 3 * t), cy + r * S(th + 3 * t), cz + r * C(th) * 0.8]);
        }
        s.L.push({ p: pts, b: k % 4 });
      }
    } else if (modeId === 'field') {
      for (let j = 0; j < 16; j++) {
        for (let f = 0; f < 14; f++) {
          const Lr = 0.8 + j * 0.16;
          const ph = (f / 14) * TAU;
          const pts: [number, number, number][] = [];
          for (let i = 1; i < 40; i++) {
            const th = 0.06 + (i / 40) * (Math.PI - 0.12);
            const r = Lr * Math.pow(S(th), 2);
            pts.push([r * S(th) * C(ph), r * C(th), r * S(th) * S(ph)]);
          }
          s.L.push({ p: pts, b: j % 4 });
        }
      }
    } else if (modeId === 'signals') {
      const bz = (a: number, b: number, c: number, t: number) =>
        a * (1 - t) * (1 - t) + 2 * b * (1 - t) * t + c * t * t;
      for (let i = 0; i < 56; i++) {
        const sx = (i / 55 - 0.5) * 3.4;
        const ex = (R() - 0.5) * 4.2 + sx * 0.2;
        const ez = (R() - 0.5) * 1.2;
        const ey = 0.75 + R() * 0.2;
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 24; k++) {
          const t = k / 24;
          pts.push([bz(sx, sx * 0.6, ex, t), bz(-1.6, -1.7, ey, t), bz(0, -0.3, ez, t)]);
        }
        s.L.push({ p: pts, b: i % 3 });
        s.P[i % 3].push(pts[24]);
      }
      for (let j = 0; j < 16; j++) {
        const pts: [number, number, number][] = [];
        const z = -0.8 + j * 0.11;
        for (let k = 0; k <= 50; k++) {
          const x = (k / 50 - 0.5) * 4.6;
          pts.push([x, 0.85 + 0.12 * S(x * 2.6 + j * 0.5) * C(j * 0.7) + j * 0.008, z]);
        }
        s.L.push({ p: pts, b: 3 });
      }
    } else if (modeId === 'routes') {
      const bz = (a: number, b: number, c: number, t: number) =>
        a * (1 - t) * (1 - t) + 2 * b * (1 - t) * t + c * t * t;
      const N = 26;
      for (let i = 0; i < N; i++) {
        const y = (i / (N - 1) - 0.5) * 2.6;
        const zz = ((i % 5) - 2) * 0.12;
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 30; k++) {
          const t = k / 30;
          pts.push([bz(-2.8, -1, 0, t), bz(y, y * 0.9, 0, t), zz]);
        }
        for (let k = 1; k <= 30; k++) {
          const t = k / 30;
          pts.push([bz(0, 1, 2.8, t), bz(0, y * 0.9, y, t), zz]);
        }
        s.L.push({ p: pts, b: i % 4 });
        s.P[0].push([-2.8, y, zz], [2.8, y, zz]);
      }
      s.P[1].push([0, 0, 0]);
    } else if (modeId === 'rings') {
      for (let r = 0; r < 34; r++) {
        const rad = 0.5 + r * 0.065;
        const a0 = R() * TAU;
        const len = 1 + R() * 4.5;
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 70; k++) {
          const an = a0 + (len * k) / 70;
          pts.push([rad * C(an) * 1.5, rad * S(an), S(r) * 0.1]);
        }
        s.L.push({ p: pts, b: r % 4 });
      }
      for (let i = 0; i < 90; i++) {
        const an = R() * TAU;
        const r0 = 0.5 + R() * 0.5;
        const r1 = r0 + 0.3 + R() * 1.4;
        s.L.push({
          p: [
            [r0 * C(an) * 1.5, r0 * S(an), 0],
            [r1 * C(an) * 1.5, r1 * S(an), 0],
          ],
          b: i % 4,
        });
      }
    } else if (modeId === 'gyroid') {
      let n = 0;
      for (let t = 0; t < 260000 && n < 6500; t++) {
        const x = (R() - 0.5) * TAU;
        const y = (R() - 0.5) * TAU;
        const z = (R() - 0.5) * TAU;
        if (Math.abs(S(x) * C(y) + S(y) * C(z) + S(z) * C(x)) < 0.05) {
          s.P[n++ % 4].push([x * 0.5, y * 0.5, z * 0.5]);
        }
      }
    } else if (modeId === 'graph') {
      const lay = [1, 3, 7, 16, 34];
      const pos: [number, number, number][][] = [];
      lay.forEach((c, l) => {
        pos[l] = [];
        for (let i = 0; i < c; i++) {
          const x = c === 1 ? 0 : (i / (c - 1) - 0.5) * (0.7 + l * 1.05);
          const y = -1.6 + l * 0.55;
          pos[l].push([x, y, 0]);
          s.P[l % 4].push([x, y, 0]);
        }
      });
      for (let l = 1; l < lay.length; l++) {
        pos[l].forEach((q, i) => {
          const par =
            pos[l - 1][Math.min(pos[l - 1].length - 1, Math.floor((i * pos[l - 1].length) / pos[l].length))];
          const pts: [number, number, number][] = [];
          for (let k = 0; k <= 14; k++) {
            const t = k / 14;
            const u = t * t * (3 - 2 * t);
            pts.push([par[0] + (q[0] - par[0]) * t, par[1] + (q[1] - par[1]) * u, 0]);
          }
          s.L.push({ p: pts, b: l % 2 });
        });
      }
      for (let i = 0; i < 40; i++) {
        const u = pos[4][(R() * 34) | 0];
        const v = pos[4][(R() * 34) | 0];
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 14; k++) {
          const t = k / 14;
          pts.push([u[0] + (v[0] - u[0]) * t, u[1] + 0.3 * S(Math.PI * t), 0]);
        }
        s.L.push({ p: pts, b: 2 });
      }
    } else if (modeId === 'hopf') {
      for (let ti = 0; ti < 5; ti++) {
        const th = 0.55 + ti * 0.5;
        for (let fi = 0; fi < 14; fi++) {
          const ph = (fi / 14) * TAU;
          const pts: [number, number, number][] = [];
          for (let k = 0; k <= 90; k++) {
            const t = (k / 90) * TAU;
            const x1 = C(th / 2) * C(t);
            const x2 = C(th / 2) * S(t);
            const x3 = S(th / 2) * C(t + ph);
            const x4 = S(th / 2) * S(t + ph);
            const d = Math.max(1 - x4, 0.45);
            pts.push([(x1 / d) * 0.7, (x2 / d) * 0.7, (x3 / d) * 0.7]);
          }
          s.L.push({ p: pts, b: ti % 4 });
        }
      }
    } else if (modeId === 'cost') {
      for (let i = 0; i < 9; i++) {
        for (let o = 0; o < 4; o++) {
          const x = (i / 8 - 0.5) * 4.2 + (o - 1.5) * 0.05;
          const pts: [number, number, number][] = [];
          for (let k = 0; k <= 24; k++) {
            pts.push([x, -1.8 + (k / 24) * 3.6, 0]);
          }
          s.L.push({ p: pts, b: o % 2 });
        }
      }
    }
  };

  useEffect(() => {
    stateRef.current.modeIdx = modeIdx;
    stateRef.current.at = 0;
    buildGeometry(modeIdx);
  }, [modeIdx]);

  useEffect(() => {
    stateRef.current.isStreaming = isStreaming;
    stateRef.current.autoCycle = autoCycle;
    stateRef.current.lightTheme = lightTheme;
    stateRef.current.isExpanded = isExpanded;
    stateRef.current.mainAiName = mainAiName.trim() || 'OMNI·AI';
  }, [isStreaming, autoCycle, lightTheme, isExpanded, mainAiName]);

  useEffect(() => {
    const st = stageRef.current;
    const cv = canvasRef.current;
    if (!st || !cv) return;
    const g = cv.getContext('2d');
    if (!g) return;

    let W = cv.clientWidth || 640;
    let H = cv.clientHeight || 360;

    const resize = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth || 640;
      H = cv.clientHeight || 360;
      cv.width = W * d;
      cv.height = H * d;
      g.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(st);
    window.addEventListener('resize', resize);

    const onPointerUp = () => {
      stateRef.current.drag = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const s = stateRef.current;
      if (!s.drag) return;
      s.tx += (e.clientX - s.lx) * 0.006;
      s.ty += (e.clientY - s.ly) * 0.006;
      s.lx = e.clientX;
      s.ly = e.clientY;
    };
    const onWheel = (e: WheelEvent) => {
      if (!stateRef.current.isExpanded) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const next = Math.min(2.4, Math.max(0.55, Number((stateRef.current.targetZoom + delta).toFixed(2))));
      stateRef.current.targetZoom = next;
      setZoomDisplay(Math.round(next * 100));
    };
    st.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);

    const S = Math.sin;
    const C = Math.cos;
    const TAU = Math.PI * 2;

    const pr = (
      p: [number, number, number],
      a: number,
      b: number,
      sc: number,
      yOff = 0
    ): [number, number, number] => {
      let [x, y, z] = p;
      let c = C(a);
      let sn = S(a);
      [x, z] = [x * c - z * sn, x * sn + z * c];
      c = C(b);
      sn = S(b);
      [y, z] = [y * c - z * sn, y * sn + z * c];
      const f = 4.2 / Math.max(1.5, 4.2 + z);
      return [W / 2 + x * sc * f, H / 2 + (y + yOff) * sc * f, f];
    };

    let last = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const s = stateRef.current;
      const rawDt = Math.min((now - last) / 1000, 0.05);
      const dt = reducedMotion ? 0 : rawDt;
      last = now;
      const speedMul = s.isStreaming ? 1.55 : 1.0;
      s.T += dt * speedMul;
      s.at += rawDt;

      if (s.autoCycle && s.at > 9) {
        s.at = 0;
        cycleCallbackRef.current?.();
      }

      s.mx += (s.tx - s.mx) * 0.08;
      s.my += (s.ty - s.my) * 0.08;
      s.zoom += (s.targetZoom - s.zoom) * 0.14;

      g.globalCompositeOperation = 'source-over';
      g.fillStyle = s.lightTheme ? 'rgba(226,228,233,0.28)' : 'rgba(4,5,8,0.22)';
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = s.lightTheme ? 'source-over' : 'lighter';

      const mIdx = s.modeIdx;
      const spec = AI_OPS_MODES[mIdx] || AI_OPS_MODES[0];
      const modeId = spec.id;
      const h = spec.h;
      const T = s.T;
      const fl = Boolean(spec.planar);
      const isDelivery = Boolean(spec.delivery);
      const hasAiShards = SHARD_MODES.has(modeId);
      const minDim = Math.min(W, H);
      let baseSc = minDim * 0.27;
      let yOff = 0;
      if (modeId === 'live') baseSc = minDim * 0.285;
      else if (modeId === 'agents') baseSc = minDim * 0.215;
      else if (modeId === 'skills') baseSc = minDim * 0.23;
      else if (modeId === 'terrain') baseSc = minDim * 0.215;
      else if (modeId === 'knot') baseSc = minDim * 0.21;
      else if (modeId === 'field') baseSc = minDim * 0.235;
      else if (modeId === 'signals') {
        baseSc = Math.min(W / 5.6, H / 3.3);
        yOff = 0.32;
      } else if (modeId === 'routes') baseSc = Math.min(W / 6.4, H / 3.2);
      else if (modeId === 'rings') baseSc = Math.min(W / 8.8, H / 6.0);
      else if (modeId === 'gyroid') baseSc = minDim * 0.25;
      else if (modeId === 'graph') {
        baseSc = Math.min(W / 5.6, H / 3.2);
        yOff = 0.45;
      } else if (modeId === 'hopf') baseSc = minDim * 0.245;
      else if (modeId === 'cost') baseSc = Math.min(W / 5.4, H / 4.2);

      const sc = baseSc * s.zoom;
      const a = fl ? S(T * 0.3) * 0.6 + s.mx : T * 0.3 + s.mx;
      const b = fl ? 0.15 + S(T * 0.25) * 0.12 + s.my : 0.5 + S(T * 0.17) * 0.2 + s.my;
      const lum = s.lightTheme ? 38 : 62;

      const corePos3D: [number, number, number] =
        modeId === 'knot'
          ? [0, 1.32, 0]
          : modeId === 'signals'
            ? [0, 0.92, 0]
            : modeId === 'graph'
              ? [0, -1.6, 0]
              : modeId === 'cost'
                ? [0, -1.52, 0]
                : [0, 0, 0];
      const coreQ = pr(corePos3D, a, b, sc, yOff);
      s.corePulse = Math.max(0, s.corePulse - rawDt * 2.4);

      const spawnShardTransfer = (sx: number, sy: number, li: number) => {
        if (s.transfers.length >= 22) return;
        const shard = AI_CARRIER_SHARDS[li % AI_CARRIER_SHARDS.length];
        const part = shard.parts[(Math.floor(li / AI_CARRIER_SHARDS.length) + li) % shard.parts.length];
        const dx = coreQ[0] - sx;
        const dy = coreQ[1] - sy;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 10) {
          s.coreIngest++;
          s.corePulse = 1;
          s.lastIngestText = `${shard.name}·${part}`;
          s.lastIngestHue = shard.hue;
          if (s.ripples.length < 10) s.ripples.push({ p: 0, hue: shard.hue });
          return;
        }
        const arch = Math.min(44, dist * 0.22) * (li % 2 === 0 ? 1 : -1);
        s.transfers.push({
          sx,
          sy,
          cxOff: (-dy / dist) * arch,
          cyOff: (dx / dist) * arch,
          p: 0,
          hue: shard.hue,
          label: `${shard.name}·${part}`,
        });
      };

      const drawShardPayload = (
        hx: number,
        hy: number,
        depth: number,
        li: number,
        txHint?: number,
        tyHint?: number
      ) => {
        const shard = AI_CARRIER_SHARDS[li % AI_CARRIER_SHARDS.length];
        const shardHue = shard.hue;
        const shardCol = hslCol(shardHue, 0.96, s.lightTheme ? 36 : 74);

        // Orbiting/tethered AI fragment carried right beside the running dot
        const ang = T * 3.2 + li * 1.37;
        const ox = txHint !== undefined ? txHint : C(ang) * 7.5;
        const oy = tyHint !== undefined ? tyHint : S(ang) * 7.5;
        const sx = hx + ox;
        const sy = hy + oy;

        g.strokeStyle = hslCol(shardHue, 0.65, s.lightTheme ? 40 : 68);
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(sx, sy);
        g.stroke();

        // Carried AI fragment core (diamond shard)
        const ds = Math.max(2.6, 3.2 * depth);
        g.fillStyle = shardCol;
        g.beginPath();
        g.moveTo(sx, sy - ds);
        g.lineTo(sx + ds, sy);
        g.lineTo(sx, sy + ds);
        g.lineTo(sx - ds, sy);
        g.closePath();
        g.fill();
      };

      const flushShardLabelsAndCore = () => {
        // Animate & draw active in-flight shard beams converging into the Main AI Core
        if (hasAiShards) {
          const [cx, cy] = coreQ;
          g.save();
          g.globalCompositeOperation = s.lightTheme ? 'source-over' : 'lighter';

          for (let i = s.transfers.length - 1; i >= 0; i--) {
            const tr = s.transfers[i];
            tr.p += dt * (s.isStreaming ? 2.6 : 1.9);
            if (tr.p >= 1) {
              s.coreIngest++;
              s.corePulse = 1;
              s.lastIngestText = tr.label;
              s.lastIngestHue = tr.hue;
              if (s.ripples.length < 10) s.ripples.push({ p: 0, hue: tr.hue });
              s.transfers.splice(i, 1);
              continue;
            }
            const t = tr.p;
            const cpx = (tr.sx + cx) * 0.5 + tr.cxOff;
            const cpy = (tr.sy + cy) * 0.5 + tr.cyOff;
            const bez = (p0: number, p1: number, p2: number, k: number) =>
              (1 - k) * (1 - k) * p0 + 2 * (1 - k) * k * p1 + k * k * p2;

            const px = bez(tr.sx, cpx, cx, t);
            const py = bez(tr.sy, cpy, cy, t);

            // Curved energy beam to Main AI Core
            g.strokeStyle = hslCol(tr.hue, 0.28 * (1 - t * 0.4), s.lightTheme ? 42 : 68);
            g.lineWidth = 0.9;
            g.beginPath();
            g.moveTo(tr.sx, tr.sy);
            g.quadraticCurveTo(cpx, cpy, cx, cy);
            g.stroke();

            // Comet tail & incoming diamond shard
            for (let k = 4; k >= 0; k--) {
              const kt = Math.max(0, t - k * 0.035);
              const tx = bez(tr.sx, cpx, cx, kt);
              const ty = bez(tr.sy, cpy, cy, kt);
              const sz = 4.2 - k * 0.7;
              g.fillStyle = hslCol(tr.hue, 0.95 - k * 0.16, s.lightTheme ? 38 : 80);
              g.fillRect(tx - sz / 2, ty - sz / 2, sz, sz);
            }
            g.fillStyle = s.lightTheme ? '#09090b' : '#ffffff';
            g.fillRect(px - 1.5, py - 1.5, 3, 3);
          }

          // Expanding shockwave ripples on Main AI Core fusion
          for (let i = s.ripples.length - 1; i >= 0; i--) {
            const rp = s.ripples[i];
            rp.p += dt * 1.9;
            if (rp.p >= 1) {
              s.ripples.splice(i, 1);
              continue;
            }
            const r = 12 + rp.p * 34;
            g.strokeStyle = hslCol(rp.hue, (1 - rp.p) * 0.75, s.lightTheme ? 38 : 74);
            g.lineWidth = 1.2;
            g.beginPath();
            g.arc(cx, cy, r, 0, TAU);
            g.stroke();
          }

          // Core radial aura
          const coreGlowR = 32 + s.corePulse * 14;
          const cgr = g.createRadialGradient(cx, cy, 0, cx, cy, coreGlowR);
          cgr.addColorStop(0, hslCol(s.lastIngestHue, 0.55 + s.corePulse * 0.3, s.lightTheme ? 44 : 74));
          cgr.addColorStop(0.55, hslCol(h[0], 0.16, lum));
          cgr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = cgr;
          g.beginPath();
          g.arc(cx, cy, coreGlowR, 0, TAU);
          g.fill();
          g.restore();

          // Precision geometric Main AI reticle + crisp name/ingest readout
          g.save();
          g.globalCompositeOperation = 'source-over';
          const coreCol = hslCol(s.lastIngestHue, 0.96, s.lightTheme ? 34 : 76);

          // Outer rotating reticle
          g.save();
          g.translate(cx, cy);
          g.rotate(T * 0.55);
          const outerR = 11 + s.corePulse * 3;
          g.strokeStyle = coreCol;
          g.lineWidth = 1.1;
          g.strokeRect(-outerR, -outerR, outerR * 2, outerR * 2);
          g.restore();

          // Inner counter-rotating diamond
          g.save();
          g.translate(cx, cy);
          g.rotate(-T * 0.9 + Math.PI / 4);
          const innerR = 6.5 + s.corePulse * 2;
          g.strokeStyle = s.lightTheme ? '#09090b' : '#ffffff';
          g.lineWidth = 1.1;
          g.strokeRect(-innerR, -innerR, innerR * 2, innerR * 2);
          g.restore();

          // Bright core jewel
          g.fillStyle = s.lightTheme ? '#09090b' : '#ffffff';
          g.beginPath();
          g.arc(cx, cy, 3.2 + s.corePulse * 1.4, 0, TAU);
          g.fill();
          g.restore();
        }

        // Floating sending text box at center for LIVE, FIELD, ROUTES, HOPF
        if (
          hasAiShards &&
          (modeId === 'live' || modeId === 'field' || modeId === 'routes' || modeId === 'hopf')
        ) {
          g.save();
          g.globalCompositeOperation = 'source-over';
          const coreTitle = `${s.mainAiName} · ${s.coreIngest}`;
          const coreSub = s.lastIngestText ? `← ${s.lastIngestText}` : '← receiving AI shards';
          g.font = 'bold 10px ui-monospace,monospace';
          const w1 = g.measureText(coreTitle).width;
          g.font = '9px ui-monospace,monospace';
          const w2 = g.measureText(coreSub).width;
          const cbw = Math.max(w1, w2) + 14;
          const cbh = 29;
          const cbx = Math.min(Math.max(8, coreQ[0] - cbw / 2), W - cbw - 8);
          const cby = Math.min(H - cbh - 8, coreQ[1] + 20);

          g.strokeStyle = hslCol(s.lastIngestHue, 0.7, s.lightTheme ? 38 : 70);
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(coreQ[0], coreQ[1] + 12);
          g.lineTo(coreQ[0], cby);
          g.stroke();

          g.fillStyle = s.lightTheme ? 'rgba(255,255,255,0.92)' : 'rgba(5,7,12,0.9)';
          g.fillRect(cbx, cby, cbw, cbh);
          g.strokeStyle = hslCol(s.lastIngestHue, 0.9, s.lightTheme ? 34 : 70);
          g.lineWidth = 1.1;
          g.strokeRect(cbx, cby, cbw, cbh);

          g.textBaseline = 'middle';
          g.font = 'bold 10px ui-monospace,monospace';
          g.fillStyle = s.lightTheme ? '#09090b' : '#ffffff';
          g.fillText(coreTitle, cbx + 7, cby + 9.5);

          g.font = '9px ui-monospace,monospace';
          g.fillStyle = hslCol(s.lastIngestHue, 1, s.lightTheme ? 30 : 78);
          g.fillText(coreSub, cbx + 7, cby + 21);
          g.restore();
        }
      };

      if (modeId === 'terrain') {
        const N = 40;
        const fn = (x: number, z: number) =>
          0.38 * S(x * 2 + T) * C(z * 2 - T * 0.7) + 0.28 * S(Math.hypot(x, z) * 3.2 - T * 1.6);
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < N; i++) {
            g.beginPath();
            for (let j = 0; j < N; j++) {
              const u = i / N;
              const v = j / N;
              const x = (pass ? v : u) * 3.8 - 1.9;
              const z = (pass ? u : v) * 3.8 - 1.9;
              const y = fn(x, z);
              const q = pr([x, y * 1.2 + 0.15, z], a * 0.5, 0.85 + s.my, sc, yOff);
              if (j) g.lineTo(q[0], q[1]);
              else g.moveTo(q[0], q[1]);
            }
            g.strokeStyle = hslCol(h[0] + (i / N) * 90, 0.55, lum);
            g.lineWidth = 0.8;
            g.stroke();
          }
        }
      } else if (s.L.length) {
        const baseLw = fl ? 1 : 0.7;
        g.lineWidth = baseLw;
        const cs = h.map((x) => hslCol(x, fl ? 0.55 : 0.42, lum + 4));
        s.L.forEach((l, li) => {
          g.beginPath();
          const n = l.p.length;
          const u = (T * 0.28 + li * 0.137) % 1;
          const pi = (u * (n - 1)) | 0;
          const qs: [number, number, number][] = [];
          let pq: [number, number, number] | null = null;
          l.p.forEach((p, i) => {
            let x = p[0];
            let y = p[1];
            const z = p[2];
            const w = T * 1.6 + li * 0.4;
            const am = S((Math.PI * i) / (n - 1));
            x += 0.07 * am * S(w + y * 3.5);
            y += 0.07 * am * S(w * 1.2 + x * 2.5);
            if (modeId === 'rings') {
              const an = T * (0.12 + (li % 5) * 0.04) * (li % 2 ? 1 : -1);
              const c2 = C(an);
              const s2 = S(an);
              [x, y] = [x * c2 - y * s2, x * s2 + y * c2];
            }
            const q = pr([x, y, z], a, b, sc, yOff);
            qs.push(q);
            if (i === pi) pq = q;
            if (i) g.lineTo(q[0], q[1]);
            else g.moveTo(q[0], q[1]);
          });
          g.strokeStyle = cs[l.b];
          g.stroke();

          if (isDelivery && qs.length > 0) {
            const wrapped = l.pu !== undefined && u < l.pu;
            const hitMid = modeId === 'routes' && l.pu !== undefined && l.pu < 0.5 && u >= 0.5;
            if (wrapped) s.dlv++;
            if (hasAiShards && pq && (wrapped || hitMid) && li % Math.max(1, Math.floor(s.L.length / 28)) === 0) {
              spawnShardTransfer(pq[0], pq[1], li);
            }
            l.pu = u;
            const shard = AI_CARRIER_SHARDS[li % AI_CARRIER_SHARDS.length];
            const dotHue = hasAiShards ? shard.hue : h[l.b];
            const hc = hslCol(dotHue, 1, s.lightTheme ? 36 : 82);
            for (let k = 0; k < 7; k++) {
              const q = qs[Math.max(0, pi - k * 2)];
              const z = 4 - k * 0.45;
              g.fillStyle = hslCol(dotHue, 0.95 - k * 0.12, s.lightTheme ? 38 : 85);
              g.fillRect(q[0] - z / 2, q[1] - z / 2, z, z);
            }
            if (hasAiShards && pq) {
              const prevQ = qs[Math.max(0, pi - 1)];
              const dx = pq[0] - prevQ[0];
              const dy = pq[1] - prevQ[1];
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;
              const sign = li % 2 === 0 ? 1 : -1;
              drawShardPayload(
                pq[0],
                pq[1],
                pq[2],
                li,
                nx * 8 * sign - (dx / len) * 4,
                ny * 8 * sign - (dy / len) * 4
              );
            }
            const e = qs[n - 1];
            const f = u < 0.1 ? u / 0.1 : 0;
            g.strokeStyle = hc;
            g.lineWidth = 1;
            g.globalAlpha = f ? 1 - f : 0.45;
            g.beginPath();
            g.arc(e[0], e[1], 3 + f * 16, 0, TAU);
            g.stroke();
            g.globalAlpha = 1;
            g.lineWidth = baseLw;
            if (f) {
              g.fillStyle = hc;
              g.fillRect(e[0] - 3, e[1] - 3, 6, 6);
            }
          } else if (pq) {
            g.fillStyle = s.lightTheme ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.95)';
            g.fillRect(pq[0] - 1.5, pq[1] - 1.5, 3, 3);
          }
        });
        s.P.forEach((arr, bi) => {
          g.fillStyle = hslCol(h[bi], 0.9, lum + 8);
          arr.forEach((p, i) => {
            const q = pr(p, a, b, sc, yOff);
            const z = 2.6 * q[2] * (1 + 0.5 * S(T * 3 + i * 0.7));
            g.fillRect(q[0], q[1], z, z);
          });
        });
      } else {
        if (modeId === 'skills') {
          s.NODES.forEach((p, i) => {
            p[0] += 0.004 * S(T * 1.3 + i);
            p[1] += 0.004 * C(T * 1.1 + i * 1.7);
            p[2] += 0.004 * S(T + i * 0.7);
          });
        }
        const spin = modeId === 'live' || modeId === 'agents' || modeId === 'gyroid';
        const q = s.P.map((arr, bi) =>
          arr.map((p) => pr(p, a + (spin ? T * (1.1 - bi * 0.35) : 0), b, sc, yOff))
        );
        if (modeId === 'skills') {
          g.lineWidth = 0.7;
          g.strokeStyle = hslCol(h[0], 0.18, lum);
          g.beginPath();
          s.E.forEach((e) => {
            const A = s.NODES[e[0]];
            const B = s.NODES[e[1]];
            if (!A || !B) return;
            const u = pr(A, a, b, sc, yOff);
            const v = pr(B, a, b, sc, yOff);
            g.moveTo(u[0], u[1]);
            g.lineTo(v[0], v[1]);
          });
          g.stroke();
        }
        q.forEach((arr, bi) => {
          g.fillStyle = hslCol(h[bi], 0.85, lum);
          const sz = modeId === 'skills' ? 3 : 1.5;
          arr.forEach((p) => g.fillRect(p[0], p[1], sz * p[2], sz * p[2]));
        });
        if (modeId === 'live') {
          // Running AI payload carrier dots orbiting the LIVE context torus
          const liveCarriers = 16;
          for (let ci = 0; ci < liveCarriers; ci++) {
            const bi = ci % 4;
            const spinAng = a + T * (1.1 - bi * 0.35);
            const uBase = (T * 0.22 + ci / liveCarriers) % 1;
            const shard = AI_CARRIER_SHARDS[ci % AI_CARRIER_SHARDS.length];
            let headPt: [number, number, number] | null = null;
            let prevPt: [number, number, number] | null = null;
            for (let k = 6; k >= 0; k--) {
              const uk = (uBase - k * 0.006 + 1) % 1;
              const uRad = uk * TAU;
              const vRad = (ci * 0.9 + uk * 3) * TAU;
              const r = 1.1 + 0.34 * C(vRad + uRad * 6);
              const pt = pr(
                [r * C(uRad), 0.34 * S(vRad + uRad * 6) * 0.7, r * S(uRad)],
                spinAng,
                b,
                sc,
                yOff
              );
              const tz = (4.2 - k * 0.45) * pt[2];
              g.fillStyle = hslCol(shard.hue, 0.95 - k * 0.12, s.lightTheme ? 38 : 82);
              g.fillRect(pt[0] - tz / 2, pt[1] - tz / 2, tz, tz);
              if (k === 1) prevPt = pt;
              if (k === 0) headPt = pt;
            }
            if (headPt) {
              const phase = (uBase * 2 + ci * 0.19) % 1;
              if (s.livePu[ci] >= 0 && phase < s.livePu[ci]) {
                spawnShardTransfer(headPt[0], headPt[1], ci);
              }
              s.livePu[ci] = phase;
              const dx = prevPt ? headPt[0] - prevPt[0] : 1;
              const dy = prevPt ? headPt[1] - prevPt[1] : 0;
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;
              const sign = ci % 2 === 0 ? 1 : -1;
              drawShardPayload(
                headPt[0],
                headPt[1],
                headPt[2],
                ci,
                nx * 9 * sign,
                ny * 9 * sign
              );
            }
          }
        }
        if (modeId === 'skills') {
          g.globalCompositeOperation = 'source-over';
          g.font = '10px ui-monospace,monospace';
          g.fillStyle = hslCol(h[0], 0.9, s.lightTheme ? 25 : 80);
          s.nodeNames.forEach((n, i) => {
            const node = s.NODES[i];
            if (!node) return;
            const p = pr(node, a, b, sc, yOff);
            g.fillText(n, p[0] + 6, p[1] - 4);
          });
        }
        if (modeId === 'agents') {
          const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, sc * 0.9);
          gr.addColorStop(0, hslCol(310, 0.6, lum + 6));
          gr.addColorStop(0.5, hslCol(290, 0.18, lum));
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(0, 0, W, H);
        }
      }

      if (modeId === 'cost') {
        const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, sc * 1.3);
        gr.addColorStop(0, hslCol(325, 0.55, lum + 3));
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalCompositeOperation = s.lightTheme ? 'source-over' : 'lighter';
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      }

      if (hasAiShards) flushShardLabelsAndCore();
      g.globalCompositeOperation = 'source-over';
      if (capRef.current) {
        const fps = rawDt > 0.001 ? Math.round(1 / rawDt) : 60;
        const dlvLine = isDelivery ? `delivered <span>${s.dlv}</span> pkts · ` : '';
        capRef.current.innerHTML = `<b style="font-weight:400;color:${s.lightTheme ? '#09090b' : '#ffffff'}">${spec.caption}</b><br>${dlvLine}t <span>${T.toFixed(3)}</span> / Δt ${rawDt.toFixed(3)}s · ${fps} fps · ${activeModelLabel} · ${s.mainAiName}`;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      st.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [reducedMotion, activeModelLabel]);

  const primaryCol = hslCol(modeSpec.h[0], 1, lightTheme ? 36 : 65);
  const secondaryCol = hslCol(modeSpec.h[2], 1, lightTheme ? 40 : 62);

  return (
    <div
      ref={stageRef}
      onPointerDown={(e) => {
        stateRef.current.drag = true;
        stateRef.current.lx = e.clientX;
        stateRef.current.ly = e.clientY;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic pointers
        }
      }}
      onPointerCancel={() => {
        stateRef.current.drag = false;
      }}
      onDoubleClick={resetCamera}
      className={`relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing ${
        lightTheme ? 'bg-[#E2E4E9] text-zinc-900' : 'bg-[#040508] text-slate-200'
      }`}
      style={{ touchAction: 'none' }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {showGrid && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: lightTheme
              ? 'repeating-linear-gradient(0deg,rgba(0,0,0,0.025) 0 1px,transparent 1px 3px)'
              : 'repeating-linear-gradient(0deg,rgba(255,255,255,0.025) 0 1px,transparent 1px 3px),radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,0.65))',
          }}
        />
      )}

      <div className="pointer-events-none absolute left-2.5 top-2 sm:left-3.5 sm:top-3 right-40 sm:right-48 z-10 font-mono tracking-[0.12em] sm:tracking-[0.14em] text-[10px] sm:text-[11px]">
        <div className={lightTheme ? 'text-zinc-600' : 'text-[#5b6676]'}>
          <em className="not-italic" style={{ color: primaryCol }}>
            {modeSpec.key}
          </em>{' '}
          · {isStreaming ? 'STREAM ACTIVE' : 'FIELD ACTIVE'}
        </div>
        <b
          className={`block font-normal my-0.5 text-[clamp(13px,3.6vw,22px)] sm:text-[clamp(14px,2.2vw,22px)] truncate ${
            lightTheme ? 'text-zinc-950' : 'text-white'
          }`}
          style={{ textShadow: lightTheme ? 'none' : `0 0 18px ${primaryCol}` }}
        >
          {modeSpec.name}
        </b>
        <div className={`text-[9.5px] sm:text-[10.5px] truncate ${lightTheme ? 'text-zinc-700' : 'text-[#cfd8e3]'}`}>
          {modeSpec.formula}
        </div>
        <span className={`hidden sm:block mt-0.5 text-[10px] ${lightTheme ? 'text-zinc-500' : 'text-[#5b6676]'}`}>
          drag to rotate · double-click fit · keys 1–0 / G H C
        </span>
      </div>

      {/* Camera Zoom, Fit & Full-Stage Expand Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="absolute right-2.5 top-2 sm:right-3.5 sm:top-3 z-20 flex items-center gap-1"
      >
        <button
          type="button"
          onClick={() => adjustZoom(-0.18)}
          aria-label="Zoom out"
          title="Zoom out"
          className={`min-h-[30px] min-w-[30px] sm:min-h-[26px] sm:min-w-[26px] flex items-center justify-center border font-mono text-[10px] cursor-pointer transition-colors ${
            lightTheme
              ? 'border-zinc-300 bg-white/90 text-zinc-700 hover:text-zinc-950'
              : 'border-[#161b26] bg-[#040508]/85 text-[#cfd8e3] hover:text-white hover:border-white/30'
          }`}
        >
          <ZoomOut className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={resetCamera}
          aria-label="Reset zoom and center"
          title="Fit & center view"
          className={`min-h-[30px] sm:min-h-[26px] px-1.5 inline-flex items-center gap-1 border font-mono text-[9.5px] tabular-nums cursor-pointer transition-colors whitespace-nowrap ${
            lightTheme
              ? 'border-zinc-300 bg-white/90 text-zinc-700 hover:text-zinc-950'
              : 'border-[#161b26] bg-[#040508]/85 text-[#cfd8e3] hover:text-white hover:border-white/30'
          }`}
        >
          <RotateCcw className="w-2.5 h-2.5" />
          <span className="hidden sm:inline">{zoomDisplay}%</span>
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.18)}
          aria-label="Zoom in"
          title="Zoom in"
          className={`min-h-[30px] min-w-[30px] sm:min-h-[26px] sm:min-w-[26px] flex items-center justify-center border font-mono text-[10px] cursor-pointer transition-colors ${
            lightTheme
              ? 'border-zinc-300 bg-white/90 text-zinc-700 hover:text-zinc-950'
              : 'border-[#161b26] bg-[#040508]/85 text-[#cfd8e3] hover:text-white hover:border-white/30'
          }`}
        >
          <ZoomIn className="w-3 h-3" />
        </button>
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Exit full stage' : 'Expand stage full screen'}
            title={isExpanded ? 'Return to split view' : 'Expand stage to full size'}
            className={`min-h-[30px] sm:min-h-[26px] px-2 inline-flex items-center gap-1 border font-mono text-[9.5px] uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
              isExpanded
                ? 'text-black font-semibold'
                : lightTheme
                  ? 'border-zinc-300 bg-white/90 text-zinc-800 hover:text-zinc-950'
                  : 'border-[#161b26] bg-[#040508]/85 text-white hover:border-white/35'
            }`}
            style={isExpanded ? { backgroundColor: primaryCol, borderColor: primaryCol } : undefined}
          >
            {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span>{isExpanded ? 'Split' : 'Full'}</span>
          </button>
        )}
      </div>

      <div
        ref={capRef}
        className={`pointer-events-none absolute right-2.5 bottom-2 sm:right-3.5 sm:bottom-2.5 max-w-[75%] sm:max-w-none z-10 font-mono text-[9.5px] sm:text-[10.5px] text-right tabular-nums leading-snug ${
          lightTheme ? 'text-zinc-700' : 'text-[#5b6676]'
        }`}
        style={{ ['--b' as string]: secondaryCol }}
      />
    </div>
  );
}
