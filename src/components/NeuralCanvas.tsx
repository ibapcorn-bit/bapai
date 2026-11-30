import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AccentId, DensityLevel, VisualMode } from '../types';
import { ACCENT_PALETTES } from '../data/roles';

interface NeuralCanvasProps {
  mode: VisualMode;
  accent: AccentId;
  density: DensityLevel;
  lightTheme: boolean;
  showGrid?: boolean;
  isStreaming: boolean;
  activeModelLabel: string;
  activeContextLabels: string[];
  title: string;
  roleName: string;
}

interface ModeSpec {
  code: string;
  title: string;
  formula: string;
  subLabel: string;
  constraint: string;
  countLabel: string;
}

const MODE_SPECS: Record<VisualMode, ModeSpec> = {
  pipeline: {
    code: '01',
    title: 'DECISION PIPELINE // MULTI-AGENT SWARM',
    formula: 'SCHEDULE_LED → VECTOR_DB → KB_INDEX → DEPLOY.LIVE',
    subLabel: 'FLOW / 4-CHROMATIC BURST',
    constraint: '6 active gates',
    countLabel: '12 parallel lanes · multi-hue rays',
  },
  vortex: {
    code: '02',
    title: 'ORBITAL SIGNAL ENGINE // VORTEX',
    formula: 'CHOOSE / LENS → GATE / PASS 0.96',
    subLabel: 'MAGNETA / VORTEX CORE',
    constraint: 'HIGH IN 0.87',
    countLabel: '4,800 orbital plasma nodes',
  },
  skillgraph: {
    code: '03',
    title: 'ENGINEERING // FOR SWARMS',
    formula: '4 HUB NODES → 160 DEPENDENCY EDGES → 120 LEAF NODES',
    subLabel: 'CRIMSON / CYAN CANOPY',
    constraint: '160 edges',
    countLabel: '4 hubs · 160 edges · 120 leaves',
  },
  ember: {
    code: '05',
    title: 'LEAF-05 // EMBER STREAM',
    formula: 'HAITHU → SONNET → OPUS TOKEN PLUME',
    subLabel: 'THERMAL / GRADIENT WAVE',
    constraint: '4,200 embers',
    countLabel: '4,200 thermal gradient nodes',
  },
  brain: {
    code: '06',
    title: 'SECOND BRAIN // MEMORY CORE',
    formula: 'INPUTS → CONVERGENT SYNTHESIS → L2 NODES',
    subLabel: 'CLAUDE.md / CONVERGENT',
    constraint: '64 pathways',
    countLabel: '64 convergent splines · 1,280 links',
  },
  terrain: {
    code: '07',
    title: 'CONFIDENCE FIELD // MONO',
    formula: 'z(x,y,t) = Σ exp(-r²) + sin(x)cos(y)',
    subLabel: 'GATE 0.85 / CHECK 0.87',
    constraint: '12,600 nodes',
    countLabel: '12,600 corpus elevation points',
  },
  neural: {
    code: '08',
    title: 'NEURAL // TASTE MODEL',
    formula: 'v(x,y,z) · 140 CONTINUOUS CURL FILAMENTS',
    subLabel: 'ATTRACTOR / CURL VORTEX',
    constraint: '140 filaments',
    countLabel: '140 braided curl filaments',
  },
  gyroid: {
    code: '09',
    title: 'GYROID / ZERO SURFACE',
    formula: 'sin x cos y + sin y cos z + sin z cos x = 0',
    subLabel: 'MINIMAL / PERIODIC SURFACE',
    constraint: 'f(x,y,z) = 0',
    countLabel: 'implicit minimal surface',
  },
  hyperboloid: {
    code: '10',
    title: 'CONTEXT / MANIFOLD',
    formula: 'x²/a² + y²/b² - z²/c² = 1',
    subLabel: 'HYPERBOLIC / RULED SURFACE',
    constraint: 'u ∈ ℝ',
    countLabel: '164 ruled fibers',
  },
  hopf: {
    code: '11',
    title: 'SPACE / HOPF FIBRATION',
    formula: 'S³ → S² · INTERLINKED STEREOGRAPHIC FIBERS',
    subLabel: 'SPHERICAL / CONNECTED',
    constraint: 'θ / φ',
    countLabel: '72 stereographic fibers',
  },
};

interface StageCardItem {
  id: string;
  name: string;
  accent: string;
  row1k: string;
  row1v: string;
  row2k: string;
  row2v: string;
  gate: string;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function gyroidVal(x: number, y: number, z: number): number {
  return Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x);
}

function gyroidGrad(x: number, y: number, z: number): [number, number, number] {
  const gx = Math.cos(x) * Math.cos(y) - Math.sin(z) * Math.sin(x);
  const gy = -Math.sin(x) * Math.sin(y) + Math.cos(y) * Math.cos(z);
  const gz = -Math.sin(y) * Math.sin(z) + Math.cos(z) * Math.cos(x);
  return [gx, gy, gz];
}

