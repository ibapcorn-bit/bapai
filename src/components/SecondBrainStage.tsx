import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { AccentId, Brain3DMode, DensityLevel } from '../types';
import { ACCENT_PALETTES } from '../data/roles';

export interface Brain3DModeSpec {
  id: Brain3DMode;
  key: string;
  label: string;
  code: string;
  title: string;
  formula: string;
  subLabel: string;
  constraint: string;
  countLabel: string;
  color: string;
  shortcut: string;
}

export const BRAIN_3D_MODES: Brain3DModeSpec[] = [
  {
    id: 'pipeline',
    key: 'PIPELINE',
    label: 'Pipeline',
    code: '01',
    title: 'DECISION PIPELINE // MULTI-AGENT SWARM',
    formula: 'SCHEDULE_LED → VECTOR_DB → KB_INDEX → DEPLOY.LIVE',
    subLabel: 'FLOW / 4-CHROMATIC BURST',
    constraint: '6 active gates',
    countLabel: '12 parallel lanes · multi-hue rays',
    color: '#22D3EE',
    shortcut: '1',
  },
  {
    id: 'vortex',
    key: 'VORTEX',
    label: 'Vortex',
    code: '02',
    title: 'ORBITAL SIGNAL ENGINE // VORTEX',
    formula: 'CHOOSE / LENS → GATE / PASS 0.96',
    subLabel: 'MAGENTA / VORTEX CORE',
    constraint: 'HIGH IN 0.87',
    countLabel: '4,800 orbital plasma nodes',
    color: '#EC4899',
    shortcut: '2',
  },
  {
    id: 'terrain',
    key: 'MONO FIELD',
    label: 'Terrain',
    code: '07',
    title: 'CONFIDENCE FIELD // MONO',
    formula: 'z(x,y,t) = Σ exp(-r²) + sin(x)cos(y)',
    subLabel: 'GATE 0.85 / CHECK 0.87',
    constraint: '12,600 nodes',
    countLabel: '12,600 corpus elevation points',
    color: '#E2E8F0',
    shortcut: '3',
  },
  {
    id: 'brain',
    key: 'BRAIN CORE',
    label: 'Brain',
    code: '06',
    title: 'SECOND BRAIN // MEMORY CORE',
    formula: 'INPUTS → CONVERGENT SYNTHESIS → L2 NODES',
    subLabel: 'CLAUDE.md / CONVERGENT',
    constraint: '64 pathways',
    countLabel: '64 convergent splines · 1,280 links',
    color: '#F59E0B',
    shortcut: '4',
  },
  {
    id: 'neural',
    key: 'NEURAL',
    label: 'Neural',
    code: '08',
    title: 'NEURAL // TASTE MODEL',
    formula: 'v(x,y,z) · 140 CONTINUOUS CURL FILAMENTS',
    subLabel: 'ATTRACTOR / CURL VORTEX',
    constraint: '140 filaments',
    countLabel: '140 braided curl filaments',
    color: '#A855F7',
    shortcut: '5',
  },
  {
    id: 'skillgraph',
    key: 'SWARMS',
    label: 'Swarms',
    code: '03',
    title: 'ENGINEERING // FOR SWARMS',
    formula: '4 HUB NODES → 160 DEPENDENCY EDGES → 120 LEAF NODES',
    subLabel: 'CRIMSON / CYAN CANOPY',
    constraint: '160 edges',
    countLabel: '4 hubs · 160 edges · 120 leaves',
    color: '#F43F5E',
    shortcut: '6',
  },
  {
    id: 'ember',
    key: 'EMBER',
    label: 'Ember',
    code: '05',
    title: 'LEAF-05 // EMBER STREAM',
    formula: 'HAIKU → SONNET → OPUS TOKEN PLUME',
    subLabel: 'THERMAL / GRADIENT WAVE',
    constraint: '4,200 embers',
    countLabel: '4,200 thermal gradient nodes',
    color: '#F97316',
    shortcut: '7',
  },
  {
    id: 'gyroid',
    key: 'GYROID 3D',
    label: 'Gyroid',
    code: '09',
    title: 'GYROID / ZERO SURFACE',
    formula: 'sin x cos y + sin y cos z + sin z cos x = 0',
    subLabel: 'MINIMAL / PERIODIC SURFACE',
    constraint: 'f(x,y,z) = 0',
    countLabel: 'implicit minimal surface',
    color: '#22D3EE',
    shortcut: '8',
  },
  {
    id: 'hyperboloid',
    key: 'MANIFOLD',
    label: 'Manifold',
    code: '10',
    title: 'CONTEXT / MANIFOLD',
    formula: 'x²/a² + y²/b² - z²/c² = 1',
    subLabel: 'HYPERBOLIC / RULED SURFACE',
    constraint: 'u ∈ ℝ',
    countLabel: '164 ruled fibers',
    color: '#EC4899',
    shortcut: '9',
  },
  {
    id: 'hopf',
    key: 'HOPF 3D',
    label: 'Hopf',
    code: '11',
    title: 'SPACE / HOPF FIBRATION',
    formula: 'S³ → S² · INTERLINKED STEREOGRAPHIC FIBERS',
    subLabel: 'SPHERICAL / CONNECTED',
    constraint: 'θ / φ',
    countLabel: '72 stereographic fibers',
    color: '#A855F7',
    shortcut: '0',
  },
];

const BRAIN_INPUT_NODES = [
  'prompt',
  'CLAUDE.md',
  'memory.md',
  'architect.rules',
  'vault.sql',
  'skills/',
  'agents/',
  'tools.json',
];

const BRAIN_OUTPUT_NODES = [
  'context.pin',
  'recall.vec',
  'system.rules',
  'plan.graph',
  'guardrails.md',
  'dispatch.out',
];

const GYROID_VERT = `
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

const GYROID_FRAG = `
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

function makeGlowSpriteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.78)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.05)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

function makeDiamondShardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    ctx.beginPath();
    ctx.moveTo(32, 7);
    ctx.lineTo(55, 32);
    ctx.lineTo(32, 57);
    ctx.lineTo(9, 32);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

interface Ai3DShardSpec {
  name: string;
  hex: number;
  parts: string[];
}

const AI_3D_SHARDS: Ai3DShardSpec[] = [
  { name: 'ChatGPT', hex: 0x10b981, parts: ['attn', 'gpt-4o', 'tools', 'ctx'] },
  { name: 'Gemini', hex: 0x22d3ee, parts: ['ctx-2m', 'flash', 'vision', 'ground'] },
  { name: 'Claude', hex: 0xf97316, parts: ['reason', 'plan', 'sonnet', 'code'] },
  { name: 'Llama', hex: 0xa855f7, parts: ['weights', 'kv-cache', 'shard', 'infer'] },
  { name: 'DeepSeek', hex: 0x3b82f6, parts: ['moe', 'r1-step', 'route', 'fp8'] },
  { name: 'Grok', hex: 0xf43f5e, parts: ['stream', 'synth', 'token', 'eval'] },
  { name: 'Mistral', hex: 0xfacc15, parts: ['sparse', 'embed', 'chunk', 'edge'] },
  { name: 'Qwen', hex: 0x14b8a6, parts: ['coder', 'q-head', 'align', 'vocab'] },
];

const SHARD_3D_MODES = new Set<Brain3DMode>([
  'pipeline',
  'brain',
  'skillgraph',
  'ember',
  'hopf',
]);

function evalEmberPoint(u: number, spread: number, t: number, out: THREE.Vector3) {
  out.set(
    -4.2 + Math.pow(u, 0.82) * 8.8 + spread * (0.28 + u * 0.95),
    -1.7 + Math.pow(u, 1.5) * 3.9 + Math.sin(u * 9 + spread * 5 + t) * 0.34,
    spread * (0.65 + u * 1.5) + Math.cos(u * 7 + spread * 3 + t) * 0.38
  );
}

function gyroidField(x: number, y: number, z: number): number {
  return Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x);
}

function gyroidGrad(x: number, y: number, z: number): [number, number, number] {
  return [
    Math.cos(x) * Math.cos(y) - Math.sin(z) * Math.sin(x),
    -Math.sin(x) * Math.sin(y) + Math.cos(y) * Math.cos(z),
    -Math.sin(y) * Math.sin(z) + Math.cos(z) * Math.cos(x),
  ];
}

function buildGyroidPointsGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const phase: number[] = [];
  const bound = 4.55;
  for (let i = 0; i < 46; i++) {
    for (let j = 0; j < 46; j++) {
      for (let k = 0; k < 46; k++) {
        let x = (i / 45 - 0.5) * 2 * bound;
        let y = (j / 45 - 0.5) * 2 * bound * 0.72;
        let z = (k / 45 - 0.5) * 2 * bound * 0.72;
        if (
          (x * x) / (bound * bound) +
            (y * y) / (bound * bound * 0.65) +
            (z * z) / (bound * bound * 0.65) >
            1.02 ||
          Math.abs(gyroidField(x, y, z)) > 0.24
        ) {
          continue;
        }
        for (let iter = 0; iter < 3; iter++) {
          const val = gyroidField(x, y, z);
          const [gx, gy, gz] = gyroidGrad(x, y, z);
          const len2 = gx * gx + gy * gy + gz * gz + 1e-6;
          x -= (val * gx) / len2;
          y -= (val * gy) / len2;
          z -= (val * gz) / len2;
        }
        const [nx, ny, nz] = gyroidGrad(x, y, z);
        const nl = Math.hypot(nx, ny, nz) || 1;
        pos.push(x * 0.78, y * 0.78, z * 0.78);
        norm.push(nx / nl, ny / nl, nz / nl);
        phase.push(((i * 7 + j * 13 + k * 19) % 100) / 100);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  return geo;
}

// Pre-allocated helpers to eliminate per-frame allocations
const _tempVec = new THREE.Vector3();
const _tempVec2 = new THREE.Vector3();
const _tempVec3 = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _coreWorld = new THREE.Vector3();
const _coreProj = new THREE.Vector3();
const _shardWorld = new THREE.Vector3();
const _tailWorld = new THREE.Vector3();
const _archVec = new THREE.Vector3();
const _tempCol = new THREE.Color();
const _inkCol = new THREE.Color(0x09090b);
const _terC1 = new THREE.Color();
const _terC2 = new THREE.Color();
const _terC3 = new THREE.Color();
const _terC4 = new THREE.Color();
const _terMix = new THREE.Color();

interface SecondBrainStageProps {
  mode: Brain3DMode;
  accent: AccentId;
  density: DensityLevel;
  lightTheme: boolean;
  showGrid?: boolean;
  isStreaming: boolean;
  autoCycle: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onModeCycleNext?: () => void;
  activeModelLabel: string;
  activeContextLabels: string[];
  roleName: string;
  mainAiName?: string;
}

export function SecondBrainStage({
  mode,
  accent,
  density,
  lightTheme,
  showGrid = true,
  isStreaming,
  autoCycle,
  isExpanded = false,
  onToggleExpand,
  onModeCycleNext,
  activeModelLabel,
  activeContextLabels,
  roleName,
  mainAiName = 'OMNI·AI',
}: SecondBrainStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const timeReadoutRef = useRef<HTMLDivElement | null>(null);
  const coreBadgeRef = useRef<HTMLDivElement | null>(null);
  const coreTitleRef = useRef<HTMLDivElement | null>(null);
  const coreSubRef = useRef<HTMLDivElement | null>(null);

  const cameraStateRef = useRef({
    tx: 0,
    ty: 0,
    x: 0,
    y: 0,
    dragX: 0,
    dragY: 0,
    targetDragX: 0,
    targetDragY: 0,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    lx: 0,
    ly: 0,
  });

  const livePropsRef = useRef({
    mode,
    accent,
    density,
    lightTheme,
    isStreaming,
    autoCycle,
    isExpanded,
    mainAiName: mainAiName.trim() || 'OMNI·AI',
  });

  const cycleNextRef = useRef(onModeCycleNext);
  cycleNextRef.current = onModeCycleNext;

  const [hudTick, setHudTick] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);
  const [zoomDisplay, setZoomDisplay] = useState(100);

  useEffect(() => {
    livePropsRef.current = {
      mode,
      accent,
      density,
      lightTheme,
      isStreaming,
      autoCycle,
      isExpanded,
      mainAiName: mainAiName.trim() || 'OMNI·AI',
    };
  }, [mode, accent, density, lightTheme, isStreaming, autoCycle, isExpanded, mainAiName]);

  useEffect(() => {
    const id = window.setInterval(
      () => setHudTick((t) => (t + 1) % 1000),
      isStreaming ? 180 : 320
    );
    return () => clearInterval(id);
  }, [isStreaming]);

  const adjustZoom = (delta: number) => {
    const next = Math.min(
      2.2,
      Math.max(0.6, Number((cameraStateRef.current.targetZoom + delta).toFixed(2)))
    );
    cameraStateRef.current.targetZoom = next;
    setZoomDisplay(Math.round(next * 100));
  };

  const resetCamera = () => {
    const cs = cameraStateRef.current;
    cs.targetDragX = 0;
    cs.targetDragY = 0;
    cs.targetZoom = 1;
    setZoomDisplay(100);
  };

  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const reducedMotion =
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

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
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
    mount.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const glowTex = makeGlowSpriteTexture(maxAniso);
    const diamondTex = makeDiamondShardTexture(maxAniso);

    // ------------------------------------------------------------------
    // 1. PIPELINE
    // ------------------------------------------------------------------
    const pipelineGroup = new THREE.Group();
    const pipeHex = [0x22d3ee, 0xec4899, 0x10b981, 0xf59e0b, 0xa855f7, 0xf43f5e];
    const pipeLineMats = pipeHex.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
        })
    );
    const pipeCurves: THREE.CubicBezierCurve3[] = [];
    const pipeParticles: { curveIdx: number; offset: number; speed: number }[] = [];
    const pipePartCols: number[] = [];

    for (let i = 0; i < 220; i++) {
      const ang = (i / 220) * Math.PI * 2;
      const rad = 3.6 + (i % 6) * 0.85;
      const ex = Math.cos(ang) * rad * 1.65;
      const ey = Math.sin(ang) * rad * 0.92;
      const ez = Math.sin(i * 1.7) * 1.35;
      const cIdx = i % pipeHex.length;
      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(Math.cos(ang + 0.35) * 0.28, Math.sin(ang + 0.35) * 0.18, 0),
        new THREE.Vector3(ex * 0.34, ey * 0.68 + 0.35, ez * 0.4),
        new THREE.Vector3(ex * 0.74, ey * 0.88, ez * 0.8),
        new THREE.Vector3(ex, ey, ez)
      );
      pipeCurves.push(curve);
      pipelineGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
          pipeLineMats[cIdx]
        )
      );
      _tempCol.setHex(pipeHex[cIdx]);
      for (let k = 0; k < 5; k++) {
        pipeParticles.push({
          curveIdx: pipeCurves.length - 1,
          offset: (k / 5 + i * 0.04) % 1,
          speed: 0.24 + (i % 5) * 0.045,
        });
        pipePartCols.push(_tempCol.r, _tempCol.g, _tempCol.b);
      }
    }

    const pipePartPos = new Float32Array(pipeParticles.length * 3);
    const pipePartGeo = new THREE.BufferGeometry();
    pipePartGeo.setAttribute('position', new THREE.BufferAttribute(pipePartPos, 3));
    pipePartGeo.setAttribute('color', new THREE.Float32BufferAttribute(pipePartCols, 3));
    const pipePartMat = new THREE.PointsMaterial({
      size: 0.15,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    pipelineGroup.add(new THREE.Points(pipePartGeo, pipePartMat));

    const pipeBgPos: number[] = [];
    const pipeBgCol: number[] = [];
    for (let i = 0; i < 1100; i++) {
      pipeBgPos.push(
        (((i * 73) % 100) / 100 - 0.5) * 14.5,
        (((i * 41) % 100) / 100 - 0.5) * 6.4,
        (((i * 59) % 100) / 100 - 0.5) * 4.2
      );
      _tempCol.setHex(pipeHex[i % pipeHex.length]);
      pipeBgCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
    }
    const pipeBgGeo = new THREE.BufferGeometry();
    pipeBgGeo.setAttribute('position', new THREE.Float32BufferAttribute(pipeBgPos, 3));
    pipeBgGeo.setAttribute('color', new THREE.Float32BufferAttribute(pipeBgCol, 3));
    const pipeBgMat = new THREE.PointsMaterial({
      size: 0.12,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    pipelineGroup.add(new THREE.Points(pipeBgGeo, pipeBgMat));

    const pipeCoreMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pipeCoreSprite = new THREE.Sprite(pipeCoreMat);
    pipeCoreSprite.scale.set(2.2, 2.2, 1);
    pipelineGroup.add(pipeCoreSprite);
    scene.add(pipelineGroup);

    // ------------------------------------------------------------------
    // 2. VORTEX
    // ------------------------------------------------------------------
    const vortexGroup = new THREE.Group();
    const vortexCount = 12000;
    const vortexPos = new Float32Array(vortexCount * 3);
    const vortexCol = new Float32Array(vortexCount * 3);
    const vortexNodes: { a: number; r: number; yOff: number; spd: number }[] = [];
    const vc1 = new THREE.Color(0xf472b6);
    const vc2 = new THREE.Color(0xec4899);
    const vc3 = new THREE.Color(0xc084fc);
    const vc4 = new THREE.Color(0x22d3ee);
    const vc5 = new THREE.Color(0xffffff);

    for (let i = 0; i < vortexCount; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const frac = (i * 0.618033) % 1;
      const r = 0.78 + Math.pow(frac, 0.74) * 3.85;
      const yOff = Math.sin(i * 1.3) * 0.44 * (1 - frac * 0.45);
      vortexNodes.push({ a, r, yOff, spd: 0.85 + (1 - frac) * 1.35 });
      const chosen = frac < 0.2 ? vc5 : frac < 0.46 ? vc2 : frac < 0.68 ? vc1 : frac < 0.84 ? vc3 : vc4;
      vortexCol[i * 3] = chosen.r;
      vortexCol[i * 3 + 1] = chosen.g;
      vortexCol[i * 3 + 2] = chosen.b;
    }

    const vortexGeo = new THREE.BufferGeometry();
    vortexGeo.setAttribute('position', new THREE.BufferAttribute(vortexPos, 3));
    vortexGeo.setAttribute('color', new THREE.BufferAttribute(vortexCol, 3));
    const vortexMat = new THREE.PointsMaterial({
      size: 0.115,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    vortexGroup.add(new THREE.Points(vortexGeo, vortexMat));

    const vRingMatA = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
    });
    const vRingMatB = new THREE.LineBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
    });
    for (let e = 0; e < 24; e++) {
      const rad = 1.05 + e * 0.18;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 64; s++) {
        const ang = (s / 64) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * rad * 1.48,
            Math.sin(ang) * rad * 0.4 + Math.sin(ang * 3 + e) * 0.08,
            Math.sin(ang) * rad * 0.85
          )
        );
      }
      vortexGroup.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(pts),
          e % 4 === 0 ? vRingMatA : vRingMatB
        )
      );
    }

    const vCenterMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xf472b6,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vCenterSprite = new THREE.Sprite(vCenterMat);
    vCenterSprite.scale.set(3.4, 1.8, 1);
    vortexGroup.add(vCenterSprite);

    const vLeftSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    vLeftSprite.position.set(-1.35, 0.08, 0.4);
    vLeftSprite.scale.set(1.35, 1.35, 1);

    const vRightSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xfef08a,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    vRightSprite.position.set(1.35, -0.05, 0.4);
    vRightSprite.scale.set(1.2, 1.2, 1);
    vortexGroup.add(vLeftSprite, vRightSprite);

    const vBgPos: number[] = [];
    const vBgCol: number[] = [];
    const vBgHex = [0xec4899, 0xf472b6, 0xc084fc, 0x22d3ee, 0xffffff];
    for (let i = 0; i < 650; i++) {
      vBgPos.push(
        (((i * 67) % 100) / 100 - 0.5) * 14,
        (((i * 43) % 100) / 100 - 0.5) * 6,
        (((i * 59) % 100) / 100 - 0.5) * 3.8 - 0.4
      );
      _tempCol.setHex(vBgHex[i % vBgHex.length]);
      vBgCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
    }
    const vBgGeo = new THREE.BufferGeometry();
    vBgGeo.setAttribute('position', new THREE.Float32BufferAttribute(vBgPos, 3));
    vBgGeo.setAttribute('color', new THREE.Float32BufferAttribute(vBgCol, 3));
    const vBgMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    vortexGroup.add(new THREE.Points(vBgGeo, vBgMat));
    scene.add(vortexGroup);

    // ------------------------------------------------------------------
    // 3. SKILLGRAPH (SWARMS)
    // ------------------------------------------------------------------
    const skillGroup = new THREE.Group();
    const hubs = [
      { x: -2.25, y: 1.55, z: 0.05, color: 0xf43f5e },
      { x: 0, y: 1.72, z: -0.1, color: 0xfbbf24 },
      { x: 2.25, y: 1.55, z: 0.05, color: 0x22d3ee },
    ];
    for (let r = 0; r < 9; r++) {
      const dy = (r - 4) * 0.04;
      hubs.forEach((hub, hIdx) => {
        const c = new THREE.CubicBezierCurve3(
          new THREE.Vector3(0, 2.55 + dy, 0),
          new THREE.Vector3(hub.x * 0.32, 2.45 + dy, 0.1),
          new THREE.Vector3(hub.x * 0.78, hub.y + 0.42, hub.z),
          new THREE.Vector3(hub.x, hub.y, hub.z)
        );
        skillGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(c.getPoints(24)),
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
    const hubLineMats = hubs.map(
      (h) =>
        new THREE.LineBasicMaterial({
          color: h.color,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
        })
    );
    const leafPos: number[] = [];
    const leafCol: number[] = [];
    const skillCurves: THREE.CubicBezierCurve3[] = [];
    const skillBranchHubs: number[] = [];
    const skillPulses: { curveIdx: number; offset: number; speed: number }[] = [];
    const skillPulseCol: number[] = [];
    const skillHex = [0xf43f5e, 0xfb7185, 0xffffff, 0x22d3ee, 0xfbbf24];

    const skillCoreLocal = new THREE.Vector3(0, 1.72, -0.1);
    const skillHubLineCurves: THREE.CubicBezierCurve3[] = hubs.map((hub, hIdx) => {
      const crv = new THREE.CubicBezierCurve3(
        new THREE.Vector3(hub.x, hub.y, hub.z),
        new THREE.Vector3(hub.x * 0.65, hub.y + 0.24, hub.z * 0.5),
        new THREE.Vector3(hub.x * 0.28, skillCoreLocal.y + 0.14, skillCoreLocal.z),
        skillCoreLocal.clone()
      );
      if (hIdx !== 1) {
        skillGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(crv.getPoints(24)),
            new THREE.LineBasicMaterial({
              color: hub.color,
              transparent: true,
              opacity: 0.52,
              blending: THREE.AdditiveBlending,
            })
          )
        );
      }
      return crv;
    });

    for (let ring = 0; ring < 6; ring++) {
      const count = 34 + ring * 8;
      const rx = 1.6 + ring * 0.92;
      const rz = 0.72 + ring * 0.38;
      const yBase = -0.82 - ring * 0.14;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + ring * 0.21;
        const lx = Math.cos(ang) * rx;
        const lz = Math.sin(ang) * rz;
        const ly = yBase + Math.sin(ang) * 0.34;
        leafPos.push(lx, ly, lz);
        const hIdx = lx < -0.8 ? 0 : lx > 0.8 ? 2 : 1;
        const hub = hubs[hIdx];
        _tempCol.setHex(skillHex[(i + ring) % skillHex.length]);
        leafCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
        const branch = new THREE.CubicBezierCurve3(
          new THREE.Vector3(hub.x, hub.y, hub.z),
          new THREE.Vector3(hub.x * 0.88, 0.75, hub.z * 0.35),
          new THREE.Vector3(lx * 0.82, ly + 0.65, lz * 0.5),
          new THREE.Vector3(lx, ly, lz)
        );
        skillGroup.add(
          new THREE.Line(new THREE.BufferGeometry().setFromPoints(branch.getPoints(24)), hubLineMats[hIdx])
        );
        skillCurves.push(branch);
        skillBranchHubs.push(hIdx);
        for (let k = 0; k < 3; k++) {
          skillPulses.push({
            curveIdx: skillCurves.length - 1,
            offset: (k / 3 + ((ring * 31 + i * 17) % 100) / 100) % 1,
            speed: 0.55 + ((i + ring + k) % 5) * 0.1,
          });
          skillPulseCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
        }
      }
    }

    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(leafPos, 3));
    leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(leafCol, 3));
    const leafMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    skillGroup.add(new THREE.Points(leafGeo, leafMat));

    const skillPulsePos = new Float32Array(skillPulses.length * 3);
    const skillPulseGeo = new THREE.BufferGeometry();
    skillPulseGeo.setAttribute('position', new THREE.BufferAttribute(skillPulsePos, 3));
    skillPulseGeo.setAttribute('color', new THREE.Float32BufferAttribute(skillPulseCol, 3));
    const skillPulseMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    skillGroup.add(new THREE.Points(skillPulseGeo, skillPulseMat));

    const hubSprites: THREE.SpriteMaterial[] = [];
    hubs.forEach((h) => {
      const mat1 = new THREE.SpriteMaterial({
        map: glowTex,
        color: h.color,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      hubSprites.push(mat1);
      const sp1 = new THREE.Sprite(mat1);
      sp1.position.set(h.x, h.y, h.z);
      sp1.scale.set(1.65, 1.65, 1);
      skillGroup.add(sp1);

      const mat2 = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
      });
      hubSprites.push(mat2);
      const sp2 = new THREE.Sprite(mat2);
      sp2.position.set(h.x, h.y, h.z);
      sp2.scale.set(0.32, 0.32, 1);
      skillGroup.add(sp2);
    });

    const skBgPos: number[] = [];
    const skBgCol: number[] = [];
    for (let i = 0; i < 600; i++) {
      skBgPos.push(
        (((i * 71) % 100) / 100 - 0.5) * 14,
        (((i * 39) % 100) / 100 - 0.5) * 6,
        (((i * 61) % 100) / 100 - 0.5) * 3.5 - 0.5
      );
      _tempCol.setHex(skillHex[i % skillHex.length]);
      skBgCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
    }
    const skBgGeo = new THREE.BufferGeometry();
    skBgGeo.setAttribute('position', new THREE.Float32BufferAttribute(skBgPos, 3));
    skBgGeo.setAttribute('color', new THREE.Float32BufferAttribute(skBgCol, 3));
    const skBgMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    skillGroup.add(new THREE.Points(skBgGeo, skBgMat));
    scene.add(skillGroup);

    // ------------------------------------------------------------------
    // 4. EMBER
    // ------------------------------------------------------------------
    const emberGroup = new THREE.Group();
    const emberCount = 14000;
    const emberPos = new Float32Array(emberCount * 3);
    const emberCol = new Float32Array(emberCount * 3);
    const emberData: { u: number; spread: number; spd: number }[] = [];
    const ec1 = new THREE.Color(0xf43f5e);
    const ec2 = new THREE.Color(0xf97316);
    const ec3 = new THREE.Color(0xfacc15);
    const ec4 = new THREE.Color(0xec4899);
    const ec5 = new THREE.Color(0x22d3ee);
    const ec6 = new THREE.Color(0xffffff);

    for (let i = 0; i < emberCount; i++) {
      const u = (i * 0.618033) % 1;
      const spread = (((i * 29) % 100) / 100 - 0.5) * 2.2;
      emberData.push({ u, spread, spd: 0.48 + (i % 7) * 0.075 });
      if (i % 14 === 0) _tempCol.copy(ec6);
      else if (i % 8 === 0) _tempCol.copy(ec5);
      else if (i % 5 === 0) _tempCol.copy(ec4);
      else if (u < 0.42) _tempCol.lerpColors(ec1, ec2, u / 0.42);
      else _tempCol.lerpColors(ec2, ec3, (u - 0.42) / 0.58);
      emberCol[i * 3] = _tempCol.r;
      emberCol[i * 3 + 1] = _tempCol.g;
      emberCol[i * 3 + 2] = _tempCol.b;
    }

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
    const emberMat = new THREE.PointsMaterial({
      size: 0.13,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    emberGroup.add(new THREE.Points(emberGeo, emberMat));
    scene.add(emberGroup);

    // ------------------------------------------------------------------
    // 5. BRAIN CORE
    // ------------------------------------------------------------------
    const brainGroup = new THREE.Group();
    const brainHex = [0xf59e0b, 0xfbbf24, 0xf43f5e, 0x22d3ee, 0xfde68a, 0xec4899];
    const brainLineMats = brainHex.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
        })
    );
    const brainCurves: THREE.CubicBezierCurve3[] = [];
    const brainEnds: number[] = [];
    const brainParts: { curveIdx: number; offset: number; speed: number }[] = [];
    const brainPartCol: number[] = [];

    for (let i = 0; i < 80; i++) {
      const f = i / 79 - 0.5;
      const ly = f * 4.95;
      const lz = Math.sin(i * 0.9) * 0.62;
      const ry = f * 4.75;
      const rz = -Math.sin(i * 0.9) * 0.62;
      const leftC = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-6.1, ly, lz),
        new THREE.Vector3(-2.9, ly * 0.85, lz * 0.7),
        new THREE.Vector3(-1.15, ly * 0.1, lz * 0.12),
        new THREE.Vector3(0, 0, 0)
      );
      const rightC = new THREE.CubicBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1.15, ry * 0.1, rz * 0.12),
        new THREE.Vector3(2.9, ry * 0.85, rz * 0.7),
        new THREE.Vector3(6.1, ry, rz)
      );
      const cIdx = i % brainLineMats.length;
      brainGroup.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftC.getPoints(36)), brainLineMats[cIdx]),
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightC.getPoints(36)), brainLineMats[cIdx])
      );
      brainCurves.push(leftC, rightC);
      brainEnds.push(-6.1, ly, lz, 6.1, ry, rz);
      _tempCol.setHex(brainHex[cIdx]);
      for (let k = 0; k < 5; k++) {
        brainParts.push({
          curveIdx: brainCurves.length - 2,
          offset: (k / 5 + i * 0.07) % 1,
          speed: 0.48 + (i % 5) * 0.08,
        });
        brainPartCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
        brainParts.push({
          curveIdx: brainCurves.length - 1,
          offset: (k / 5 + i * 0.11) % 1,
          speed: 0.48 + (i % 5) * 0.08,
        });
        brainPartCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
      }
    }

    const brEndGeo = new THREE.BufferGeometry();
    brEndGeo.setAttribute('position', new THREE.Float32BufferAttribute(brainEnds, 3));
    const brEndMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.14,
      map: glowTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    brainGroup.add(new THREE.Points(brEndGeo, brEndMat));

    const brPartPos = new Float32Array(brainParts.length * 3);
    const brPartGeo = new THREE.BufferGeometry();
    brPartGeo.setAttribute('position', new THREE.BufferAttribute(brPartPos, 3));
    brPartGeo.setAttribute('color', new THREE.Float32BufferAttribute(brainPartCol, 3));
    const brPartMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    brainGroup.add(new THREE.Points(brPartGeo, brPartMat));

    const brGlowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const brGlowSprite = new THREE.Sprite(brGlowMat);
    brGlowSprite.scale.set(2.9, 2.9, 1);
    brainGroup.add(brGlowSprite);

    const brCoreMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    });
    const brCoreSprite = new THREE.Sprite(brCoreMat);
    brCoreSprite.scale.set(0.55, 0.55, 1);
    brainGroup.add(brCoreSprite);

    const brBgPos: number[] = [];
    const brBgCol: number[] = [];
    for (let i = 0; i < 1100; i++) {
      brBgPos.push(
        (((i * 73) % 100) / 100 - 0.5) * 14.5,
        (((i * 37) % 100) / 100 - 0.5) * 6.2,
        (((i * 53) % 100) / 100 - 0.5) * 4.2 - 0.6
      );
      _tempCol.setHex(brainHex[i % brainHex.length]);
      brBgCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
    }
    const brBgGeo = new THREE.BufferGeometry();
    brBgGeo.setAttribute('position', new THREE.Float32BufferAttribute(brBgPos, 3));
    brBgGeo.setAttribute('color', new THREE.Float32BufferAttribute(brBgCol, 3));
    const brBgMat = new THREE.PointsMaterial({
      size: 0.22,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    brainGroup.add(new THREE.Points(brBgGeo, brBgMat));
    scene.add(brainGroup);

    // ------------------------------------------------------------------
    // 6. TERRAIN (CONFIDENCE FIELD MONO)
    // ------------------------------------------------------------------
    const terrainGroup = new THREE.Group();
    const terPtPos = new Float32Array(40020);
    const terPtCol = new Float32Array(40020);
    const terPtGeo = new THREE.BufferGeometry();
    terPtGeo.setAttribute('position', new THREE.BufferAttribute(terPtPos, 3));
    terPtGeo.setAttribute('color', new THREE.BufferAttribute(terPtCol, 3));
    const terPtMat = new THREE.PointsMaterial({
      size: 0.085,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    terrainGroup.add(new THREE.Points(terPtGeo, terPtMat));

    const terLinePos = new Float32Array(12960);
    const terLineGeo = new THREE.BufferGeometry();
    terLineGeo.setAttribute('position', new THREE.BufferAttribute(terLinePos, 3));
    const terLineMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
    });
    terrainGroup.add(new THREE.LineSegments(terLineGeo, terLineMat));

    const terBgPos: number[] = [];
    const terBgCol: number[] = [];
    const terBgHex = [0x22d3ee, 0xec4899, 0xffffff, 0x38bdf8];
    for (let i = 0; i < 520; i++) {
      terBgPos.push(
        (((i * 73) % 100) / 100 - 0.5) * 13,
        (((i * 37) % 100) / 100) * 3.4 - 0.2,
        (((i * 53) % 100) / 100 - 0.5) * 6.5
      );
      _tempCol.setHex(terBgHex[i % terBgHex.length]);
      terBgCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
    }
    const terBgGeo = new THREE.BufferGeometry();
    terBgGeo.setAttribute('position', new THREE.Float32BufferAttribute(terBgPos, 3));
    terBgGeo.setAttribute('color', new THREE.Float32BufferAttribute(terBgCol, 3));
    const terBgMat = new THREE.PointsMaterial({
      size: 0.13,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    terrainGroup.add(new THREE.Points(terBgGeo, terBgMat));
    scene.add(terrainGroup);

    // ------------------------------------------------------------------
    // 7. NEURAL (TASTE MODEL CURL FILAMENTS)
    // ------------------------------------------------------------------
    const neuralGroup = new THREE.Group();
    const neuLineMats = pipeHex.map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
        })
    );
    const neuCurves: THREE.CatmullRomCurve3[] = [];
    const neuParts: { curveIdx: number; offset: number; speed: number }[] = [];
    const neuPartCols: number[] = [];

    for (let i = 0; i < 160; i++) {
      const pts: THREE.Vector3[] = [];
      const a0 = (i / 160) * Math.PI * 2;
      const p0 = ((i * 0.61803) % 1) * Math.PI;
      for (let k = 0; k <= 36; k++) {
        const frac = k / 36;
        const ang = frac * Math.PI * 2 + a0;
        const rad = 2 + 0.72 * Math.sin(frac * Math.PI * 3 + p0 * 4);
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * rad * 1.55 + Math.sin(ang * 2.1 + p0) * 0.38,
            Math.sin(ang * 1.3 + p0 * 2) * 1.75,
            Math.sin(ang) * rad * 0.98
          )
        );
      }
      const cIdx = i % pipeHex.length;
      neuralGroup.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), neuLineMats[cIdx])
      );
      const crv = new THREE.CatmullRomCurve3(pts, true);
      neuCurves.push(crv);
      _tempCol.setHex(pipeHex[cIdx]);
      for (let k = 0; k < 4; k++) {
        neuParts.push({
          curveIdx: neuCurves.length - 1,
          offset: (k / 4 + i * 0.05) % 1,
          speed: 0.32 + (i % 5) * 0.06,
        });
        neuPartCols.push(_tempCol.r, _tempCol.g, _tempCol.b);
      }
    }

    const neuPartPos = new Float32Array(neuParts.length * 3);
    const neuPartGeo = new THREE.BufferGeometry();
    neuPartGeo.setAttribute('position', new THREE.BufferAttribute(neuPartPos, 3));
    neuPartGeo.setAttribute('color', new THREE.Float32BufferAttribute(neuPartCols, 3));
    const neuPartMat = new THREE.PointsMaterial({
      size: 0.14,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    neuralGroup.add(new THREE.Points(neuPartGeo, neuPartMat));

    const neuBgPos: number[] = [];
    const neuBgCol: number[] = [];
    for (let i = 0; i < 650; i++) {
      neuBgPos.push(
        (((i * 79) % 100) / 100 - 0.5) * 14,
        (((i * 47) % 100) / 100 - 0.5) * 6,
        (((i * 53) % 100) / 100 - 0.5) * 3.6 - 0.5
      );
      _tempCol.setHex(pipeHex[i % pipeHex.length]);
      neuBgCol.push(_tempCol.r, _tempCol.g, _tempCol.b);
    }
    const neuBgGeo = new THREE.BufferGeometry();
    neuBgGeo.setAttribute('position', new THREE.Float32BufferAttribute(neuBgPos, 3));
    neuBgGeo.setAttribute('color', new THREE.Float32BufferAttribute(neuBgCol, 3));
    const neuBgMat = new THREE.PointsMaterial({
      size: 0.15,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    neuralGroup.add(new THREE.Points(neuBgGeo, neuBgMat));
    scene.add(neuralGroup);

    // ------------------------------------------------------------------
    // 8. GYROID ZERO SURFACE
    // ------------------------------------------------------------------
    const gyroidGroup = new THREE.Group();
    const gyroidGeo = buildGyroidPointsGeo();
    const gyroidMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uDensityRatio: { value: 1 },
        uTime: { value: 0 },
        uStreaming: { value: 0 },
        uLightTheme: { value: 0 },
        uColorPrimary: { value: new THREE.Color('#22D3EE') },
        uColorSecondary: { value: new THREE.Color('#EC4899') },
      },
      vertexShader: GYROID_VERT,
      fragmentShader: GYROID_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    gyroidGroup.add(new THREE.Points(gyroidGeo, gyroidMat));
    scene.add(gyroidGroup);

    // ------------------------------------------------------------------
    // 9. HYPERBOLOID (CONTEXT / MANIFOLD)
    // ------------------------------------------------------------------
    const hypGroup = new THREE.Group();
    const hypMatA = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
    });
    const hypMatB = new THREE.LineBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
    });
    const hypPosA = new Float32Array(576);
    const hypPosB = new Float32Array(576);
    for (let e = 0; e < 96; e++) {
      const th = (e / 96) * Math.PI * 2;
      const idx = e * 6;
      hypPosA[idx] = -4.8;
      hypPosA[idx + 1] = Math.cos(th) * 2.15;
      hypPosA[idx + 2] = Math.sin(th) * 2.15;
      hypPosA[idx + 3] = 4.8;
      hypPosA[idx + 4] = Math.cos(th + 2.18) * 2.15;
      hypPosA[idx + 5] = Math.sin(th + 2.18) * 2.15;

      hypPosB[idx] = -4.8;
      hypPosB[idx + 1] = Math.cos(th) * 2.15;
      hypPosB[idx + 2] = Math.sin(th) * 2.15;
      hypPosB[idx + 3] = 4.8;
      hypPosB[idx + 4] = Math.cos(th - 2.18) * 2.15;
      hypPosB[idx + 5] = Math.sin(th - 2.18) * 2.15;
    }
    const hypGeoA = new THREE.BufferGeometry();
    hypGeoA.setAttribute('position', new THREE.BufferAttribute(hypPosA, 3));
    const hypGeoB = new THREE.BufferGeometry();
    hypGeoB.setAttribute('position', new THREE.BufferAttribute(hypPosB, 3));
    hypGroup.add(new THREE.LineSegments(hypGeoA, hypMatA));
    hypGroup.add(new THREE.LineSegments(hypGeoB, hypMatB));
    scene.add(hypGroup);

    // ------------------------------------------------------------------
    // 10. HOPF FIBRATION
    // ------------------------------------------------------------------
    const hopfGroup = new THREE.Group();
    const hopfFibers: THREE.Vector3[][] = [];
    const hopfLineMats = [0x22d3ee, 0xec4899, 0x10b981, 0xf59e0b].map(
      (hex) =>
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
        })
    );
    [0.42, 0.68, 0.94, 1.18].forEach((eta, rIdx) => {
      for (let i = 0; i < 20; i++) {
        const phi = (i / 20) * Math.PI * 2 + rIdx * 0.25;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 64; k++) {
          const t = (k / 64) * Math.PI * 2;
          const x1 = Math.cos(eta) * Math.cos(t + phi * 0.5);
          const x2 = Math.cos(eta) * Math.sin(t + phi * 0.5);
          const x3 = Math.sin(eta) * Math.cos(t - phi * 0.5);
          const x4 = Math.sin(eta) * Math.sin(t - phi * 0.5);
          const den = Math.max(0.28, 1 - x4 * 0.82);
          pts.push(new THREE.Vector3((x1 / den) * 1.12, (x3 / den) * 1.12, (x2 / den) * 1.12));
        }
        hopfFibers.push(pts);
        hopfGroup.add(
          new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(pts),
            hopfLineMats[rIdx % hopfLineMats.length]
          )
        );
      }
    });
    scene.add(hopfGroup);

    // ------------------------------------------------------------------
    // 11. AI SHARD CARRIERS & MAIN AI CORE (PIPELINE, BRAIN, SWARMS, EMBER, HOPF)
    // ------------------------------------------------------------------
    const CARRIER_COUNT = 24;
    const TAIL_STEPS = 6;
    const MAX_TRANSFERS = 20;
    const BEAM_SEGS = 12;
    const BEAM_COMETS = 5;
    const MAX_RIPPLES = 8;

    const aiShardGroup = new THREE.Group();
    aiShardGroup.visible = false;
    scene.add(aiShardGroup);

    const carrierHeadPos = new Float32Array(CARRIER_COUNT * 3);
    const carrierHeadCol = new Float32Array(CARRIER_COUNT * 3);
    const carrierHeadGeo = new THREE.BufferGeometry();
    carrierHeadGeo.setAttribute('position', new THREE.BufferAttribute(carrierHeadPos, 3));
    carrierHeadGeo.setAttribute('color', new THREE.BufferAttribute(carrierHeadCol, 3));
    const carrierHeadMat = new THREE.PointsMaterial({
      size: 0.24,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    aiShardGroup.add(new THREE.Points(carrierHeadGeo, carrierHeadMat));

    const carrierTailPos = new Float32Array(CARRIER_COUNT * TAIL_STEPS * 3);
    const carrierTailCol = new Float32Array(CARRIER_COUNT * TAIL_STEPS * 3);
    const carrierTailGeo = new THREE.BufferGeometry();
    carrierTailGeo.setAttribute('position', new THREE.BufferAttribute(carrierTailPos, 3));
    carrierTailGeo.setAttribute('color', new THREE.BufferAttribute(carrierTailCol, 3));
    const carrierTailMat = new THREE.PointsMaterial({
      size: 0.145,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    aiShardGroup.add(new THREE.Points(carrierTailGeo, carrierTailMat));

    const carrierShardPos = new Float32Array(CARRIER_COUNT * 3);
    const carrierShardCol = new Float32Array(CARRIER_COUNT * 3);
    const carrierShardGeo = new THREE.BufferGeometry();
    carrierShardGeo.setAttribute('position', new THREE.BufferAttribute(carrierShardPos, 3));
    carrierShardGeo.setAttribute('color', new THREE.BufferAttribute(carrierShardCol, 3));
    const carrierShardMat = new THREE.PointsMaterial({
      size: 0.32,
      map: diamondTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    aiShardGroup.add(new THREE.Points(carrierShardGeo, carrierShardMat));

    const tetherPos = new Float32Array(CARRIER_COUNT * 2 * 3);
    const tetherCol = new Float32Array(CARRIER_COUNT * 2 * 3);
    const tetherGeo = new THREE.BufferGeometry();
    tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPos, 3));
    tetherGeo.setAttribute('color', new THREE.BufferAttribute(tetherCol, 3));
    const tetherMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    aiShardGroup.add(new THREE.LineSegments(tetherGeo, tetherMat));

    const beamPos = new Float32Array(MAX_TRANSFERS * BEAM_SEGS * 2 * 3);
    const beamCol = new Float32Array(MAX_TRANSFERS * BEAM_SEGS * 2 * 3);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
    beamGeo.setAttribute('color', new THREE.BufferAttribute(beamCol, 3));
    beamGeo.setDrawRange(0, 0);
    const beamMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
    });
    aiShardGroup.add(new THREE.LineSegments(beamGeo, beamMat));

    const beamCometPos = new Float32Array(MAX_TRANSFERS * BEAM_COMETS * 3);
    const beamCometCol = new Float32Array(MAX_TRANSFERS * BEAM_COMETS * 3);
    const beamCometGeo = new THREE.BufferGeometry();
    beamCometGeo.setAttribute('position', new THREE.BufferAttribute(beamCometPos, 3));
    beamCometGeo.setAttribute('color', new THREE.BufferAttribute(beamCometCol, 3));
    beamCometGeo.setDrawRange(0, 0);
    const beamCometMat = new THREE.PointsMaterial({
      size: 0.28,
      map: diamondTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    aiShardGroup.add(new THREE.Points(beamCometGeo, beamCometMat));

    const coreReticleGroup = new THREE.Group();
    aiShardGroup.add(coreReticleGroup);

    const coreOuterPts = [
      new THREE.Vector3(-0.32, -0.32, 0),
      new THREE.Vector3(0.32, -0.32, 0),
      new THREE.Vector3(0.32, 0.32, 0),
      new THREE.Vector3(-0.32, 0.32, 0),
    ];
    const coreOuterGeo = new THREE.BufferGeometry().setFromPoints(coreOuterPts);
    const coreOuterMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.94,
    });
    const coreOuterLoop = new THREE.LineLoop(coreOuterGeo, coreOuterMat);
    coreReticleGroup.add(coreOuterLoop);

    const coreInnerPts = [
      new THREE.Vector3(0, -0.22, 0),
      new THREE.Vector3(0.22, 0, 0),
      new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(-0.22, 0, 0),
    ];
    const coreInnerGeo = new THREE.BufferGeometry().setFromPoints(coreInnerPts);
    const coreInnerMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const coreInnerLoop = new THREE.LineLoop(coreInnerGeo, coreInnerMat);
    coreReticleGroup.add(coreInnerLoop);

    const coreAuraMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreAuraSprite = new THREE.Sprite(coreAuraMat);
    coreAuraSprite.scale.set(1.35, 1.35, 1);
    coreReticleGroup.add(coreAuraSprite);

    const coreJewelMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    });
    const coreJewelSprite = new THREE.Sprite(coreJewelMat);
    coreJewelSprite.scale.set(0.36, 0.36, 1);
    coreReticleGroup.add(coreJewelSprite);

    const rippleRingPts: THREE.Vector3[] = [];
    for (let s = 0; s < 40; s++) {
      const a = (s / 40) * Math.PI * 2;
      rippleRingPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    const rippleRings: { mesh: THREE.LineLoop; geo: THREE.BufferGeometry; mat: THREE.LineBasicMaterial }[] = [];
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints(rippleRingPts);
      const mat = new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.LineLoop(geo, mat);
      mesh.visible = false;
      coreReticleGroup.add(mesh);
      rippleRings.push({ mesh, geo, mat });
    }

    const shardState = {
      prevU: new Float32Array(CARRIER_COUNT).fill(-1),
      transfers: [] as {
        sx: number;
        sy: number;
        sz: number;
        ax: number;
        ay: number;
        az: number;
        p: number;
        hex: number;
        label: string;
        skillBranchIdx?: number;
        skillStartT?: number;
      }[],
      ripples: [] as { p: number; hex: number }[],
      ingestCount: 0,
      corePulse: 0,
      lastIngestHex: 0x22d3ee,
      lastIngestText: '',
      lastBadgeTitle: '',
      lastBadgeSub: '',
    };

    const resetShardState = () => {
      shardState.prevU.fill(-1);
      shardState.transfers.length = 0;
      shardState.ripples.length = 0;
      shardState.ingestCount = 0;
      shardState.corePulse = 0;
      shardState.lastIngestHex = 0x22d3ee;
      shardState.lastIngestText = '';
      shardState.lastBadgeTitle = '';
      shardState.lastBadgeSub = '';
      beamGeo.setDrawRange(0, 0);
      beamCometGeo.setDrawRange(0, 0);
      for (let i = 0; i < MAX_RIPPLES; i++) rippleRings[i].mesh.visible = false;
    };

    const sampleCarrierLocal = (
      activeMode: Brain3DMode,
      ci: number,
      u: number,
      t: number,
      out: THREE.Vector3
    ) => {
      if (activeMode === 'pipeline') {
        const idx = Math.floor((ci * pipeCurves.length) / CARRIER_COUNT) % pipeCurves.length;
        pipeCurves[idx].getPointAt(u, out);
      } else if (activeMode === 'brain') {
        const idx = (ci * 6 + (ci % 2)) % brainCurves.length;
        brainCurves[idx].getPointAt(u, out);
      } else if (activeMode === 'skillgraph') {
        const idx = Math.floor((ci * skillCurves.length) / CARRIER_COUNT) % skillCurves.length;
        // Run from outer leaf nodes UP along the swarm branch lines toward the hub line
        skillCurves[idx].getPointAt(1 - u, out);
      } else if (activeMode === 'ember') {
        const spread = (((ci * 37) % 100) / 100 - 0.5) * 1.9;
        evalEmberPoint(u, spread, t, out);
      } else {
        const fIdx = Math.floor((ci * hopfFibers.length) / CARRIER_COUNT) % hopfFibers.length;
        const pts = hopfFibers[fIdx];
        const seg = u * (pts.length - 1);
        const i0 = Math.floor(seg) % (pts.length - 1);
        const i1 = i0 + 1;
        out.lerpVectors(pts[i0], pts[i1], seg - Math.floor(seg));
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let simTime = 4.2;
    let autoSwitchAccum = 0;
    let lastModeSeen = livePropsRef.current.mode;
    let lastTimeUpdate = 0;
    const clock = new THREE.Clock();

    const updateTerrainMesh = (t: number, light: boolean) => {
      const posAttr = terPtGeo.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = terPtGeo.getAttribute('color') as THREE.BufferAttribute;
      const lineAttr = terLineGeo.getAttribute('position') as THREE.BufferAttribute;
      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;
      const lArr = lineAttr.array as Float32Array;

      _terC1.set(light ? '#18181B' : '#22D3EE');
      _terC2.set(light ? '#27272A' : '#CBD5E1');
      _terC3.set(light ? '#09090B' : '#EC4899');
      _terC4.set(light ? '#09090B' : '#FFFFFF');

      const heightFn = (x: number, z: number) => {
        const w1 = Math.sin(x * 0.92 + t * 1.15) * Math.cos(z * 0.82 - t * 0.72) * 1.1;
        const w2 = Math.sin(x * 1.9 - z * 1.45 + t * 1.35) * 0.52;
        const g1 = Math.exp(-((x - 1) ** 2 + (z + 0.25) ** 2) * 0.34) * 2.85;
        const g2 = Math.exp(-((x + 2.2) ** 2 + (z - 0.85) ** 2) * 0.4) * 1.95;
        const g3 = Math.exp(-((x - 3.3) ** 2 + (z - 0.95) ** 2) * 0.45) * 1.65;
        return w1 + w2 + g1 + g2 + g3 - 0.95;
      };

      let lineIdx = 0;
      for (let zi = 0; zi < 92; zi++) {
        const z = (zi / 91 - 0.5) * 7.2;
        const drawRidge = zi % 6 === 0 && zi / 6 < 15;
        for (let xi = 0; xi < 145; xi++) {
          const x = (xi / 144 - 0.5) * 12.2;
          const y = heightFn(x, z);
          const idx = (zi * 145 + xi) * 3;
          pArr[idx] = x;
          pArr[idx + 1] = y;
          pArr[idx + 2] = z;

          const normH = Math.min(1, Math.max(0, (y + 0.55) / 2.8));
          if (normH < 0.35) _terMix.lerpColors(_terC1, _terC2, normH / 0.35);
          else if (normH < 0.68) _terMix.lerpColors(_terC2, _terC3, (normH - 0.35) / 0.33);
          else _terMix.lerpColors(_terC3, _terC4, (normH - 0.68) / 0.32);

          const lum = 0.42 + normH * 0.92;
          cArr[idx] = _terMix.r * lum;
          cArr[idx + 1] = _terMix.g * lum;
          cArr[idx + 2] = _terMix.b * lum;

          if (drawRidge && xi < 144) {
            const xNext = ((xi + 1) / 144 - 0.5) * 12.2;
            const yNext = heightFn(xNext, z);
            lArr[lineIdx++] = x;
            lArr[lineIdx++] = y;
            lArr[lineIdx++] = z;
            lArr[lineIdx++] = xNext;
            lArr[lineIdx++] = yNext;
            lArr[lineIdx++] = z;
          }
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      lineAttr.needsUpdate = true;
    };

    const afterDraw = (cb: () => void) => {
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
    };

    const tick = () => {
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const dt = reducedMotion ? 0 : rawDt;
      const elapsed = clock.getElapsedTime();
      const {
        mode: activeMode,
        accent: activeAccent,
        density: activeDensity,
        lightTheme: isLight,
        isStreaming: streaming,
        autoCycle: cycling,
        mainAiName: liveMainAiName,
      } = livePropsRef.current;

      if (activeMode !== lastModeSeen) {
        lastModeSeen = activeMode;
        autoSwitchAccum = 0;
        resetShardState();
      }

      if (cycling) {
        autoSwitchAccum += rawDt;
        if (autoSwitchAccum > 9) {
          autoSwitchAccum = 0;
          cycleNextRef.current?.();
        }
      } else {
        autoSwitchAccum = 0;
      }

      const speedMul = streaming ? 4.2 : 2.85;
      simTime += dt * speedMul;

      if (timeReadoutRef.current && elapsed - lastTimeUpdate > 0.09) {
        lastTimeUpdate = elapsed;
        timeReadoutRef.current.textContent = `t ${simTime.toFixed(3)} / Δt ${(rawDt || 0.016).toFixed(3)}s`;
      }

      const palette = ACCENT_PALETTES[activeAccent] || ACCENT_PALETTES.cyan;
      bgColor.set(isLight ? '#E6E6E8' : '#000000');
      scene.background = bgColor;

      pipelineGroup.visible = activeMode === 'pipeline';
      vortexGroup.visible = activeMode === 'vortex';
      skillGroup.visible = activeMode === 'skillgraph';
      emberGroup.visible = activeMode === 'ember';
      brainGroup.visible = activeMode === 'brain';
      terrainGroup.visible = activeMode === 'terrain';
      neuralGroup.visible = activeMode === 'neural';
      gyroidGroup.visible = activeMode === 'gyroid';
      hypGroup.visible = activeMode === 'hyperboloid';
      hopfGroup.visible = activeMode === 'hopf';

      const densityRatio = activeDensity === 'low' ? 0.48 : activeDensity === 'medium' ? 0.74 : 1.0;

      if (activeMode === 'pipeline') {
        const attr = pipePartGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < pipeParticles.length; i++) {
          const p = pipeParticles[i];
          const u = (p.offset + simTime * p.speed) % 1;
          pipeCurves[p.curveIdx].getPointAt(u, _tempVec);
          arr[i * 3] = _tempVec.x;
          arr[i * 3 + 1] = _tempVec.y;
          arr[i * 3 + 2] = _tempVec.z;
        }
        attr.needsUpdate = true;
        pipelineGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.2;
        const cs = (streaming ? 2.1 : 1.7) + Math.sin(elapsed * 3.5) * 0.18;
        pipeCoreSprite.scale.set(cs, cs, 1);
      } else if (activeMode === 'vortex') {
        const attr = vortexGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < vortexCount; i++) {
          const n = vortexNodes[i];
          const a = n.a + simTime * n.spd * 0.85;
          arr[i * 3] = Math.cos(a) * n.r * 1.48;
          arr[i * 3 + 1] = Math.sin(a) * n.r * 0.4 + n.yOff + Math.sin(a * 2 + simTime) * 0.14;
          arr[i * 3 + 2] = Math.sin(a) * n.r * 0.85;
        }
        attr.needsUpdate = true;
        vortexGroup.rotation.z = Math.sin(elapsed * 0.45) * 0.06;
        vCenterMat.opacity = streaming ? 0.96 : 0.78 + Math.sin(elapsed * 3.5) * 0.14;
        const ns = (streaming ? 1.55 : 1.25) + Math.sin(elapsed * 4.2) * 0.2;
        vLeftSprite.scale.set(ns, ns, 1);
        vRightSprite.scale.set(ns * 0.92, ns * 0.92, 1);
      } else if (activeMode === 'skillgraph') {
        const attr = skillPulseGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < skillPulses.length; i++) {
          const p = skillPulses[i];
          const u = (p.offset + simTime * p.speed) % 1;
          skillCurves[p.curveIdx].getPointAt(u, _tempVec);
          arr[i * 3] = _tempVec.x;
          arr[i * 3 + 1] = _tempVec.y;
          arr[i * 3 + 2] = _tempVec.z;
        }
        attr.needsUpdate = true;
        skillGroup.rotation.y = Math.sin(elapsed * 0.3) * 0.12;
      } else if (activeMode === 'ember') {
        const attr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < emberCount; i++) {
          const d = emberData[i];
          const u = (d.u + simTime * d.spd * 0.62) % 1;
          arr[i * 3] = -4.2 + Math.pow(u, 0.82) * 8.8 + d.spread * (0.28 + u * 0.95);
          arr[i * 3 + 1] =
            -1.7 + Math.pow(u, 1.5) * 3.9 + Math.sin(u * 9 + d.spread * 5 + simTime) * 0.34;
          arr[i * 3 + 2] =
            d.spread * (0.65 + u * 1.5) + Math.cos(u * 7 + d.spread * 3 + simTime) * 0.38;
        }
        attr.needsUpdate = true;
      } else if (activeMode === 'brain') {
        const attr = brPartGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < brainParts.length; i++) {
          const p = brainParts[i];
          const u = (p.offset + simTime * p.speed) % 1;
          brainCurves[p.curveIdx].getPointAt(u, _tempVec);
          arr[i * 3] = _tempVec.x;
          arr[i * 3 + 1] = _tempVec.y;
          arr[i * 3 + 2] = _tempVec.z;
        }
        attr.needsUpdate = true;
        brainGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.14;
        const bs = (streaming ? 2.5 : 2.1) + Math.sin(elapsed * 3.4) * 0.22;
        brGlowSprite.scale.set(bs, bs, 1);
      } else if (activeMode === 'terrain') {
        updateTerrainMesh(simTime, isLight);
      } else if (activeMode === 'neural') {
        const attr = neuPartGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < neuParts.length; i++) {
          const p = neuParts[i];
          const u = (p.offset + simTime * p.speed) % 1;
          neuCurves[p.curveIdx].getPointAt(u, _tempVec);
          arr[i * 3] = _tempVec.x;
          arr[i * 3 + 1] = _tempVec.y;
          arr[i * 3 + 2] = _tempVec.z;
        }
        attr.needsUpdate = true;
        neuralGroup.rotation.y = elapsed * 0.22 * speedMul * 0.3;
      } else if (activeMode === 'gyroid') {
        gyroidMat.uniforms.uTime.value = elapsed * 1.4;
        gyroidMat.uniforms.uStreaming.value = streaming ? 1 : 0;
        gyroidMat.uniforms.uDensityRatio.value = densityRatio;
        gyroidMat.uniforms.uLightTheme.value = isLight ? 1 : 0;
        gyroidMat.uniforms.uColorPrimary.value.set(palette.hex);
        gyroidMat.uniforms.uColorSecondary.value.set(palette.secondary);
        gyroidGroup.rotation.y = elapsed * 0.26 * (streaming ? 1.5 : 1.0);
        gyroidGroup.rotation.x = Math.sin(elapsed * 0.2) * 0.22;
      } else if (activeMode === 'hyperboloid') {
        hypMatA.color.set(isLight ? '#18181B' : '#22D3EE');
        hypMatB.color.set(isLight ? '#52525B' : '#EC4899');
        hypGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.28;
        hypGroup.rotation.x = elapsed * 0.24 * (streaming ? 1.5 : 1.0);
      } else {
        hopfGroup.rotation.y = elapsed * 0.32 * (streaming ? 1.5 : 1.0);
        hopfGroup.rotation.x = Math.sin(elapsed * 0.38) * 0.34;
      }

      const stretchX = Math.max(1.05, Math.min(2.1, camera.aspect / 1.95));
      pipelineGroup.scale.set(stretchX * 1.15, 1.15, 1);
      vortexGroup.scale.set(stretchX * 1.2, 1.15, 1);
      skillGroup.scale.set(stretchX * 1.15, 1.1, 1);
      emberGroup.scale.set(stretchX * 1.25, 1.15, 1);
      brainGroup.scale.set(stretchX * 1.15, 1.12, 1);
      terrainGroup.scale.set(stretchX * 1.2, 1.12, 1);
      neuralGroup.scale.set(stretchX * 1.15, 1.12, 1);
      gyroidGroup.scale.setScalar(1.28);
      hypGroup.scale.set(stretchX * 1.15, 1.12, 1);
      hopfGroup.scale.setScalar(1.22);

      const cs = cameraStateRef.current;
      cs.x = THREE.MathUtils.damp(cs.x, cs.tx, 7.5, rawDt || 0.016);
      cs.y = THREE.MathUtils.damp(cs.y, cs.ty, 7.5, rawDt || 0.016);
      cs.dragX = THREE.MathUtils.damp(cs.dragX, cs.targetDragX, 7.5, rawDt || 0.016);
      cs.dragY = THREE.MathUtils.damp(cs.dragY, cs.targetDragY, 7.5, rawDt || 0.016);
      cs.zoom = THREE.MathUtils.damp(cs.zoom, cs.targetZoom, 8, rawDt || 0.016);

      const baseY = activeMode === 'terrain' ? 2.1 : 0.1;
      const baseZ =
        (activeMode === 'hyperboloid' ? 5.1 : activeMode === 'terrain' ? 5.8 : 5.35) / cs.zoom;

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        (cs.x + cs.dragX) * 0.58,
        7,
        rawDt || 0.016
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        baseY - (cs.y + cs.dragY) * 0.42,
        7,
        rawDt || 0.016
      );
      camera.position.z = THREE.MathUtils.damp(camera.position.z, baseZ, 7, rawDt || 0.016);
      camera.lookAt(0, activeMode === 'terrain' ? 0.14 : 0, 0);
      camera.updateMatrixWorld();

      // Update AI Shard Carriers + Main AI Core for Pipeline, Brain, Swarms, Ember, Hopf
      const hasShards = SHARD_3D_MODES.has(activeMode);
      aiShardGroup.visible = hasShards;

      if (hasShards) {
        const activeGroup =
          activeMode === 'pipeline'
            ? pipelineGroup
            : activeMode === 'brain'
              ? brainGroup
              : activeMode === 'skillgraph'
                ? skillGroup
                : activeMode === 'ember'
                  ? emberGroup
                  : hopfGroup;
        activeGroup.updateMatrixWorld(true);

        // Center Main AI Core on pipeline, brain, hopf; keep swarms on top hub line; anchor ember on circled plume crest
        if (activeMode === 'skillgraph') _coreWorld.copy(skillCoreLocal);
        else if (activeMode === 'ember') _coreWorld.set(2.55, 0.45, 0.25);
        else _coreWorld.set(0, 0, 0);
        _coreWorld.applyMatrix4(activeGroup.matrixWorld);

        const targetBlend = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
        if (carrierHeadMat.blending !== targetBlend) {
          carrierHeadMat.blending = targetBlend;
          carrierTailMat.blending = targetBlend;
          carrierShardMat.blending = targetBlend;
          tetherMat.blending = targetBlend;
          beamMat.blending = targetBlend;
          beamCometMat.blending = targetBlend;
          coreAuraMat.blending = targetBlend;
          rippleRings.forEach((r) => {
            r.mat.blending = targetBlend;
          });
        }

        _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
        shardState.corePulse = Math.max(0, shardState.corePulse - (rawDt || 0.016) * 2.4);

        const headArr = (carrierHeadGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const headColArr = (carrierHeadGeo.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;
        const tailArr = (carrierTailGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const tailColArr = (carrierTailGeo.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;
        const shardArr = (carrierShardGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const shardColArr = (carrierShardGeo.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;
        const tethArr = (tetherGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const tethColArr = (tetherGeo.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;

        const spawn3DTransfer = (
          sx: number,
          sy: number,
          sz: number,
          ci: number,
          uNow: number
        ) => {
          if (shardState.transfers.length >= MAX_TRANSFERS) return;
          const spec3d = AI_3D_SHARDS[ci % AI_3D_SHARDS.length];
          const part = spec3d.parts[(Math.floor(ci / AI_3D_SHARDS.length) + ci) % spec3d.parts.length];

          if (activeMode === 'skillgraph') {
            const branchIdx = Math.floor((ci * skillCurves.length) / CARRIER_COUNT) % skillCurves.length;
            shardState.transfers.push({
              sx,
              sy,
              sz,
              ax: 0,
              ay: 0,
              az: 0,
              p: 0,
              hex: spec3d.hex,
              label: `${spec3d.name}·${part}`,
              skillBranchIdx: branchIdx,
              skillStartT: Math.max(0.22, 1 - uNow),
            });
            return;
          }

          const dx = _coreWorld.x - sx;
          const dy = _coreWorld.y - sy;
          const dz = _coreWorld.z - sz;
          const dist = Math.hypot(dx, dy, dz) || 1;
          if (dist < 0.35) {
            shardState.ingestCount++;
            shardState.corePulse = 1;
            shardState.lastIngestHex = spec3d.hex;
            shardState.lastIngestText = `${spec3d.name}·${part}`;
            if (shardState.ripples.length < MAX_RIPPLES) {
              shardState.ripples.push({ p: 0, hex: spec3d.hex });
            }
            return;
          }
          const arch = Math.min(1.15, dist * 0.28) * (ci % 2 === 0 ? 1 : -1);
          shardState.transfers.push({
            sx,
            sy,
            sz,
            ax: (-dy / dist) * arch,
            ay: (dx / dist) * arch + 0.28,
            az: (ci % 3 - 1) * 0.35,
            p: 0,
            hex: spec3d.hex,
            label: `${spec3d.name}·${part}`,
          });
        };

        const carrierRate = activeMode === 'ember' ? 0.14 : activeMode === 'hopf' ? 0.11 : 0.16;
        for (let ci = 0; ci < CARRIER_COUNT; ci++) {
          const spec3d = AI_3D_SHARDS[ci % AI_3D_SHARDS.length];
          _tempCol.setHex(spec3d.hex);
          if (isLight) _tempCol.lerp(_inkCol, 0.32);

          const spdMul = 0.8 + (ci % 5) * 0.14;
          const u = (simTime * carrierRate * spdMul + ci / CARRIER_COUNT) % 1;
          sampleCarrierLocal(activeMode, ci, u, simTime, _tempVec);
          _tempVec.applyMatrix4(activeGroup.matrixWorld);

          const hIdx = ci * 3;
          headArr[hIdx] = _tempVec.x;
          headArr[hIdx + 1] = _tempVec.y;
          headArr[hIdx + 2] = _tempVec.z;
          headColArr[hIdx] = isLight ? _tempCol.r : Math.min(1, _tempCol.r * 0.65 + 0.35);
          headColArr[hIdx + 1] = isLight ? _tempCol.g : Math.min(1, _tempCol.g * 0.65 + 0.35);
          headColArr[hIdx + 2] = isLight ? _tempCol.b : Math.min(1, _tempCol.b * 0.65 + 0.35);

          // In SWARMS, carry the diamond AI shard strictly in-line along the branch wire;
          // otherwise orbit it cleanly beside the running dot
          if (activeMode === 'skillgraph') {
            const uShard = u >= 0.032 ? u - 0.032 : Math.min(1, u + 0.032);
            sampleCarrierLocal(activeMode, ci, uShard, simTime, _shardWorld);
            _shardWorld.applyMatrix4(activeGroup.matrixWorld);
          } else {
            const ang = elapsed * 3.1 + ci * 1.37;
            const orbR = 0.22;
            _shardWorld
              .copy(_tempVec)
              .addScaledVector(_camRight, Math.cos(ang) * orbR)
              .addScaledVector(_camUp, Math.sin(ang) * orbR);
          }

          shardArr[hIdx] = _shardWorld.x;
          shardArr[hIdx + 1] = _shardWorld.y;
          shardArr[hIdx + 2] = _shardWorld.z;
          shardColArr[hIdx] = _tempCol.r;
          shardColArr[hIdx + 1] = _tempCol.g;
          shardColArr[hIdx + 2] = _tempCol.b;

          const tLineIdx = ci * 6;
          tethArr[tLineIdx] = _tempVec.x;
          tethArr[tLineIdx + 1] = _tempVec.y;
          tethArr[tLineIdx + 2] = _tempVec.z;
          tethArr[tLineIdx + 3] = _shardWorld.x;
          tethArr[tLineIdx + 4] = _shardWorld.y;
          tethArr[tLineIdx + 5] = _shardWorld.z;
          for (let v = 0; v < 2; v++) {
            tethColArr[tLineIdx + v * 3] = _tempCol.r;
            tethColArr[tLineIdx + v * 3 + 1] = _tempCol.g;
            tethColArr[tLineIdx + v * 3 + 2] = _tempCol.b;
          }

          // Comet tail steps along the trajectory
          for (let k = 0; k < TAIL_STEPS; k++) {
            const uk =
              activeMode === 'hopf'
                ? (u - (k + 1) * 0.014 + 1) % 1
                : Math.max(0, u - (k + 1) * 0.014);
            sampleCarrierLocal(activeMode, ci, uk, simTime, _tailWorld);
            _tailWorld.applyMatrix4(activeGroup.matrixWorld);
            const tIdx = (ci * TAIL_STEPS + k) * 3;
            const fade = 1 - k / TAIL_STEPS;
            tailArr[tIdx] = _tailWorld.x;
            tailArr[tIdx + 1] = _tailWorld.y;
            tailArr[tIdx + 2] = _tailWorld.z;
            tailColArr[tIdx] = _tempCol.r * fade;
            tailColArr[tIdx + 1] = _tempCol.g * fade;
            tailColArr[tIdx + 2] = _tempCol.b * fade;
          }

          const prevU = shardState.prevU[ci];
          const wrapped = prevU >= 0 && u < prevU;
          const hitMid =
            (activeMode === 'pipeline' ||
              activeMode === 'brain' ||
              activeMode === 'hopf' ||
              activeMode === 'ember' ||
              activeMode === 'skillgraph') &&
            prevU >= 0 &&
            prevU < 0.5 &&
            u >= 0.5;
          const initialBurst = prevU < 0 && ci % 6 === 0;
          if (wrapped || hitMid || initialBurst) {
            spawn3DTransfer(_shardWorld.x, _shardWorld.y, _shardWorld.z, ci, u);
          }
          shardState.prevU[ci] = u;
        }

        (carrierHeadGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (carrierHeadGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
        (carrierTailGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (carrierTailGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
        (carrierShardGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (carrierShardGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
        (tetherGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (tetherGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

        // Animate active energy beams flying into the Main AI Core
        const bPosArr = (beamGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const bColArr = (beamGeo.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;
        const bcPosArr = (beamCometGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
        const bcColArr = (beamCometGeo.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;
        let activeBeamVerts = 0;
        let activeCometVerts = 0;

        for (let i = shardState.transfers.length - 1; i >= 0; i--) {
          const tr = shardState.transfers[i];
          tr.p += (rawDt || 0.016) * (streaming ? 2.15 : 1.55);
          if (tr.p >= 1) {
            shardState.ingestCount++;
            shardState.corePulse = 1;
            shardState.lastIngestHex = tr.hex;
            shardState.lastIngestText = tr.label;
            if (shardState.ripples.length < MAX_RIPPLES) {
              shardState.ripples.push({ p: 0, hex: tr.hex });
            }
            shardState.transfers.splice(i, 1);
            continue;
          }

          _tempCol.setHex(tr.hex);
          if (isLight) _tempCol.lerp(_inkCol, 0.3);

          const isSkillLine =
            activeMode === 'skillgraph' && tr.skillBranchIdx !== undefined;
          const branchCurve = isSkillLine ? skillCurves[tr.skillBranchIdx!] : null;
          const hubIdx = isSkillLine ? skillBranchHubs[tr.skillBranchIdx!] : 1;
          const startBranchT = tr.skillStartT ?? 0.75;
          const splitFrac = hubIdx === 1 ? 1.0 : 0.62;

          const cpx = (tr.sx + _coreWorld.x) * 0.5 + tr.ax;
          const cpy = (tr.sy + _coreWorld.y) * 0.5 + tr.ay;
          const cpz = (tr.sz + _coreWorld.z) * 0.5 + tr.az;

          const evalTransferPt = (k: number, out: THREE.Vector3) => {
            if (branchCurve) {
              if (k <= splitFrac) {
                const segP = k / splitFrac;
                const branchT = Math.max(0, startBranchT * (1 - segP));
                branchCurve.getPointAt(branchT, out);
              } else {
                const hubP = Math.min(1, (k - splitFrac) / (1 - splitFrac));
                skillHubLineCurves[hubIdx].getPointAt(hubP, out);
              }
              out.applyMatrix4(activeGroup.matrixWorld);
              return;
            }
            const inv = 1 - k;
            out.set(
              inv * inv * tr.sx + 2 * inv * k * cpx + k * k * _coreWorld.x,
              inv * inv * tr.sy + 2 * inv * k * cpy + k * k * _coreWorld.y,
              inv * inv * tr.sz + 2 * inv * k * cpz + k * k * _coreWorld.z
            );
          };

          for (let s = 0; s < BEAM_SEGS; s++) {
            const k0 = branchCurve ? (s / BEAM_SEGS) * tr.p : s / BEAM_SEGS;
            const k1 = branchCurve ? ((s + 1) / BEAM_SEGS) * tr.p : (s + 1) / BEAM_SEGS;
            evalTransferPt(k0, _tempVec2);
            evalTransferPt(k1, _tempVec3);
            const vIdx = activeBeamVerts * 3;
            bPosArr[vIdx] = _tempVec2.x;
            bPosArr[vIdx + 1] = _tempVec2.y;
            bPosArr[vIdx + 2] = _tempVec2.z;
            bPosArr[vIdx + 3] = _tempVec3.x;
            bPosArr[vIdx + 4] = _tempVec3.y;
            bPosArr[vIdx + 5] = _tempVec3.z;
            const alphaScale = (branchCurve ? 0.72 : 0.45) * (1 - tr.p * 0.3);
            bColArr[vIdx] = _tempCol.r * alphaScale;
            bColArr[vIdx + 1] = _tempCol.g * alphaScale;
            bColArr[vIdx + 2] = _tempCol.b * alphaScale;
            bColArr[vIdx + 3] = _tempCol.r * alphaScale;
            bColArr[vIdx + 4] = _tempCol.g * alphaScale;
            bColArr[vIdx + 5] = _tempCol.b * alphaScale;
            activeBeamVerts += 2;
          }

          for (let c = 0; c < BEAM_COMETS; c++) {
            const kt = Math.max(0, tr.p - c * 0.036);
            evalTransferPt(kt, _archVec);
            const cIdx = activeCometVerts * 3;
            const fade = 1 - c * 0.18;
            bcPosArr[cIdx] = _archVec.x;
            bcPosArr[cIdx + 1] = _archVec.y;
            bcPosArr[cIdx + 2] = _archVec.z;
            bcColArr[cIdx] = _tempCol.r * fade;
            bcColArr[cIdx + 1] = _tempCol.g * fade;
            bcColArr[cIdx + 2] = _tempCol.b * fade;
            activeCometVerts++;
          }
        }

        beamGeo.setDrawRange(0, activeBeamVerts);
        (beamGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (beamGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

        beamCometGeo.setDrawRange(0, activeCometVerts);
        (beamCometGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (beamCometGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

        // Position & billboard the Main AI Core reticle + animate absorption ripples
        coreReticleGroup.position.copy(_coreWorld);
        coreReticleGroup.quaternion.copy(camera.quaternion);
        coreOuterLoop.rotation.z = elapsed * 0.55;
        coreInnerLoop.rotation.z = -elapsed * 0.9;
        const reticleScale = 1 + shardState.corePulse * 0.22;
        coreOuterLoop.scale.setScalar(reticleScale);
        coreInnerLoop.scale.setScalar(1 + shardState.corePulse * 0.16);

        _tempCol.setHex(shardState.lastIngestHex);
        if (isLight) _tempCol.lerp(_inkCol, 0.25);
        coreOuterMat.color.copy(_tempCol);
        coreInnerMat.color.set(isLight ? 0x09090b : 0xffffff);
        coreAuraMat.color.copy(_tempCol);
        coreJewelMat.color.set(isLight ? 0x09090b : 0xffffff);
        const auraSc = 1.25 + shardState.corePulse * 0.65;
        coreAuraSprite.scale.set(auraSc, auraSc, 1);
        const jwSc = 0.34 + shardState.corePulse * 0.16;
        coreJewelSprite.scale.set(jwSc, jwSc, 1);

        for (let r = shardState.ripples.length - 1; r >= 0; r--) {
          shardState.ripples[r].p += (rawDt || 0.016) * 1.85;
          if (shardState.ripples[r].p >= 1) shardState.ripples.splice(r, 1);
        }
        for (let i = 0; i < MAX_RIPPLES; i++) {
          const ringObj = rippleRings[i];
          const rp = shardState.ripples[i];
          if (!rp) {
            ringObj.mesh.visible = false;
            continue;
          }
          ringObj.mesh.visible = true;
          ringObj.mesh.scale.setScalar(0.3 + rp.p * 0.95);
          ringObj.mat.color.setHex(rp.hex);
          if (isLight) ringObj.mat.color.lerp(_inkCol, 0.3);
          ringObj.mat.opacity = (1 - rp.p) * 0.85;
        }

        const showBadge =
          activeMode === 'pipeline' ||
          activeMode === 'brain' ||
          activeMode === 'hopf' ||
          activeMode === 'ember';
        if (coreBadgeRef.current) {
          if (showBadge) {
            _coreProj.copy(_coreWorld).project(camera);
            const w = mount.clientWidth;
            const h = mount.clientHeight;
            const sx = (_coreProj.x * 0.5 + 0.5) * w;
            const sy = (-_coreProj.y * 0.5 + 0.5) * h;
            const badgeEl = coreBadgeRef.current;
            const bw = badgeEl.offsetWidth || 156;
            const bh = badgeEl.offsetHeight || 34;
            const bx = Math.min(Math.max(8, sx - bw * 0.5), Math.max(8, w - bw - 8));
            const by =
              activeMode === 'ember' || sy > h * 0.72
                ? Math.max(44, sy - bh - 24)
                : Math.min(Math.max(8, h - bh - 8), sy + 22);
            badgeEl.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
            badgeEl.style.opacity = _coreProj.z < 1 ? '1' : '0';
            badgeEl.style.borderColor = `#${shardState.lastIngestHex.toString(16).padStart(6, '0')}`;

            const nextTitle = `${liveMainAiName} · ${shardState.ingestCount}`;
            if (coreTitleRef.current && nextTitle !== shardState.lastBadgeTitle) {
              coreTitleRef.current.textContent = nextTitle;
              shardState.lastBadgeTitle = nextTitle;
            }
            const nextSub = shardState.lastIngestText
              ? `← ${shardState.lastIngestText}`
              : '← receiving AI shards';
            if (coreSubRef.current && nextSub !== shardState.lastBadgeSub) {
              coreSubRef.current.textContent = nextSub;
              coreSubRef.current.style.color = isLight
                ? '#09090b'
                : `#${shardState.lastIngestHex.toString(16).padStart(6, '0')}`;
              shardState.lastBadgeSub = nextSub;
            }
          } else {
            coreBadgeRef.current.style.opacity = '0';
          }
        }
      } else if (coreBadgeRef.current) {
        coreBadgeRef.current.style.opacity = '0';
      }

      if (!contextLost) {
        renderer.render(scene, camera);
      }
      if (!reducedMotion) {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const ro = new ResizeObserver(() => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    const onWheel = (e: WheelEvent) => {
      if (!livePropsRef.current.isExpanded) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const next = Math.min(
        2.2,
        Math.max(0.6, Number((cameraStateRef.current.targetZoom + delta).toFixed(2)))
      );
      cameraStateRef.current.targetZoom = next;
      setZoomDisplay(Math.round(next * 100));
    };
    const onPointerUp = () => {
      cameraStateRef.current.dragging = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const cs = cameraStateRef.current;
      if (!cs.dragging) return;
      cs.targetDragX = Math.max(-2.6, Math.min(2.6, cs.targetDragX + (e.clientX - cs.lx) * 0.008));
      cs.targetDragY = Math.max(-2.0, Math.min(2.0, cs.targetDragY + (e.clientY - cs.ly) * 0.008));
      cs.lx = e.clientX;
      cs.ly = e.clientY;
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      glowTex.dispose();
      diamondTex.dispose();
      envTarget.dispose();
      [
        ...pipeLineMats,
        pipePartMat,
        pipeBgMat,
        pipeCoreMat,
        vortexMat,
        vRingMatA,
        vRingMatB,
        vCenterMat,
        vLeftSprite.material,
        vRightSprite.material,
        vBgMat,
        ...hubLineMats,
        leafMat,
        skillPulseMat,
        ...hubSprites,
        skBgMat,
        emberMat,
        ...brainLineMats,
        brEndMat,
        brPartMat,
        brGlowMat,
        brCoreMat,
        brBgMat,
        terPtMat,
        terLineMat,
        terBgMat,
        ...neuLineMats,
        neuPartMat,
        neuBgMat,
        gyroidMat,
        hypMatA,
        hypMatB,
        ...hopfLineMats,
        carrierHeadMat,
        carrierTailMat,
        carrierShardMat,
        tetherMat,
        beamMat,
        beamCometMat,
        coreOuterMat,
        coreInnerMat,
        coreAuraMat,
        coreJewelMat,
        ...rippleRings.map((r) => r.mat),
      ].forEach((m) => m.dispose());

      [
        pipePartGeo,
        pipeBgGeo,
        vortexGeo,
        vBgGeo,
        leafGeo,
        skillPulseGeo,
        skBgGeo,
        emberGeo,
        brEndGeo,
        brPartGeo,
        brBgGeo,
        terPtGeo,
        terLineGeo,
        terBgGeo,
        neuPartGeo,
        neuBgGeo,
        gyroidGeo,
        hypGeoA,
        hypGeoB,
        carrierHeadGeo,
        carrierTailGeo,
        carrierShardGeo,
        tetherGeo,
        beamGeo,
        beamCometGeo,
        coreOuterGeo,
        coreInnerGeo,
        ...rippleRings.map((r) => r.geo),
      ].forEach((g) => g.dispose());

      [pipelineGroup, vortexGroup, skillGroup, brainGroup, neuralGroup, hopfGroup].forEach((grp) => {
        grp.traverse((child) => {
          if (child instanceof THREE.Line || child instanceof THREE.LineLoop) {
            child.geometry.dispose();
            if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
            else child.material.dispose();
          }
        });
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const spec = BRAIN_3D_MODES.find((m) => m.id === mode) || BRAIN_3D_MODES[0];
  const palette = ACCENT_PALETTES[accent] || ACCENT_PALETTES.cyan;

  const neuralCards = [
    {
      name: 'FEED POST',
      sub: `viral_fit 0.94`,
      accent: '#22D3EE',
      rows: [
        ['score', 'lead_quality'],
        ['choice', 'action'],
        ['vScore', `0.9${(hudTick % 5) + 4}`],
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
        ['role', roleName.split(' ')[0] || 'OP'],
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
  ];

  const isMathManifold = mode === 'gyroid' || mode === 'hyperboloid' || mode === 'hopf';

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-stage-control="true"]')) return;
        const cs = cameraStateRef.current;
        cs.dragging = true;
        cs.lx = e.clientX;
        cs.ly = e.clientY;
        try {
          containerRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore touch pointer capture errors
        }
      }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        cameraStateRef.current.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        cameraStateRef.current.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      }}
      onMouseLeave={() => {
        cameraStateRef.current.tx = 0;
        cameraStateRef.current.ty = 0;
      }}
      className={`relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing touch-none ${
        lightTheme ? 'bg-[#D8D8DB] text-zinc-900' : 'bg-[#000000] text-slate-100'
      }`}
    >
      {showGrid && (
        <svg
          className={`pointer-events-none absolute inset-0 w-full h-full z-[5] ${
            lightTheme ? 'opacity-15 stroke-zinc-900' : 'opacity-[0.07] stroke-white'
          }`}
          preserveAspectRatio="none"
        >
          <line x1="0" y1="50%" x2="100%" y2="50%" strokeDasharray="2 6" strokeWidth="1" />
          <line x1="50%" y1="0" x2="50%" y2="100%" strokeDasharray="2 6" strokeWidth="1" />
        </svg>
      )}

      {/* Dedicated empty Three.js WebGL mount */}
      <div ref={mountRef} className="w-full h-full relative z-10" />

      {/* Projected Main AI Core Floating Sending Text Badge (Pipeline, Brain, Hopf, Ember) */}
      <div
        ref={coreBadgeRef}
        style={{ opacity: 0, transition: 'opacity 140ms ease' }}
        className={`pointer-events-none absolute left-0 top-0 z-20 border px-2.5 py-1 font-mono leading-tight ${
          lightTheme
            ? 'bg-white/95 text-zinc-950 border-zinc-900'
            : 'bg-[#05070c]/92 text-white border-cyan-400/80'
        }`}
      >
        <div ref={coreTitleRef} className="text-[10px] font-bold tracking-wide tabular-nums whitespace-nowrap">
          {mainAiName} · 0
        </div>
        <div ref={coreSubRef} className="text-[9px] text-cyan-300 tabular-nums whitespace-nowrap">
          ← receiving AI shards
        </div>
      </div>

      {webglFailed && (
        <div className="absolute inset-0 z-20 flex items-center justify-center font-mono text-xs text-slate-400">
          WebGL 3D context unavailable on this device — switch to OPS · 13 engine above.
        </div>
      )}

      {/* Top-left HUD readout (no backdrop-blur over WebGL) */}
      {!isMathManifold && (
        <div className="pointer-events-none absolute left-2.5 sm:left-3.5 top-2 sm:top-2.5 z-20 font-mono text-[9.5px] sm:text-[10.5px] tracking-[0.1em] sm:tracking-[0.12em] text-[#5b6676] max-w-[calc(100%-150px)] sm:max-w-[calc(100%-220px)]">
          <div className="truncate">
            <span style={{ color: spec.color }}>{spec.key}</span> · 3D LAB ·{' '}
            <span className="hidden sm:inline">{activeModelLabel.toUpperCase()} · </span>
            <span className="text-slate-400">{mainAiName}</span>
          </div>
          <div
            className={`text-[13px] sm:text-[18px] leading-tight mt-0.5 truncate ${
              lightTheme ? 'text-zinc-950' : 'text-white'
            }`}
            style={lightTheme ? undefined : { textShadow: `0 0 18px ${spec.color}` }}
          >
            {spec.title}
          </div>
          <div className="truncate text-[9px] sm:text-[10.5px]" style={{ color: spec.color }}>
            {spec.formula}
          </div>
        </div>
      )}

      {/* Brain Core Overlays */}
      {mode === 'brain' && (
        <>
          <div className="pointer-events-none hidden sm:flex flex-col gap-0.5 absolute left-[3%] top-1/2 -translate-y-1/2 z-20 font-mono text-[9.5px] text-amber-200/90">
            <div className="text-[8.5px] tracking-widest text-amber-400 mb-0.5">INPUT_CORPUS</div>
            {BRAIN_INPUT_NODES.map((n) => (
              <div key={n} className="leading-tight flex items-center gap-1.5">
                <span className="w-1 h-1 bg-amber-400" />
                <span>{n}</span>
              </div>
            ))}
          </div>

          <div className="pointer-events-none hidden md:block absolute left-[24%] top-[24%] z-20 border border-amber-400/35 bg-black/85 px-2 py-0.5 font-mono text-[9px] text-amber-200">
            CLAUDE.local.md · pinned
          </div>
          <div className="pointer-events-none hidden md:block absolute right-[23%] top-[26%] z-20 border border-cyan-400/35 bg-black/85 px-2 py-0.5 font-mono text-[9px] text-cyan-200">
            skills/weekly-review · ready
          </div>
          <div className="pointer-events-none hidden md:block absolute left-[26%] bottom-[24%] z-20 border border-rose-400/35 bg-black/85 px-2 py-0.5 font-mono text-[9px] text-rose-200 tabular-nums">
            decisions.md · 0.{89 + (hudTick % 8)}
          </div>

          <div className="pointer-events-none hidden sm:flex flex-col items-end gap-0.5 absolute right-[3%] top-1/2 -translate-y-1/2 z-20 font-mono text-[9.5px] text-amber-200/95">
            <div className="text-[8.5px] tracking-widest text-amber-400 mb-0.5">L2_NODES</div>
            {BRAIN_OUTPUT_NODES.map((n) => (
              <div key={n} className="leading-tight flex items-center gap-1.5">
                <span>{n}</span>
                <span className="w-1 h-1 bg-amber-400" />
              </div>
            ))}
          </div>

          <div className="pointer-events-none hidden sm:block absolute left-1/2 -translate-x-1/2 bottom-2.5 z-20 px-3 py-0.5 border border-amber-400/45 bg-black/90 font-mono text-[9.5px] text-amber-300 tabular-nums">
            CLAUDE.md / LOADED · {activeModelLabel.toUpperCase()} · {142 + (hudTick % 6)} links · {mainAiName}
          </div>
        </>
      )}

      {/* Confidence Field Mono Overlays */}
      {mode === 'terrain' && (
        <>
          <svg
            className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full z-20"
            viewBox="0 0 1000 400"
            preserveAspectRatio="none"
          >
            <polyline
              points="295,125 405,155"
              fill="none"
              stroke="#22D3EE"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle cx="405" cy="155" r="2.5" fill="#22D3EE" />
            <polyline
              points="720,245 595,215"
              fill="none"
              stroke="#EC4899"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle cx="595" cy="215" r="2.5" fill="#EC4899" />
          </svg>
          <div className="pointer-events-none hidden sm:block absolute left-[16%] top-[28%] z-20 border border-cyan-400/55 bg-black/90 px-2.5 py-0.5 font-mono text-[9.5px] text-cyan-200 tabular-nums">
            GATE · 0.85
          </div>
          <div className="pointer-events-none hidden sm:block absolute right-[16%] bottom-[26%] z-20 border border-pink-400/55 bg-black/90 px-2.5 py-0.5 font-mono text-[9.5px] text-pink-200 tabular-nums">
            shimmering · 0.8{5 + (hudTick % 4)}
          </div>
          <div className="pointer-events-none hidden sm:block absolute left-[10%] bottom-[12%] z-20 border border-white/30 bg-black/85 px-2.5 py-0.5 font-mono text-[9px] text-white tabular-nums">
            PEAK SLOPE · {(1.42 + (hudTick % 7) * 0.04).toFixed(2)}σ
          </div>
        </>
      )}

      {/* Neural 4-Lane Taste Model Overlays (no backdrop-blur over WebGL) */}
      {mode === 'neural' && (
        <div className="pointer-events-none hidden md:grid grid-cols-4 gap-3 w-[82%] max-w-5xl left-1/2 -translate-x-1/2 top-14 bottom-6 absolute z-20 items-stretch">
          {neuralCards.map((card, cIdx) => {
            const pts = Array.from(
              { length: 16 },
              (_, i) =>
                `${i * 10},${(10 - (Math.sin(i * 0.75 + hudTick * 0.45 + cIdx) * 4 + 4)).toFixed(1)}`
            ).join(' ');
            return (
              <div
                key={card.name}
                className="border bg-[#040508]/80 px-2.5 py-2 font-mono flex flex-col justify-between"
                style={{
                  borderColor: `${card.accent}55`,
                  transform: `perspective(760px) rotateY(${(cIdx - 1.5) * 6}deg)`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between border-b border-white/[0.1] pb-1 mb-1.5 text-[9.5px]">
                    <span className="font-bold tracking-wide" style={{ color: card.accent }}>
                      {card.name}
                    </span>
                    <span className="text-slate-500">0{cIdx + 1}</span>
                  </div>
                  <svg viewBox="0 0 150 14" className="w-full h-3.5 mb-1.5 overflow-visible">
                    <polyline fill="none" stroke={card.accent} strokeWidth="1.2" points={pts} />
                  </svg>
                  <div className="text-[9.5px] text-white mb-1.5 truncate">{card.sub}</div>
                  <div className="space-y-1">
                    {card.rows.map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between text-[8.5px] border border-white/[0.06] bg-black/70 px-1.5 py-0.5"
                      >
                        <span className="text-slate-500">{k}</span>
                        <span style={{ color: card.accent }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-t border-white/[0.08] pt-1 flex items-center justify-between text-[8.5px] text-slate-400">
                  <span>lane</span>
                  <span style={{ color: card.accent }}>ACTIVE</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Swarms Dependency Tags */}
      {mode === 'skillgraph' && (
        <>
          <div className="pointer-events-none hidden md:flex items-center justify-between w-[62%] left-1/2 -translate-x-1/2 top-[27%] absolute z-20 font-mono text-[9.5px]">
            <span className="px-2.5 py-0.5 border border-rose-400/55 bg-black/90 text-rose-300 tabular-nums">
              RESEARCH · 42
            </span>
            <span className="px-2.5 py-0.5 border border-amber-400/55 bg-black/90 text-amber-300 tabular-nums">
              REVIEW · 56
            </span>
            <span className="px-2.5 py-0.5 border border-cyan-400/55 bg-black/90 text-cyan-300 tabular-nums">
              BUILD · 48
            </span>
          </div>
          <div className="pointer-events-none hidden md:flex items-center justify-between w-[78%] left-1/2 -translate-x-1/2 bottom-[9%] absolute z-20 font-mono text-[8.5px] tracking-wider text-slate-300">
            <span className="border border-rose-400/40 bg-black/85 px-2 py-0.5 text-rose-200">
              KNOWLEDGE
            </span>
            <span className="border border-amber-400/40 bg-black/85 px-2 py-0.5 text-amber-200">
              BENCHMARK
            </span>
            <span className="border border-cyan-400/40 bg-black/85 px-2 py-0.5 text-cyan-200">
              VERIFICATION
            </span>
            <span className="border border-white/25 bg-black/85 px-2 py-0.5 text-white">
              REFLECTION
            </span>
          </div>
        </>
      )}

      {/* Mathematical Surface Overlays (Gyroid / Manifold / Hopf) */}
      {isMathManifold && (
        <>
          <div
            className={`pointer-events-none hidden sm:flex items-center justify-between w-[62%] max-w-3xl left-3.5 top-2.5 absolute z-20 font-mono text-[9.5px] px-3 py-1 border ${
              lightTheme
                ? 'border-zinc-900/20 bg-white/90 text-zinc-900'
                : 'border-white/[0.14] bg-[#040508]/85 text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-bold shrink-0" style={{ color: palette.hex }}>
                {spec.code} // {spec.title}
              </span>
              <span className="opacity-65 truncate hidden lg:inline">{spec.subLabel}</span>
            </div>
            <span className="tabular-nums opacity-85 shrink-0">{spec.countLabel}</span>
          </div>
          <div
            className={`pointer-events-none hidden sm:flex items-center justify-between gap-4 w-[72%] max-w-4xl left-3.5 bottom-2.5 absolute z-20 font-mono text-[9.5px] px-3 py-1 border ${
              lightTheme
                ? 'border-zinc-900/20 bg-white/90 text-zinc-900'
                : 'border-white/[0.14] bg-[#040508]/85 text-slate-300'
            }`}
          >
            <span className="truncate">{spec.formula}</span>
            <div className="flex items-center gap-3 shrink-0 tabular-nums">
              <span className="opacity-70">{spec.constraint}</span>
              <span style={{ color: palette.hex }}>
                {isStreaming ? 'STREAM_MODULATION' : `PHASE ${(hudTick * 0.12).toFixed(2)}π`}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Top-right Zoom & Stage Expand Controls */}
      <div
        data-stage-control="true"
        className="absolute right-2.5 sm:right-3.5 top-2 sm:top-2.5 z-20 flex items-center gap-1"
      >
        <div
          className={`flex items-center border font-mono text-[10px] ${
            lightTheme
              ? 'border-zinc-400 bg-white/95 text-zinc-700'
              : 'border-white/15 bg-[#040508]/90 text-slate-300'
          }`}
        >
          <button
            type="button"
            onClick={() => adjustZoom(-0.2)}
            title="Zoom out"
            className="min-h-[30px] min-w-[28px] sm:min-h-[26px] sm:min-w-[26px] flex items-center justify-center hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <span className="hidden sm:inline px-1.5 tabular-nums text-[9.5px] text-[#5b6676] border-x border-white/10">
            {zoomDisplay}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(0.2)}
            title="Zoom in"
            className="min-h-[30px] min-w-[28px] sm:min-h-[26px] sm:min-w-[26px] flex items-center justify-center hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={resetCamera}
            title="Reset camera angle & zoom"
            className="min-h-[30px] min-w-[28px] sm:min-h-[26px] sm:min-w-[26px] flex items-center justify-center border-l border-white/10 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>

        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'Return to split view' : 'Expand stage to see full canvas'}
            className={`min-h-[30px] sm:min-h-[26px] inline-flex items-center gap-1.5 px-2.5 border font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
              lightTheme
                ? 'border-zinc-400 bg-white/95 text-zinc-900 hover:bg-white'
                : 'border-white/15 bg-[#040508]/90 text-white hover:border-white/35'
            }`}
          >
            {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span className="hidden sm:inline">{isExpanded ? 'Split View' : 'Full Stage'}</span>
          </button>
        )}
      </div>

      {/* Bottom-right live telemetry timestamp */}
      <div className="pointer-events-none hidden sm:block absolute right-3.5 bottom-2.5 z-20 font-mono text-[10px] text-right text-[#5b6676] tabular-nums">
        <div ref={timeReadoutRef}>t 4.200 / Δt 0.016s</div>
        <div className="text-[9.5px]" style={{ color: spec.color }}>
          drag to orbit · webgl 3d · {mainAiName}
        </div>
      </div>
    </div>
  );
}