function buildGyroidGeometry(): THREE.BufferGeometry {
  const pts: number[] = [];
  const norms: number[] = [];
  const phases: number[] = [];
  const N = 46;
  const span = 4.55;
  for (let ix = 0; ix < N; ix++) {
    for (let iy = 0; iy < N; iy++) {
      for (let iz = 0; iz < N; iz++) {
        let x = ((ix / (N - 1)) - 0.5) * 2.0 * span;
        let y = ((iy / (N - 1)) - 0.5) * 2.0 * span * 0.72;
        let z = ((iz / (N - 1)) - 0.5) * 2.0 * span * 0.72;
        const rSq =
          (x * x) / (span * span) +
          (y * y) / (span * span * 0.65) +
          (z * z) / (span * span * 0.65);
        if (rSq > 1.02) continue;
        if (Math.abs(gyroidVal(x, y, z)) > 0.24) continue;
        for (let iter = 0; iter < 3; iter++) {
          const f = gyroidVal(x, y, z);
          const [gx, gy, gz] = gyroidGrad(x, y, z);
          const g2 = gx * gx + gy * gy + gz * gz + 1e-6;
          x -= (f * gx) / g2;
          y -= (f * gy) / g2;
          z -= (f * gz) / g2;
        }
        const [nx, ny, nz] = gyroidGrad(x, y, z);
        const len = Math.hypot(nx, ny, nz) || 1;
        pts.push(x * 0.78, y * 0.78, z * 0.78);
        norms.push(nx / len, ny / len, nz / len);
        phases.push(((ix * 7 + iy * 13 + iz * 19) % 100) / 100);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  return geo;
}

const GYROID_VERTEX = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uDensityRatio;
  uniform float uTime;
  uniform float uStreaming;
  attribute float aPhase;
  varying float vShade;
  varying float vRim;
  varying float vPhase;
  void main() {
    float mask = step(aPhase, uDensityRatio);
    vec3 transformedNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec3 viewDir = normalize(-mvPos.xyz);
    vec3 keyDir = normalize(vec3(0.45, 0.72, 0.55));
    float ndl = abs(dot(transformedNormal, keyDir));
    float rim = 1.0 - abs(dot(transformedNormal, viewDir));
    float pulse = 0.92 + 0.08 * sin(uTime * 1.8 + position.x * 1.4 + position.y * 1.1);
    vShade = (0.32 + 0.68 * pow(ndl, 1.1)) * pulse;
    vRim = pow(clamp(rim, 0.0, 1.0), 1.5);
    vPhase = aPhase;
    gl_Position = projectionMatrix * mvPos;
    float basePt = (1.7 + vRim * 0.9 + uStreaming * 0.3) * uPixelRatio;
    gl_PointSize = clamp(basePt * (6.8 / max(2.2, -mvPos.z)), 1.4, 3.4) * mask;
  }
`;

const GYROID_FRAGMENT = /* glsl */ `
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  uniform float uLightTheme;
  varying float vShade;
  varying float vRim;
  varying float vPhase;
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.16, d) * (0.42 + vShade * 0.52);
    vec3 darkTint = mix(uColorPrimary * 0.72, uColorSecondary, vRim * 0.5 + vPhase * 0.16);
    vec3 lightInk = vec3(0.10, 0.11, 0.14);
    vec3 col = mix(darkTint * (0.65 + vShade * 0.55), lightInk, uLightTheme);
    gl_FragColor = vec4(col, alpha);
  }
`;

const BRAIN_INPUT_LABELS = [
  'prompt',
  'CLAUDE.md',
  'memory.md',
  'architect.rules',
  'vault.sql',
  'skills/',
  'agents/',
  'tools.json',
];

const BRAIN_OUTPUT_LABELS = [
  'context.pin',
  'recall.vec',
  'system.rules',
  'plan.graph',
  'guardrails.md',
  'dispatch.out',
];

export function NeuralCanvas({
  mode,
  accent,
  density,
  lightTheme,
  showGrid = true,
  isStreaming,
  activeModelLabel,
  activeContextLabels,
  title,
  roleName,
}: NeuralCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const clockTextRef = useRef<HTMLSpanElement | null>(null);
  const pointerRef = useRef({ tx: 0, ty: 0, x: 0, y: 0 });
  const stateRef = useRef({ mode, accent, density, lightTheme, isStreaming });
  const [liveTick, setLiveTick] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    stateRef.current = { mode, accent, density, lightTheme, isStreaming };
  }, [mode, accent, density, lightTheme, isStreaming]);

  // Live running telemetry tick for floating execution node cards
  useEffect(() => {
    const id = window.setInterval(
      () => setLiveTick((t) => (t + 1) % 1000),
      isStreaming ? 180 : 320
    );
    return () => clearInterval(id);
  }, [isStreaming]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#000000');
    scene.background = bgColor;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 5.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    let isContextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
    };
    const onContextRestored = () => {
      isContextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const glowTexture = createRadialGlowTexture();

    // =========================================================================
    // 1. DECISION PIPELINE // 240 LUMINOUS MULTI-COLOR LASER FIBERS + BURST (00:00 & 00:05)
    // =========================================================================
    const pipelineGroup = new THREE.Group();
    const multiHueHex = [0x22d3ee, 0xec4899, 0x10b981, 0xf59e0b, 0xa855f7, 0xf43f5e];
    const pipelineMats = multiHueHex.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
        })
    );
    const pipelineCurves: THREE.CubicBezierCurve3[] = [];
    const pipelineSparks: { curveIdx: number; offset: number; speed: number }[] = [];
    const pipelineSparkColors: number[] = [];
    const tmpC = new THREE.Color();

    // 220 dense rainbow burst splines erupting from center across the entire wide stage
    for (let i = 0; i < 220; i++) {
      const ang = (i / 220) * Math.PI * 2;
      const rOut = 3.6 + (i % 6) * 0.85;
      const tx = Math.cos(ang) * rOut * 1.65;
      const ty = Math.sin(ang) * rOut * 0.92;
      const tz = Math.sin(i * 1.7) * 1.35;
      const hueIdx = i % multiHueHex.length;

      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(Math.cos(ang + 0.35) * 0.28, Math.sin(ang + 0.35) * 0.18, 0),
        new THREE.Vector3(tx * 0.34, ty * 0.68 + 0.35, tz * 0.4),
        new THREE.Vector3(tx * 0.74, ty * 0.88, tz * 0.8),
        new THREE.Vector3(tx, ty, tz)
      );
      pipelineCurves.push(curve);
      pipelineGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
          pipelineMats[hueIdx]
        )
      );

      tmpC.setHex(multiHueHex[hueIdx]);
      for (let s = 0; s < 5; s++) {
        pipelineSparks.push({
          curveIdx: pipelineCurves.length - 1,
          offset: (s / 5 + i * 0.04) % 1,
          speed: 0.24 + (i % 5) * 0.045,
        });
        pipelineSparkColors.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }

    const pipeSparkPos = new Float32Array(pipelineSparks.length * 3);
    const pipeSparkGeo = new THREE.BufferGeometry();
    pipeSparkGeo.setAttribute('position', new THREE.BufferAttribute(pipeSparkPos, 3));
    pipeSparkGeo.setAttribute('color', new THREE.Float32BufferAttribute(pipelineSparkColors, 3));
    const pipeSparkMat = new THREE.PointsMaterial({
      size: 0.15,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    pipelineGroup.add(new THREE.Points(pipeSparkGeo, pipeSparkMat));

    // Vibrant edge-to-edge confetti bokeh in cyan/magenta/gold/emerald
    const pipeBokehPos: number[] = [];
    const pipeBokehCol: number[] = [];
    for (let i = 0; i < 1100; i++) {
      pipeBokehPos.push(
        (((i * 73) % 100) / 100 - 0.5) * 14.5,
        (((i * 41) % 100) / 100 - 0.5) * 6.4,
        (((i * 59) % 100) / 100 - 0.5) * 4.2
      );
      tmpC.setHex(multiHueHex[i % multiHueHex.length]);
      pipeBokehCol.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const pipeBokehGeo = new THREE.BufferGeometry();
    pipeBokehGeo.setAttribute('position', new THREE.Float32BufferAttribute(pipeBokehPos, 3));
    pipeBokehGeo.setAttribute('color', new THREE.Float32BufferAttribute(pipeBokehCol, 3));
    const pipeBokehMat = new THREE.PointsMaterial({
      size: 0.12,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    pipelineGroup.add(new THREE.Points(pipeBokehGeo, pipeBokehMat));

    const pipelineCoreHaloMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pipelineCoreHalo = new THREE.Sprite(pipelineCoreHaloMat);
    pipelineCoreHalo.scale.set(2.2, 2.2, 1);
    pipelineGroup.add(pipelineCoreHalo);
    scene.add(pipelineGroup);

    // =========================================================================
    // 2. SIGNAL VORTEX // 12,000 LUMINOUS PLASMA RING + TWIN CORE EYES + BOKEH (Frame 00:02)
    // =========================================================================
    const vortexGroup = new THREE.Group();
    const vortexCount = 12000;
    const vortexPositions = new Float32Array(vortexCount * 3);
    const vortexColors = new Float32Array(vortexCount * 3);
    const vortexMeta: { a: number; r: number; yOff: number; spd: number }[] = [];

    const cMag = new THREE.Color(0xf472b6);
    const cHotPink = new THREE.Color(0xec4899);
    const cVio = new THREE.Color(0xc084fc);
    const cCynV = new THREE.Color(0x22d3ee);
    const cWht = new THREE.Color(0xffffff);

    for (let i = 0; i < vortexCount; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const t = (i * 0.618033) % 1;
      const r = 0.78 + Math.pow(t, 0.74) * 3.85;
      const yOff = Math.sin(i * 1.3) * 0.44 * (1.0 - t * 0.45);
      vortexMeta.push({ a, r, yOff, spd: 0.85 + (1.0 - t) * 1.35 });

      const c =
        t < 0.2
          ? cWht
          : t < 0.46
            ? cHotPink
            : t < 0.68
              ? cMag
              : t < 0.84
                ? cVio
                : cCynV;
      vortexColors[i * 3] = c.r;
      vortexColors[i * 3 + 1] = c.g;
      vortexColors[i * 3 + 2] = c.b;
    }
    const vortexGeo = new THREE.BufferGeometry();
    vortexGeo.setAttribute('position', new THREE.BufferAttribute(vortexPositions, 3));
    vortexGeo.setAttribute('color', new THREE.BufferAttribute(vortexColors, 3));
    const vortexMat = new THREE.PointsMaterial({
      size: 0.115,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    vortexGroup.add(new THREE.Points(vortexGeo, vortexMat));

    const vortexRingMatCyn = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
    });
    const vortexRingMatMag = new THREE.LineBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
    });
    for (let w = 0; w < 24; w++) {
      const rRing = 1.05 + w * 0.18;
      const ringPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 64; k++) {
        const ang = (k / 64) * Math.PI * 2;
        ringPts.push(
          new THREE.Vector3(
            Math.cos(ang) * rRing * 1.48,
            Math.sin(ang) * rRing * 0.4 + Math.sin(ang * 3 + w) * 0.08,
            Math.sin(ang) * rRing * 0.85
          )
        );
      }
      vortexGroup.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(ringPts),
          w % 4 === 0 ? vortexRingMatCyn : vortexRingMatMag
        )
      );
    }

    const vortexCoreMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xf472b6,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vortexCore = new THREE.Sprite(vortexCoreMat);
    vortexCore.scale.set(3.4, 1.8, 1);
    vortexGroup.add(vortexCore);

    const vortexEyeL = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    vortexEyeL.position.set(-1.35, 0.08, 0.4);
    vortexEyeL.scale.set(1.35, 1.35, 1);
    const vortexEyeR = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xfef08a,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    vortexEyeR.position.set(1.35, -0.05, 0.4);
    vortexEyeR.scale.set(1.2, 1.2, 1);
    vortexGroup.add(vortexEyeL, vortexEyeR);

    const vBokehPts: number[] = [];
    const vBokehCols: number[] = [];
    const vBokehPalette = [0xec4899, 0xf472b6, 0xc084fc, 0x22d3ee, 0xffffff];
    for (let i = 0; i < 650; i++) {
      vBokehPts.push(
        (((i * 67) % 100) / 100 - 0.5) * 14.0,
        (((i * 43) % 100) / 100 - 0.5) * 6.0,
        (((i * 59) % 100) / 100 - 0.5) * 3.8 - 0.4
      );
      tmpC.setHex(vBokehPalette[i % vBokehPalette.length]);
      vBokehCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const vBokehGeo = new THREE.BufferGeometry();
    vBokehGeo.setAttribute('position', new THREE.Float32BufferAttribute(vBokehPts, 3));
    vBokehGeo.setAttribute('color', new THREE.Float32BufferAttribute(vBokehCols, 3));
    const vBokehMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    vortexGroup.add(new THREE.Points(vBokehGeo, vBokehMat));
    scene.add(vortexGroup);

    // =========================================================================
    // 3. SKILL GRAPH // CROWN ARCH + 3-HUB SWARM CANOPY + ELLIPTICAL ORBIT (Frame 00:06)
    // =========================================================================
    const skillGroup = new THREE.Group();
    const hubSpecs = [
      { x: -2.25, y: 1.55, z: 0.05, color: 0xf43f5e },
      { x: 0.0, y: 1.72, z: -0.1, color: 0xfbbf24 },
      { x: 2.25, y: 1.55, z: 0.05, color: 0x22d3ee },
    ];
    // Crown Arch connecting top root down to all 3 hubs
    for (let archIdx = 0; archIdx < 9; archIdx++) {
      const offsetY = (archIdx - 4) * 0.04;
      hubSpecs.forEach((hub, hIdx) => {
        const crownCurve = new THREE.CubicBezierCurve3(
          new THREE.Vector3(0, 2.55 + offsetY, 0),
          new THREE.Vector3(hub.x * 0.32, 2.45 + offsetY, 0.1),
          new THREE.Vector3(hub.x * 0.78, hub.y + 0.42, hub.z),
          new THREE.Vector3(hub.x, hub.y, hub.z)
        );
        skillGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(crownCurve.getPoints(24)),
            new THREE.LineBasicMaterial({
              color: hIdx === 2 ? 0x22d3ee : 0xf43f5e,
              transparent: true,
              opacity: 0.48,
              blending: THREE.AdditiveBlending,
            })
          )
        );
      });
    }

    const skillMats = hubSpecs.map(
      (h) =>
        new THREE.LineBasicMaterial({
          color: h.color,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
        })
    );
    const skillLeafPositions: number[] = [];
    const skillLeafColors: number[] = [];
    const skillCurves: THREE.CubicBezierCurve3[] = [];
    const skillSparks: { curveIdx: number; offset: number; speed: number }[] = [];
    const skillSparkColors: number[] = [];
    const swarmRingHex = [0xf43f5e, 0xfb7185, 0xffffff, 0x22d3ee, 0xfbbf24];

    for (let r = 0; r < 6; r++) {
      const ringCount = 34 + r * 8;
      const rx = 1.6 + r * 0.92;
      const rz = 0.72 + r * 0.38;
      const cy = -0.82 - r * 0.14;
      for (let c = 0; c < ringCount; c++) {
        const ang = (c / ringCount) * Math.PI * 2 + r * 0.21;
        const lx = Math.cos(ang) * rx;
        const lz = Math.sin(ang) * rz;
        const ly = cy + Math.sin(ang) * 0.34;
        skillLeafPositions.push(lx, ly, lz);

        const hubIdx = lx < -0.8 ? 0 : lx > 0.8 ? 2 : 1;
        const hub = hubSpecs[hubIdx];
        tmpC.setHex(swarmRingHex[(c + r) % swarmRingHex.length]);
        skillLeafColors.push(tmpC.r, tmpC.g, tmpC.b);

        const curve = new THREE.CubicBezierCurve3(
          new THREE.Vector3(hub.x, hub.y, hub.z),
          new THREE.Vector3(hub.x * 0.88, 0.75, hub.z * 0.35),
          new THREE.Vector3(lx * 0.82, ly + 0.65, lz * 0.5),
          new THREE.Vector3(lx, ly, lz)
        );
        skillGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)),
            skillMats[hubIdx]
          )
        );
        skillCurves.push(curve);
        for (let s = 0; s < 3; s++) {
          skillSparks.push({
            curveIdx: skillCurves.length - 1,
            offset: (s / 3 + ((r * 31 + c * 17) % 100) / 100) % 1,
            speed: 0.55 + ((c + r + s) % 5) * 0.1,
          });
          skillSparkColors.push(tmpC.r, tmpC.g, tmpC.b);
        }
      }
    }

    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(skillLeafPositions, 3));
    leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(skillLeafColors, 3));
    const leafMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    skillGroup.add(new THREE.Points(leafGeo, leafMat));

    const skillSparkPos = new Float32Array(skillSparks.length * 3);
    const skillSparkGeo = new THREE.BufferGeometry();
    skillSparkGeo.setAttribute('position', new THREE.BufferAttribute(skillSparkPos, 3));
    skillSparkGeo.setAttribute('color', new THREE.Float32BufferAttribute(skillSparkColors, 3));
    const skillSparkMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    skillGroup.add(new THREE.Points(skillSparkGeo, skillSparkMat));

    const skillHubSprites: THREE.SpriteMaterial[] = [];
    hubSpecs.forEach((h) => {
      const haloMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: h.color,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      skillHubSprites.push(haloMat);
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(h.x, h.y, h.z);
      halo.scale.set(1.65, 1.65, 1);
      skillGroup.add(halo);

      const coreMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
      });
      skillHubSprites.push(coreMat);
      const core = new THREE.Sprite(coreMat);
      core.position.set(h.x, h.y, h.z);
      core.scale.set(0.32, 0.32, 1);
      skillGroup.add(core);
    });

    const sBokehPts: number[] = [];
    const sBokehCols: number[] = [];
    for (let i = 0; i < 600; i++) {
      sBokehPts.push(
        (((i * 71) % 100) / 100 - 0.5) * 14.0,
        (((i * 39) % 100) / 100 - 0.5) * 6.0,
        (((i * 61) % 100) / 100 - 0.5) * 3.5 - 0.5
      );
      tmpC.setHex(swarmRingHex[i % swarmRingHex.length]);
      sBokehCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const sBokehGeo = new THREE.BufferGeometry();
    sBokehGeo.setAttribute('position', new THREE.Float32BufferAttribute(sBokehPts, 3));
    sBokehGeo.setAttribute('color', new THREE.Float32BufferAttribute(sBokehCols, 3));
    const sBokehMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    skillGroup.add(new THREE.Points(sBokehGeo, sBokehMat));
    scene.add(skillGroup);

    // =========================================================================
    // 5. EMBER STREAM // 14,000 VOLUMETRIC MULTI-HUE THERMAL S-PLUME (Frame 00:08)
    // =========================================================================
    const emberGroup = new THREE.Group();
    const emberCount = 14000;
    const emberPos = new Float32Array(emberCount * 3);
    const emberCol = new Float32Array(emberCount * 3);
    const emberMeta: { u: number; spread: number; spd: number }[] = [];

    const cRed = new THREE.Color(0xf43f5e);
    const cOrg = new THREE.Color(0xf97316);
    const cGold = new THREE.Color(0xfacc15);
    const cPink = new THREE.Color(0xec4899);
    const cCyanE = new THREE.Color(0x22d3ee);
    const cWhiteE = new THREE.Color(0xffffff);

    for (let i = 0; i < emberCount; i++) {
      const u = (i * 0.618033) % 1;
      const spread = (((i * 29) % 100) / 100 - 0.5) * 2.2;
      emberMeta.push({ u, spread, spd: 0.48 + (i % 7) * 0.075 });

      const col = new THREE.Color();
      if (i % 14 === 0) col.copy(cWhiteE);
      else if (i % 8 === 0) col.copy(cCyanE);
      else if (i % 5 === 0) col.copy(cPink);
      else if (u < 0.42) col.lerpColors(cRed, cOrg, u / 0.42);
      else col.lerpColors(cOrg, cGold, (u - 0.42) / 0.58);
      emberCol[i * 3] = col.r;
      emberCol[i * 3 + 1] = col.g;
      emberCol[i * 3 + 2] = col.b;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
    const emberMat = new THREE.PointsMaterial({
      size: 0.13,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    emberGroup.add(new THREE.Points(emberGeo, emberMat));
    scene.add(emberGroup);

    // =========================================================================
    // 6. SECOND BRAIN // PRISMATIC GOLD + CORAL + CYAN CONVERGENT CORE (Frames 00:04 & 00:09)
    // =========================================================================
    const brainGroup = new THREE.Group();
    const brainPaletteHex = [0xf59e0b, 0xfbbf24, 0xf43f5e, 0x22d3ee, 0xfde68a, 0xec4899];
    const brainLineMats = brainPaletteHex.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
        })
    );

    const brainCurves: THREE.CubicBezierCurve3[] = [];
    const brainEndpoints: number[] = [];
    const brainSparksData: { curveIdx: number; offset: number; speed: number }[] = [];
    const brainSparkColors: number[] = [];

    for (let s = 0; s < 80; s++) {
      const tNorm = s / 79 - 0.5;
      const ly = tNorm * 4.95;
      const lz = Math.sin(s * 0.9) * 0.62;
      const ry = tNorm * 4.75;
      const rz = -Math.sin(s * 0.9) * 0.62;

      const leftCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-6.1, ly, lz),
        new THREE.Vector3(-2.9, ly * 0.85, lz * 0.7),
        new THREE.Vector3(-1.15, ly * 0.1, lz * 0.12),
        new THREE.Vector3(0, 0, 0)
      );
      const rightCurve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1.15, ry * 0.1, rz * 0.12),
        new THREE.Vector3(2.9, ry * 0.85, rz * 0.7),
        new THREE.Vector3(6.1, ry, rz)
      );

      const matIdx = s % brainLineMats.length;
      const mat = brainLineMats[matIdx];
      brainGroup.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftCurve.getPoints(36)), mat),
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightCurve.getPoints(36)), mat)
      );

      brainCurves.push(leftCurve, rightCurve);
      brainEndpoints.push(-6.1, ly, lz, 6.1, ry, rz);

      tmpC.setHex(brainPaletteHex[matIdx]);
      for (let k = 0; k < 5; k++) {
        brainSparksData.push({
          curveIdx: brainCurves.length - 2,
          offset: (k / 5 + s * 0.07) % 1,
          speed: 0.48 + (s % 5) * 0.08,
        });
        brainSparkColors.push(tmpC.r, tmpC.g, tmpC.b);
        brainSparksData.push({
          curveIdx: brainCurves.length - 1,
          offset: (k / 5 + s * 0.11) % 1,
          speed: 0.48 + (s % 5) * 0.08,
        });
        brainSparkColors.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }

    const brainEndpointGeo = new THREE.BufferGeometry();
    brainEndpointGeo.setAttribute('position', new THREE.Float32BufferAttribute(brainEndpoints, 3));
    const brainEndpointMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.14,
      map: glowTexture,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    brainGroup.add(new THREE.Points(brainEndpointGeo, brainEndpointMat));

    const brainSparkPositions = new Float32Array(brainSparksData.length * 3);
    const brainSparkGeo = new THREE.BufferGeometry();
    brainSparkGeo.setAttribute('position', new THREE.BufferAttribute(brainSparkPositions, 3));
    brainSparkGeo.setAttribute('color', new THREE.Float32BufferAttribute(brainSparkColors, 3));
    const brainSparkMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    brainGroup.add(new THREE.Points(brainSparkGeo, brainSparkMat));

    const brainHaloMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const brainHalo = new THREE.Sprite(brainHaloMat);
    brainHalo.scale.set(2.9, 2.9, 1);
    brainGroup.add(brainHalo);

    const brainCoreMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    });
    const brainCore = new THREE.Sprite(brainCoreMat);
    brainCore.scale.set(0.55, 0.55, 1);
    brainGroup.add(brainCore);

    const bokehPts: number[] = [];
    const bokehCols: number[] = [];
    for (let i = 0; i < 1100; i++) {
      bokehPts.push(
        (((i * 73) % 100) / 100 - 0.5) * 14.5,
        (((i * 37) % 100) / 100 - 0.5) * 6.2,
        (((i * 53) % 100) / 100 - 0.5) * 4.2 - 0.6
      );
      tmpC.setHex(brainPaletteHex[i % brainPaletteHex.length]);
      bokehCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const bokehGeo = new THREE.BufferGeometry();
    bokehGeo.setAttribute('position', new THREE.Float32BufferAttribute(bokehPts, 3));
    bokehGeo.setAttribute('color', new THREE.Float32BufferAttribute(bokehCols, 3));
    const bokehMat = new THREE.PointsMaterial({
      size: 0.22,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    brainGroup.add(new THREE.Points(bokehGeo, bokehMat));
    scene.add(brainGroup);

    // =========================================================================
    // 7–11. PRISMATIC TERRAIN, RAINBOW NEURAL CURLS, GYROID, HYPERBOLOID, HOPF
    // =========================================================================
    const terrainGroup = new THREE.Group();
    const tCols = 145;
    const tRows = 92;
    const tPos = new Float32Array(tCols * tRows * 3);
    const tCol = new Float32Array(tCols * tRows * 3);
    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    const terrainMat = new THREE.PointsMaterial({
      size: 0.085,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    terrainGroup.add(new THREE.Points(terrainGeo, terrainMat));

    const sliceCount = Math.floor(tRows / 6);
    const sliceLinePositions = new Float32Array(sliceCount * (tCols - 1) * 2 * 3);
    const sliceLineGeo = new THREE.BufferGeometry();
    sliceLineGeo.setAttribute('position', new THREE.BufferAttribute(sliceLinePositions, 3));
    const sliceLineMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
    });
    terrainGroup.add(new THREE.LineSegments(sliceLineGeo, sliceLineMat));

    const tBokehPts: number[] = [];
    const tBokehCols: number[] = [];
    const tBokehPalette = [0x22d3ee, 0xec4899, 0xffffff, 0x38bdf8];
    for (let i = 0; i < 520; i++) {
      tBokehPts.push(
        (((i * 73) % 100) / 100 - 0.5) * 13.0,
        (((i * 37) % 100) / 100) * 3.4 - 0.2,
        (((i * 53) % 100) / 100 - 0.5) * 6.5
      );
      tmpC.setHex(tBokehPalette[i % tBokehPalette.length]);
      tBokehCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const tBokehGeo = new THREE.BufferGeometry();
    tBokehGeo.setAttribute('position', new THREE.Float32BufferAttribute(tBokehPts, 3));
    tBokehGeo.setAttribute('color', new THREE.Float32BufferAttribute(tBokehCols, 3));
    const tBokehMat = new THREE.PointsMaterial({
      size: 0.13,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    terrainGroup.add(new THREE.Points(tBokehGeo, tBokehMat));
    scene.add(terrainGroup);

    // 8. RAINBOW NEURAL CURL FILAMENTS + FAST ORBITING PULSE SPARKS
    const neuralGroup = new THREE.Group();
    const neuralLineMats = multiHueHex.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
        })
    );
    const neuralCurves: THREE.CatmullRomCurve3[] = [];
    const neuralSparks: { curveIdx: number; offset: number; speed: number }[] = [];
    const neuralSparkCols: number[] = [];

    for (let s = 0; s < 160; s++) {
      const pts: THREE.Vector3[] = [];
      const a0 = (s / 160) * Math.PI * 2;
      const b0 = ((s * 0.61803) % 1) * Math.PI;
      for (let k = 0; k <= 36; k++) {
        const u = k / 36;
        const ang = u * Math.PI * 2 + a0;
        const rad = 2.0 + 0.72 * Math.sin(u * Math.PI * 3 + b0 * 4);
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * rad * 1.55 + Math.sin(ang * 2.1 + b0) * 0.38,
            Math.sin(ang * 1.3 + b0 * 2) * 1.75,
            Math.sin(ang) * rad * 0.98
          )
        );
      }
      const hueIdx = s % multiHueHex.length;
      neuralGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), neuralLineMats[hueIdx]));
      const curve = new THREE.CatmullRomCurve3(pts, true);
      neuralCurves.push(curve);

      tmpC.setHex(multiHueHex[hueIdx]);
      for (let sp = 0; sp < 4; sp++) {
        neuralSparks.push({
          curveIdx: neuralCurves.length - 1,
          offset: (sp / 4 + s * 0.05) % 1,
          speed: 0.32 + (s % 5) * 0.06,
        });
        neuralSparkCols.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
    const neuralSparkPos = new Float32Array(neuralSparks.length * 3);
    const neuralSparkGeo = new THREE.BufferGeometry();
    neuralSparkGeo.setAttribute('position', new THREE.BufferAttribute(neuralSparkPos, 3));
    neuralSparkGeo.setAttribute('color', new THREE.Float32BufferAttribute(neuralSparkCols, 3));
    const neuralSparkMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    neuralGroup.add(new THREE.Points(neuralSparkGeo, neuralSparkMat));

    const nBokehPts: number[] = [];
    const nBokehCols: number[] = [];
    for (let i = 0; i < 650; i++) {
      nBokehPts.push(
        (((i * 79) % 100) / 100 - 0.5) * 14.0,
        (((i * 47) % 100) / 100 - 0.5) * 6.0,
        (((i * 53) % 100) / 100 - 0.5) * 3.6 - 0.5
      );
      tmpC.setHex(multiHueHex[i % multiHueHex.length]);
      nBokehCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    const nBokehGeo = new THREE.BufferGeometry();
    nBokehGeo.setAttribute('position', new THREE.Float32BufferAttribute(nBokehPts, 3));
    nBokehGeo.setAttribute('color', new THREE.Float32BufferAttribute(nBokehCols, 3));
    const nBokehMat = new THREE.PointsMaterial({
      size: 0.15,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    neuralGroup.add(new THREE.Points(nBokehGeo, nBokehMat));
    scene.add(neuralGroup);

    const gyroidGroup = new THREE.Group();
    const gyroidGeo = buildGyroidGeometry();
    const gyroidMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uDensityRatio: { value: 1.0 },
        uTime: { value: 0 },
        uStreaming: { value: 0 },
        uLightTheme: { value: 0 },
        uColorPrimary: { value: new THREE.Color('#22D3EE') },
        uColorSecondary: { value: new THREE.Color('#EC4899') },
      },
      vertexShader: GYROID_VERTEX,
      fragmentShader: GYROID_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    gyroidGroup.add(new THREE.Points(gyroidGeo, gyroidMat));
    scene.add(gyroidGroup);

    const hyperGroup = new THREE.Group();
    const hyperLineMatA = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
    });
    const hyperLineMatB = new THREE.LineBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
    });
    const hyperPositionsA = new Float32Array(96 * 2 * 3);
    const hyperPositionsB = new Float32Array(96 * 2 * 3);
    for (let i = 0; i < 96; i++) {
      const theta = (i / 96) * Math.PI * 2;
      const idx = i * 6;
      hyperPositionsA[idx] = -4.8;
      hyperPositionsA[idx + 1] = Math.cos(theta) * 2.15;
      hyperPositionsA[idx + 2] = Math.sin(theta) * 2.15;
      hyperPositionsA[idx + 3] = 4.8;
      hyperPositionsA[idx + 4] = Math.cos(theta + 2.18) * 2.15;
      hyperPositionsA[idx + 5] = Math.sin(theta + 2.18) * 2.15;

      hyperPositionsB[idx] = -4.8;
      hyperPositionsB[idx + 1] = Math.cos(theta) * 2.15;
      hyperPositionsB[idx + 2] = Math.sin(theta) * 2.15;
      hyperPositionsB[idx + 3] = 4.8;
      hyperPositionsB[idx + 4] = Math.cos(theta - 2.18) * 2.15;
      hyperPositionsB[idx + 5] = Math.sin(theta - 2.18) * 2.15;
    }
    const hyperGeoA = new THREE.BufferGeometry();
    hyperGeoA.setAttribute('position', new THREE.BufferAttribute(hyperPositionsA, 3));
    const hyperGeoB = new THREE.BufferGeometry();
    hyperGeoB.setAttribute('position', new THREE.BufferAttribute(hyperPositionsB, 3));
    hyperGroup.add(new THREE.LineSegments(hyperGeoA, hyperLineMatA));
    hyperGroup.add(new THREE.LineSegments(hyperGeoB, hyperLineMatB));
    scene.add(hyperGroup);

    const hopfGroup = new THREE.Group();
    const hopfColors = [0x22d3ee, 0xec4899, 0x10b981, 0xf59e0b];
    const hopfMats = hopfColors.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
        })
    );
    [0.42, 0.68, 0.94, 1.18].forEach((eta, bandIdx) => {
      for (let j = 0; j < 20; j++) {
        const phi = (j / 20) * Math.PI * 2 + bandIdx * 0.25;
        const fiberPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 64; k++) {
          const psi = (k / 64) * Math.PI * 2;
          const x1 = Math.cos(eta) * Math.cos(psi + phi * 0.5);
          const x2 = Math.cos(eta) * Math.sin(psi + phi * 0.5);
          const x3 = Math.sin(eta) * Math.cos(psi - phi * 0.5);
          const x4 = Math.sin(eta) * Math.sin(psi - phi * 0.5);
          const denom = Math.max(0.28, 1.0 - x4 * 0.82);
          fiberPts.push(
            new THREE.Vector3((x1 / denom) * 1.12, (x3 / denom) * 1.12, (x2 / denom) * 1.12)
          );
        }
        hopfGroup.add(
          new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(fiberPts),
            hopfMats[bandIdx % hopfMats.length]
          )
        );
      }
    });
    scene.add(hopfGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let simTime = 4.2;
    let lastClockUpdate = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateTerrainGeometry = (t: number, isLight: boolean) => {
      const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = terrainGeo.getAttribute('color') as THREE.BufferAttribute;
      const sAttr = sliceLineGeo.getAttribute('position') as THREE.BufferAttribute;
      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;
      const sArr = sAttr.array as Float32Array;

      const tCyan = new THREE.Color(isLight ? '#18181B' : '#22D3EE');
      const tEm = new THREE.Color(isLight ? '#27272A' : '#CBD5E1');
      const tPink = new THREE.Color(isLight ? '#09090B' : '#EC4899');
      const tGold = new THREE.Color(isLight ? '#09090B' : '#FFFFFF');
      const tMix = new THREE.Color();

      const evalY = (x: number, z: number) => {
        const w1 = Math.sin(x * 0.92 + t * 1.15) * Math.cos(z * 0.82 - t * 0.72) * 1.1;
        const w2 = Math.sin(x * 1.9 - z * 1.45 + t * 1.35) * 0.52;
        const pA = Math.exp(-((x - 1.0) ** 2 + (z + 0.25) ** 2) * 0.34) * 2.85;
        const pB = Math.exp(-((x + 2.2) ** 2 + (z - 0.85) ** 2) * 0.4) * 1.95;
        const pC = Math.exp(-((x - 3.3) ** 2 + (z - 0.95) ** 2) * 0.45) * 1.65;
        return w1 + w2 + pA + pB + pC - 0.95;
      };

      let sPtr = 0;
      for (let r = 0; r < tRows; r++) {
        const z = (r / (tRows - 1) - 0.5) * 7.2;
        const isSlice = r % 6 === 0 && r / 6 < sliceCount;
        for (let c = 0; c < tCols; c++) {
          const x = (c / (tCols - 1) - 0.5) * 12.2;
          const y = evalY(x, z);
          const idx = (r * tCols + c) * 3;
          pArr[idx] = x;
          pArr[idx + 1] = y;
          pArr[idx + 2] = z;

          const peak = Math.min(1, Math.max(0, (y + 0.55) / 2.8));
          if (peak < 0.35) tMix.lerpColors(tCyan, tEm, peak / 0.35);
          else if (peak < 0.68) tMix.lerpColors(tEm, tPink, (peak - 0.35) / 0.33);
          else tMix.lerpColors(tPink, tGold, (peak - 0.68) / 0.32);

          const lum = 0.42 + peak * 0.92;
          cArr[idx] = tMix.r * lum;
          cArr[idx + 1] = tMix.g * lum;
          cArr[idx + 2] = tMix.b * lum;

          if (isSlice && c < tCols - 1) {
            const xNext = ((c + 1) / (tCols - 1) - 0.5) * 12.2;
            const yNext = evalY(xNext, z);
            sArr[sPtr++] = x;
            sArr[sPtr++] = y;
            sArr[sPtr++] = z;
            sArr[sPtr++] = xNext;
            sArr[sPtr++] = yNext;
            sArr[sPtr++] = z;
          }
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      sAttr.needsUpdate = true;
    };

    const tick = () => {
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const {
        mode: curMode,
        accent: curAccent,
        density: curDensity,
        lightTheme: isLight,
        isStreaming: streaming,
      } = stateRef.current;

      const speed = streaming ? 4.2 : 2.85;
      simTime += delta * speed;

      if (clockTextRef.current && elapsed - lastClockUpdate > 0.09) {
        lastClockUpdate = elapsed;
        clockTextRef.current.textContent = `t ${simTime.toFixed(3)} / Δt ${(delta || 0.016).toFixed(3)}`;
      }

      const palette = ACCENT_PALETTES[curAccent];
      bgColor.set(isLight ? '#E6E6E8' : '#000000');
      scene.background = bgColor;

      pipelineGroup.visible = curMode === 'pipeline';
      vortexGroup.visible = curMode === 'vortex';
      skillGroup.visible = curMode === 'skillgraph';
      emberGroup.visible = curMode === 'ember';
      brainGroup.visible = curMode === 'brain';
      terrainGroup.visible = curMode === 'terrain';
      neuralGroup.visible = curMode === 'neural';
      gyroidGroup.visible = curMode === 'gyroid';
      hyperGroup.visible = curMode === 'hyperboloid';
      hopfGroup.visible = curMode === 'hopf';

      const densityRatio = curDensity === 'low' ? 0.48 : curDensity === 'medium' ? 0.74 : 1.0;

      if (curMode === 'pipeline') {
        const attr = pipeSparkGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < pipelineSparks.length; i++) {
          const sp = pipelineSparks[i];
          const u = (sp.offset + simTime * sp.speed) % 1;
          const p = pipelineCurves[sp.curveIdx].getPointAt(u);
          arr[i * 3] = p.x;
          arr[i * 3 + 1] = p.y;
          arr[i * 3 + 2] = p.z;
        }
        attr.needsUpdate = true;
        pipelineGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.2;
        const coreScale = (streaming ? 2.1 : 1.7) + Math.sin(elapsed * 3.5) * 0.18;
        pipelineCoreHalo.scale.set(coreScale, coreScale, 1);
      } else if (curMode === 'vortex') {
        const attr = vortexGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < vortexCount; i++) {
          const m = vortexMeta[i];
          const ang = m.a + simTime * m.spd * 0.85;
          arr[i * 3] = Math.cos(ang) * m.r * 1.48;
          arr[i * 3 + 1] = Math.sin(ang) * m.r * 0.4 + m.yOff + Math.sin(ang * 2 + simTime) * 0.14;
          arr[i * 3 + 2] = Math.sin(ang) * m.r * 0.85;
        }
        attr.needsUpdate = true;
        vortexGroup.rotation.z = Math.sin(elapsed * 0.45) * 0.06;
        vortexCoreMat.opacity = streaming ? 0.96 : 0.78 + Math.sin(elapsed * 3.5) * 0.14;
        const eyeScale = (streaming ? 1.55 : 1.25) + Math.sin(elapsed * 4.2) * 0.2;
        vortexEyeL.scale.set(eyeScale, eyeScale, 1);
        vortexEyeR.scale.set(eyeScale * 0.92, eyeScale * 0.92, 1);
      } else if (curMode === 'skillgraph') {
        const attr = skillSparkGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < skillSparks.length; i++) {
          const sp = skillSparks[i];
          const u = (sp.offset + simTime * sp.speed) % 1;
          const p = skillCurves[sp.curveIdx].getPointAt(u);
          arr[i * 3] = p.x;
          arr[i * 3 + 1] = p.y;
          arr[i * 3 + 2] = p.z;
        }
        attr.needsUpdate = true;
        skillGroup.rotation.y = Math.sin(elapsed * 0.3) * 0.12;
      } else if (curMode === 'ember') {
        const attr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < emberCount; i++) {
          const m = emberMeta[i];
          const t = (m.u + simTime * m.spd * 0.62) % 1;
          const sweepX = -4.2 + Math.pow(t, 0.82) * 8.8 + m.spread * (0.28 + t * 0.95);
          const sweepY = -1.7 + Math.pow(t, 1.5) * 3.9 + Math.sin(t * 9 + m.spread * 5 + simTime) * 0.34;
          const sweepZ = m.spread * (0.65 + t * 1.5) + Math.cos(t * 7 + m.spread * 3 + simTime) * 0.38;
          arr[i * 3] = sweepX;
          arr[i * 3 + 1] = sweepY;
          arr[i * 3 + 2] = sweepZ;
        }
        attr.needsUpdate = true;
      } else if (curMode === 'brain') {
        const attr = brainSparkGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < brainSparksData.length; i++) {
          const sp = brainSparksData[i];
          const u = (sp.offset + simTime * sp.speed) % 1;
          const p = brainCurves[sp.curveIdx].getPointAt(u);
          arr[i * 3] = p.x;
          arr[i * 3 + 1] = p.y;
          arr[i * 3 + 2] = p.z;
        }
        attr.needsUpdate = true;
        brainGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.14;
        const pulseScale = (streaming ? 2.5 : 2.1) + Math.sin(elapsed * 3.4) * 0.22;
        brainHalo.scale.set(pulseScale, pulseScale, 1);
      } else if (curMode === 'terrain') {
        updateTerrainGeometry(simTime, isLight);
      } else if (curMode === 'neural') {
        const attr = neuralSparkGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < neuralSparks.length; i++) {
          const sp = neuralSparks[i];
          const u = (sp.offset + simTime * sp.speed) % 1;
          const p = neuralCurves[sp.curveIdx].getPointAt(u);
          arr[i * 3] = p.x;
          arr[i * 3 + 1] = p.y;
          arr[i * 3 + 2] = p.z;
        }
        attr.needsUpdate = true;
        neuralGroup.rotation.y = elapsed * 0.22 * speed;
      } else if (curMode === 'gyroid') {
        gyroidMat.uniforms.uTime.value = elapsed * 1.4;
        gyroidMat.uniforms.uStreaming.value = streaming ? 1.0 : 0.0;
        gyroidMat.uniforms.uDensityRatio.value = densityRatio;
        gyroidMat.uniforms.uLightTheme.value = isLight ? 1.0 : 0.0;
        gyroidMat.uniforms.uColorPrimary.value.set(palette.hex);
        gyroidMat.uniforms.uColorSecondary.value.set(palette.secondary);
        gyroidGroup.rotation.y = elapsed * 0.26 * speed;
        gyroidGroup.rotation.x = Math.sin(elapsed * 0.2) * 0.22;
      } else if (curMode === 'hyperboloid') {
        hyperLineMatA.color.set(isLight ? '#18181B' : '#22D3EE');
        hyperLineMatB.color.set(isLight ? '#52525B' : '#EC4899');
        hyperGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.28;
        hyperGroup.rotation.x = elapsed * 0.24 * speed;
      } else {
        hopfGroup.rotation.y = elapsed * 0.32 * speed;
        hopfGroup.rotation.x = Math.sin(elapsed * 0.38) * 0.34;
      }

      const wideScale = Math.max(1.05, Math.min(2.1, camera.aspect / 1.95));
      pipelineGroup.scale.set(wideScale * 1.15, 1.15, 1.0);
      vortexGroup.scale.set(wideScale * 1.2, 1.15, 1.0);
      skillGroup.scale.set(wideScale * 1.15, 1.1, 1.0);
      emberGroup.scale.set(wideScale * 1.25, 1.15, 1.0);
      brainGroup.scale.set(wideScale * 1.15, 1.12, 1.0);
      terrainGroup.scale.set(wideScale * 1.2, 1.12, 1.0);
      neuralGroup.scale.set(wideScale * 1.15, 1.12, 1.0);
      gyroidGroup.scale.setScalar(1.28);
      hyperGroup.scale.set(wideScale * 1.15, 1.12, 1.0);
      hopfGroup.scale.setScalar(1.22);

      const ptr = pointerRef.current;
      ptr.x = THREE.MathUtils.damp(ptr.x, ptr.tx, 7.5, delta);
      ptr.y = THREE.MathUtils.damp(ptr.y, ptr.ty, 7.5, delta);

      const camY = curMode === 'terrain' ? 2.1 : 0.1;
      const camZ =
        curMode === 'hyperboloid' ? 5.1 : curMode === 'terrain' ? 5.8 : 5.35;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, ptr.x * 0.52, 7.0, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camY - ptr.y * 0.36, 7.0, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 7.0, delta);
      camera.lookAt(0, curMode === 'terrain' ? 0.14 : 0, 0);

      if (!isContextLost) {
        renderer.render(scene, camera);
      }

      if (!prefersReduced) {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      glowTexture.dispose();
      pipelineCoreHaloMat.dispose();
      pipelineMats.forEach((m) => m.dispose());
      pipeSparkGeo.dispose();
      pipeSparkMat.dispose();
      pipeBokehGeo.dispose();
      pipeBokehMat.dispose();
      vortexGeo.dispose();
      vortexMat.dispose();
      vBokehGeo.dispose();
      vBokehMat.dispose();
      vortexRingMatCyn.dispose();
      vortexRingMatMag.dispose();
      vortexCoreMat.dispose();
      vortexEyeL.material.dispose();
      vortexEyeR.material.dispose();
      skillMats.forEach((m) => m.dispose());
      leafGeo.dispose();
      leafMat.dispose();
      sBokehGeo.dispose();
      sBokehMat.dispose();
      skillSparkGeo.dispose();
      skillSparkMat.dispose();
      skillHubSprites.forEach((m) => m.dispose());
      emberGeo.dispose();
      emberMat.dispose();
      brainLineMats.forEach((m) => m.dispose());
      brainEndpointGeo.dispose();
      brainEndpointMat.dispose();
      brainSparkGeo.dispose();
      brainSparkMat.dispose();
      brainHaloMat.dispose();
      brainCoreMat.dispose();
      bokehGeo.dispose();
      bokehMat.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      sliceLineGeo.dispose();
      sliceLineMat.dispose();
      tBokehGeo.dispose();
      tBokehMat.dispose();
      neuralLineMats.forEach((m) => m.dispose());
      neuralSparkGeo.dispose();
      neuralSparkMat.dispose();
      nBokehGeo.dispose();
      nBokehMat.dispose();
      gyroidGeo.dispose();
      gyroidMat.dispose();
      hyperGeoA.dispose();
      hyperGeoB.dispose();
      hyperLineMatA.dispose();
      hyperLineMatB.dispose();
      hopfMats.forEach((m) => m.dispose());
      [pipelineGroup, vortexGroup, skillGroup, brainGroup, neuralGroup, hopfGroup].forEach((grp) => {
        grp.traverse((obj) => {
          if (obj instanceof THREE.Line || obj instanceof THREE.LineLoop) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const spec = MODE_SPECS[mode];
  const palette = ACCENT_PALETTES[accent];

  // Live running 8-node floating swarm cards for Pipeline mode (1:1 Frame 00:00 & 00:05)
  const pipelineTopCards: StageCardItem[] = [
    {
      id: 'schedule_led',
      name: 'schedule_led',
      accent: '#22D3EE',
      row1k: 't+03',
      row1v: `${(31 + (liveTick % 9)).toString()}s preheat`,
      row2k: 'status',
      row2v: isStreaming ? 'streaming' : 'live - active',
      gate: 'gate 1',
    },
    {
      id: 'vector_db',
      name: 'vector_db',
      accent: '#10B981',
      row1k: 'dims',
      row1v: `${1530 + (liveTick % 12)}`,
      row2k: 'latency',
      row2v: `${11 + (liveTick % 7)} ms`,
      gate: 'gate 2',
    },
    {
      id: 'kb_index',
      name: 'kb_index',
      accent: '#EC4899',
      row1k: 'viral_fit',
      row1v: `0.${87 + (liveTick % 9)}`,
      row2k: 'score',
      row2v: 'queued',
      gate: 'gate 3',
    },
    {
      id: 'lead_json',
      name: 'lead.json',
      accent: '#A855F7',
      row1k: 'schema',
      row1v: 'typed',
      row2k: 'budget',
      row2v: '$25 / mo',
      gate: 'gate 4',
    },
  ];

  const pipelineBottomCards: StageCardItem[] = [
    {
      id: 'deploy_live',
      name: 'deploy.live',
      accent: '#F59E0B',
      row1k: 'url',
      row1v: 'public',
      row2k: 'status',
      row2v: isStreaming ? 'dispatch' : 'building',
      gate: 'gate 5',
    },
    {
      id: 'webhook',
      name: 'webhook',
      accent: '#38BDF8',
      row1k: 'verify',
      row1v: '99.9%',
      row2k: 'events',
      row2v: `${140 + (liveTick % 25)}/s`,
      gate: 'gate 6',
    },
    {
      id: 'price_gate',
      name: 'price_gate',
      accent: '#F43F5E',
      row1k: 'status',
      row1v: 'waiting',
      row2k: 'ask',
      row2v: 'STOP + ASK',
      gate: 'gate 7',
    },
    {
      id: 'your_call',
      name: 'your_call',
      accent: '#10B981',
      row1k: 'pending',
      row1v: 'queued',
      row2k: 'human',
      row2v: 'approved',
      gate: 'gate 8',
    },
  ];

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        lightTheme ? 'bg-[#D8D8DB] text-zinc-900' : 'bg-[#000000] text-slate-100'
      }`}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        pointerRef.current.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }}
      onMouseLeave={() => {
        pointerRef.current.tx = 0;
        pointerRef.current.ty = 0;
      }}
    >
      {/* Subtle hairline engineering crosshair lines */}
      {showGrid && (
        <svg
          className={`pointer-events-none absolute inset-0 w-full h-full ${
            lightTheme ? 'opacity-15 stroke-zinc-900' : 'opacity-[0.07] stroke-white'
          }`}
          preserveAspectRatio="none"
        >
          <line x1="0" y1="50%" x2="100%" y2="50%" strokeDasharray="2 6" strokeWidth="1" />
          <line x1="50%" y1="0" x2="50%" y2="100%" strokeDasharray="2 6" strokeWidth="1" />
        </svg>
      )}

      <div ref={mountRef} className="w-full h-full relative z-10">
        {webglFailed && (
          <div className="w-full h-full flex items-center justify-center font-mono text-xs text-slate-400">
            3D WebGL stage unavailable in this browser context.
          </div>
        )}
      </div>

      {/* 1:1 PIPELINE TOP 4-COLUMN SIGNAL STRIP + 8 TRANSLUCENT PERIMETER CARDS AROUND OPEN CENTER (Frame 00:00–00:01) */}
      {mode === 'pipeline' && (
        <>
          <div className="pointer-events-none hidden md:grid grid-cols-4 gap-2 w-[82%] max-w-5xl left-1/2 -translate-x-1/2 top-2 absolute z-20">
            {[
              { name: 'whatsapp_intake', val: '205ms', c: '#22D3EE', p: 0.3 },
              { name: 'knowledge_index', val: '65ms', c: '#A855F7', p: 1.5 },
              { name: 'benefits', val: '382ms', c: '#10B981', p: 2.7 },
              { name: 'guardrails', val: '34ms', c: '#F59E0B', p: 4.1 },
            ].map((sig) => {
              const pts = Array.from({ length: 18 }, (_, i) => {
                const x = i * 10;
                const y = 14 - (Math.sin(i * 0.8 + liveTick * 0.4 + sig.p) * 5 + 5);
                return `${x},${y.toFixed(1)}`;
              }).join(' ');
              return (
                <div
                  key={sig.name}
                  className="bg-black/45 backdrop-blur-[2px] border border-white/[0.08] px-2 py-1 font-mono text-[8.5px]"
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span style={{ color: sig.c }}>{sig.name}</span>
                    <span className="text-slate-400 tabular-nums">{sig.val}</span>
                  </div>
                  <svg viewBox="0 0 170 18" className="w-full h-3.5 overflow-visible">
                    <polyline fill="none" stroke={sig.c} strokeWidth="1" strokeOpacity="0.85" points={pts} />
                  </svg>
                </div>
              );
            })}
          </div>

          <div className="pointer-events-none hidden sm:flex flex-col items-center justify-between w-[84%] max-w-5xl left-1/2 -translate-x-1/2 top-[22%] bottom-7 absolute z-20">
            <svg
              viewBox="0 0 900 240"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
              preserveAspectRatio="none"
            >
              <line x1="115" y1="36" x2="450" y2="120" stroke="#22D3EE" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="340" y1="36" x2="450" y2="120" stroke="#10B981" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="560" y1="36" x2="450" y2="120" stroke="#EC4899" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="785" y1="36" x2="450" y2="120" stroke="#A855F7" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="115" y1="204" x2="450" y2="120" stroke="#F59E0B" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="340" y1="204" x2="450" y2="120" stroke="#38BDF8" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="560" y1="204" x2="450" y2="120" stroke="#F43F5E" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="785" y1="204" x2="450" y2="120" stroke="#10B981" strokeDasharray="3 4" strokeWidth="1" />
            </svg>

            <div className="grid grid-cols-4 gap-6 w-full relative z-10">
              {pipelineTopCards.map((card) => (
                <div
                  key={card.id}
                  className={`border px-2.5 py-1 font-mono text-[9.5px] space-y-0.5 backdrop-blur-[2px] ${
                    lightTheme
                      ? 'border-zinc-900/20 bg-white/75 text-zinc-900'
                      : 'border-white/[0.12] bg-black/55 text-slate-200'
                  }`}
                  style={!lightTheme ? { borderTopColor: card.accent, borderTopWidth: '1.5px' } : undefined}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-0.5">
                    <span className="font-semibold" style={{ color: lightTheme ? '#09090B' : card.accent }}>
                      {card.name}
                    </span>
                    <span className="text-[8px] opacity-55">{card.gate}</span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] tabular-nums">
                    <span className="opacity-55">{card.row1k}</span>
                    <span>{card.row1v}</span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] tabular-nums">
                    <span className="opacity-55">{card.row2k}</span>
                    <span style={{ color: card.accent }}>{card.row2v}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-6 w-full relative z-10">
              {pipelineBottomCards.map((card) => (
                <div
                  key={card.id}
                  className={`border px-2.5 py-1 font-mono text-[9.5px] space-y-0.5 backdrop-blur-[2px] ${
                    lightTheme
                      ? 'border-zinc-900/20 bg-white/75 text-zinc-900'
                      : 'border-white/[0.12] bg-black/55 text-slate-200'
                  }`}
                  style={!lightTheme ? { borderTopColor: card.accent, borderTopWidth: '1.5px' } : undefined}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-0.5">
                    <span className="font-semibold" style={{ color: lightTheme ? '#09090B' : card.accent }}>
                      {card.name}
                    </span>
                    <span className="text-[8px] opacity-55">{card.gate}</span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] tabular-nums">
                    <span className="opacity-55">{card.row1k}</span>
                    <span>{card.row1v}</span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] tabular-nums">
                    <span className="opacity-55">{card.row2k}</span>
                    <span style={{ color: card.accent }}>{card.row2v}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pointer-events-none hidden sm:flex items-center gap-3 absolute left-1/2 -translate-x-1/2 bottom-1.5 z-20 px-3 py-0.5 bg-black/75 border border-white/[0.1] font-mono text-[9px] text-slate-300 tabular-nums">
            <span className="text-white font-semibold">DAYS 1–2 · WORKING PROTOTYPE</span>
            <span className="text-slate-600">|</span>
            <span className="text-cyan-400">14 agents</span>
            <span className="text-emerald-400">8 gates</span>
            <span className="text-amber-400">{(14.2 + (liveTick % 9) * 0.1).toFixed(1)}k tok/s</span>
          </div>
        </>
      )}

      {/* VORTEX FLOATING TAGS + TARGETING LEADER LINES (1:1 Frame 00:02) */}
      {mode === 'vortex' && (
        <>
          <svg
            className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full z-20"
            viewBox="0 0 1000 400"
            preserveAspectRatio="none"
          >
            <polyline points="200,98 345,172 440,192" fill="none" stroke="#22D3EE" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="440" cy="192" r="3" fill="#FFFFFF" />
            <polyline points="800,108 665,168 560,192" fill="none" stroke="#F472B6" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="560" cy="192" r="3" fill="#FFFFFF" />
            <polyline points="230,295 360,235 450,210" fill="none" stroke="#F472B6" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="450" cy="210" r="2.5" fill="#F472B6" />
            <polyline points="775,295 630,238 545,212" fill="none" stroke="#E879F9" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="545" cy="212" r="3" fill="#FFFFFF" />
          </svg>
          <div className="pointer-events-none hidden sm:block absolute left-[6%] top-[14%] z-20 border border-cyan-400/50 bg-black/80 px-2.5 py-1 font-mono text-[9.5px] text-cyan-200 tabular-nums">
            CHOOSE / LENS · 0.{86 + (liveTick % 8)}
          </div>
          <div className="pointer-events-none hidden sm:block absolute right-[6%] top-[16%] z-20 border border-pink-400/50 bg-black/80 px-2.5 py-1 font-mono text-[9.5px] text-pink-200 tabular-nums">
            HIGH IN · 0.8{liveTick % 9}
          </div>
          <div className="pointer-events-none hidden sm:block absolute left-[8%] bottom-[16%] z-20 border border-fuchsia-400/45 bg-black/80 px-2.5 py-1 font-mono text-[9.5px] text-fuchsia-200 tabular-nums">
            r_coef · 0.08{(liveTick % 5) + 4}
          </div>
          <div className="pointer-events-none hidden sm:block absolute right-[8%] bottom-[16%] z-20 border border-pink-400/50 bg-black/80 px-2.5 py-1 font-mono text-[9.5px] text-white tabular-nums">
            GATE / PASS · 0.9{liveTick % 9}
          </div>
        </>
      )}

      {/* EMBER STREAM MINIMAL CORNER STAMP (1:1 Frame 00:08) */}
      {mode === 'ember' && (
        <>
          <div className="pointer-events-none hidden sm:block absolute left-3 top-3 z-20 border border-amber-400/35 bg-black/75 px-2.5 py-1 font-mono text-[9px] text-slate-300">
            <span className="text-emerald-400 font-semibold">LEAF-05</span> // EMBER PLUME ·{' '}
            <span className="text-amber-300 tabular-nums">{(4.2 + (liveTick % 5) * 0.1).toFixed(1)}k tok/s</span>
          </div>
          <div className="pointer-events-none hidden sm:block absolute right-4 bottom-4 z-20 border border-rose-400/35 bg-black/75 px-2.5 py-1 font-mono text-[9px] text-rose-300 tabular-nums">
            WAVEFRONT CREST · 14,000 NODES
          </div>
        </>
      )}

      {/* SECOND BRAIN INPUTS / FLOATING MEMORY CARDS / L2 NODES (1:1 Frame 00:04 & 00:09) */}
      {mode === 'brain' && (
        <>
          <svg
            className="pointer-events-none hidden sm:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 z-20 opacity-55"
            viewBox="0 0 200 200"
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke="#F59E0B" strokeWidth="1" strokeDasharray="3 4" />
            <circle cx="100" cy="100" r="72" fill="none" stroke="#FDE68A" strokeWidth="0.75" opacity="0.6" />
          </svg>
          <div className="pointer-events-none hidden sm:flex flex-col gap-0.5 absolute left-[4%] top-1/2 -translate-y-1/2 z-20 font-mono text-[9.5px] text-amber-200/95">
            <div className="text-[8.5px] tracking-widest text-amber-400 mb-0.5">INPUTS</div>
            {BRAIN_INPUT_LABELS.map((lbl) => (
              <div key={lbl} className="leading-tight flex items-center gap-1.5">
                <span className="w-1 h-1 bg-amber-400" />
                <span>{lbl}</span>
              </div>
            ))}
          </div>
          <div className="pointer-events-none hidden md:block absolute left-[24%] top-[24%] z-20 border border-amber-400/35 bg-black/75 px-2 py-0.5 font-mono text-[9px] text-amber-200">
            CLAUDE.local.md · pinned
          </div>
          <div className="pointer-events-none hidden md:block absolute right-[23%] top-[26%] z-20 border border-cyan-400/35 bg-black/75 px-2 py-0.5 font-mono text-[9px] text-cyan-200">
            skills/weekly-review · ready
          </div>
          <div className="pointer-events-none hidden md:block absolute left-[26%] bottom-[24%] z-20 border border-rose-400/35 bg-black/75 px-2 py-0.5 font-mono text-[9px] text-rose-200">
            decisions.md · 0.{89 + (liveTick % 8)}
          </div>
          <div className="pointer-events-none hidden sm:flex flex-col items-end gap-0.5 absolute right-[4%] top-1/2 -translate-y-1/2 z-20 font-mono text-[9.5px] text-amber-200/95">
            <div className="text-[8.5px] tracking-widest text-amber-400 mb-0.5">L2_NODES</div>
            {BRAIN_OUTPUT_LABELS.map((lbl) => (
              <div key={lbl} className="leading-tight flex items-center gap-1.5">
                <span>{lbl}</span>
                <span className="w-1 h-1 bg-amber-400" />
              </div>
            ))}
          </div>
          <div className="pointer-events-none hidden sm:block absolute left-1/2 -translate-x-1/2 bottom-2 z-20 px-3 py-0.5 border border-amber-400/45 bg-black/85 font-mono text-[9.5px] text-amber-300">
            CLAUDE.md / LOADED · {title.toUpperCase()} · {142 + (liveTick % 6)} links
          </div>
        </>
      )}

      {/* TERRAIN BOXED NODE TARGETING (1:1 Frame 00:03) */}
      {mode === 'terrain' && (
        <>
          <svg
            className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full z-20"
            viewBox="0 0 1000 400"
            preserveAspectRatio="none"
          >
            <polyline points="295,125 405,155" fill="none" stroke="#22D3EE" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="405" cy="155" r="2.5" fill="#22D3EE" />
            <polyline points="720,245 595,215" fill="none" stroke="#EC4899" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="595" cy="215" r="2.5" fill="#EC4899" />
          </svg>
          <div className="pointer-events-none hidden sm:block absolute left-[16%] top-[24%] z-20 border border-cyan-400/55 bg-black/85 px-2.5 py-0.5 font-mono text-[9.5px] text-cyan-200 tabular-nums">
            GATE · 0.85
          </div>
          <div className="pointer-events-none hidden sm:block absolute right-[16%] bottom-[28%] z-20 border border-pink-400/55 bg-black/85 px-2.5 py-0.5 font-mono text-[9.5px] text-pink-200 tabular-nums">
            shimmering · 0.8{5 + (liveTick % 4)}
          </div>
          <div className="pointer-events-none hidden sm:block absolute left-[10%] bottom-[14%] z-20 border border-white/30 bg-black/80 px-2.5 py-0.5 font-mono text-[9px] text-white tabular-nums">
            PEAK SLOPE · {(1.42 + (liveTick % 7) * 0.04).toFixed(2)}σ
          </div>
        </>
      )}

      {/* NEURAL PERSPECTIVE GLASS BLADES WITH LIVE ANIMATED MINI WAVES (1:1 Frame 00:05) */}
      {mode === 'neural' && (
        <div className="pointer-events-none hidden sm:grid grid-cols-4 gap-3.5 w-[80%] max-w-5xl left-1/2 -translate-x-1/2 top-4 bottom-4 absolute z-20 items-stretch">
          {[
            {
              name: 'FEED POST',
              sub: 'viral_fit 0.94',
              accent: '#22D3EE',
              rows: [
                ['score', 'lead_quality'],
                ['choice', 'action'],
                ['vScore', `0.9${(liveTick % 5) + 4}`],
                ['lane', activeModelLabel],
              ],
            },
            {
              name: 'SCORE HEAD',
              sub: 'coherence PASS',
              accent: '#EC4899',
              rows: [
                ['gen', 'parallel x4'],
                ['state', 'consider'],
                ['role', roleName.split(' ')[0]],
                ['gate', 'PASS 0.92'],
              ],
            },
            {
              name: 'DRAFT REPLY',
              sub: `${activeContextLabels.length} rules pinned`,
              accent: '#A855F7',
              rows: [
                ['hook_call', 'semantic'],
                ['tone', 'optimization'],
                ['rules', `${activeContextLabels.length} active`],
                ['guard', 'strict'],
              ],
            },
            {
              name: 'CALENDAR',
              sub: isStreaming ? 'DISPATCH LIVE' : 'ready queue',
              accent: '#10B981',
              rows: [
                ['cal_sync', '09:30 UTC'],
                ['resize', 'frame x4'],
                ['slack', 'ping ok'],
                ['status', isStreaming ? 'STREAM' : 'SCHEDULED'],
              ],
            },
          ].map((col, idx) => {
            const pts = Array.from({ length: 16 }, (_, i) => {
              const x = i * 10;
              const y = 10 - (Math.sin(i * 0.75 + liveTick * 0.45 + idx) * 4 + 4);
              return `${x},${y.toFixed(1)}`;
            }).join(' ');
            return (
              <div
                key={col.name}
                className="border bg-black/55 backdrop-blur-[3px] px-3 py-2.5 font-mono flex flex-col justify-between"
                style={{
                  borderColor: `${col.accent}55`,
                  transform: `perspective(760px) rotateY(${(idx - 1.5) * 6}deg)`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between border-b border-white/[0.1] pb-1 mb-1.5 text-[10px]">
                    <span className="font-bold tracking-wide" style={{ color: col.accent }}>
                      {col.name}
                    </span>
                    <span className="text-slate-500">0{idx + 1}</span>
                  </div>
                  <svg viewBox="0 0 150 14" className="w-full h-3.5 mb-2 overflow-visible">
                    <polyline fill="none" stroke={col.accent} strokeWidth="1.2" points={pts} />
                  </svg>
                  <div className="text-[10px] text-white mb-2">{col.sub}</div>
                  <div className="space-y-1">
                    {col.rows.map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between text-[8.5px] border border-white/[0.06] bg-black/45 px-1.5 py-0.5"
                      >
                        <span className="text-slate-500">{k}</span>
                        <span style={{ color: col.accent }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-t border-white/[0.08] pt-1 flex items-center justify-between text-[8.5px] text-slate-400">
                  <span>lane</span>
                  <span style={{ color: col.accent }}>ACTIVE</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SKILL GRAPH 3-HUB TOP + ELLIPTICAL ORBIT LABELS (1:1 Frame 00:06) */}
      {mode === 'skillgraph' && (
        <>
          <div className="pointer-events-none hidden md:flex items-center justify-between w-[52%] left-1/2 -translate-x-1/2 top-[12%] absolute z-20 font-mono text-[9.5px]">
            <span className="px-2.5 py-0.5 border border-rose-400/55 bg-black/85 text-rose-300 tabular-nums">
              RESEARCH · 42
            </span>
            <span className="px-2.5 py-0.5 border border-amber-400/55 bg-black/85 text-amber-300 tabular-nums">
              REVIEW · 56
            </span>
            <span className="px-2.5 py-0.5 border border-cyan-400/55 bg-black/85 text-cyan-300 tabular-nums">
              BUILD · 48
            </span>
          </div>
          <div className="pointer-events-none hidden md:flex items-center justify-between w-[78%] left-1/2 -translate-x-1/2 bottom-[10%] absolute z-20 font-mono text-[8.5px] tracking-wider text-slate-300">
            <span className="border border-rose-400/40 bg-black/80 px-2 py-0.5 text-rose-200">KNOWLEDGE</span>
            <span className="border border-amber-400/40 bg-black/80 px-2 py-0.5 text-amber-200">BENCHMARK</span>
            <span className="border border-cyan-400/40 bg-black/80 px-2 py-0.5 text-cyan-200">VERIFICATION</span>
            <span className="border border-white/25 bg-black/80 px-2 py-0.5 text-white">REFLECTION</span>
          </div>
        </>
      )}

      {/* CHROMATIC MATH ENGINES: GYROID / HYPERBOLOID / HOPF HUD */}
      {(mode === 'gyroid' || mode === 'hyperboloid' || mode === 'hopf') && (
        <>
          <div
            className={`pointer-events-none hidden sm:flex items-center justify-between w-[86%] max-w-5xl left-1/2 -translate-x-1/2 top-2.5 absolute z-20 font-mono text-[9.5px] px-3 py-1 border backdrop-blur-[2px] ${
              lightTheme
                ? 'border-zinc-900/20 bg-white/80 text-zinc-900'
                : 'border-white/[0.12] bg-black/65 text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="font-bold" style={{ color: palette.hex }}>
                {spec.code} // {spec.title}
              </span>
              <span className="opacity-60">{spec.subLabel}</span>
            </div>
            <span className="tabular-nums opacity-85">{spec.countLabel}</span>
          </div>

          <div
            className={`pointer-events-none hidden sm:flex items-center justify-between gap-4 w-[86%] max-w-5xl left-1/2 -translate-x-1/2 bottom-2.5 absolute z-20 font-mono text-[9.5px] px-3 py-1 border backdrop-blur-[2px] ${
              lightTheme
                ? 'border-zinc-900/20 bg-white/80 text-zinc-900'
                : 'border-white/[0.12] bg-black/70 text-slate-300'
            }`}
          >
            <span className="truncate">{spec.formula}</span>
            <div className="flex items-center gap-3 shrink-0 tabular-nums">
              <span className="opacity-70">{spec.constraint}</span>
              <span style={{ color: palette.hex }}>
                {isStreaming ? 'STREAM_MODULATION' : `PHASE ${(liveTick * 0.12).toFixed(2)}π`}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Hidden ref target for zero-re-render clock update */}
      <span ref={clockTextRef} className="sr-only" aria-hidden="true" />
      <span className="sr-only" style={{ color: palette.hex }}>{spec.code}</span>
    </div>
  );
}
