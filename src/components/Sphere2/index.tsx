'use client'

import { useRef, useEffect, useState, useCallback } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

const SPHERE_RADIUS = 1.5
const SHELL_PARTICLE_COUNT = 15000
const CORE_PARTICLE_COUNT = 1200
const CORE_RADIUS = 1.0
const HAZE_PARTICLE_COUNT = 450
const BLOOM_STRENGTH = 1.4
const BLOOM_RADIUS = 0.6
const BLOOM_THRESHOLD = 0.3
const PULSE_DURATION = 0.4
const PULSE_EXPAND = 0.3
const PULSE_HAZE_DURATION = 0.6
const ROTATION_LERP = 0.04
const MAX_ROTATION_Y = THREE.MathUtils.degToRad(15)
const MAX_ROTATION_X = THREE.MathUtils.degToRad(10)
const CAMERA_FOV = 40
const CAMERA_Z = 18

type StateName = 'normal' | 'listening' | 'thinking' | 'speaking'

interface StateParams {
  coreSpeed: number; coreGlow: number
  shellBrightness: number; shellFlowAmp: number; shellFlowFreq: number
  hazeBrightness: number; hazeRate: number
  bloomStrength: number
  spinSpeed: number; tiltAmp: number
  coreRadialFlow: number; coreVortex: number
  breathAmp: number; breathRate: number
  jellyAmp: number
}

const STATES: Record<StateName, StateParams> = {
  normal: {
    coreSpeed: 0.70, coreGlow: 1.15,
    shellBrightness: 0.72, shellFlowAmp: 0.32, shellFlowFreq: 1.1,
    hazeBrightness: 1.05, hazeRate: 1.5708,
    bloomStrength: 1.50,
    spinSpeed: 0.025, tiltAmp: 0.008,
    coreRadialFlow: 0.0, coreVortex: 0.0,
    breathAmp: 0.025, breathRate: 1.30,
    jellyAmp: 0.0,
  },
  listening: {
    coreSpeed: 0.35, coreGlow: 1.50,
    shellBrightness: 0.40, shellFlowAmp: 0.30, shellFlowFreq: 0.8,
    hazeBrightness: 1.40, hazeRate: 2.10,
    bloomStrength: 1.70,
    spinSpeed: 0.020, tiltAmp: 0.010,
    coreRadialFlow: -0.45, coreVortex: 0.0,
    breathAmp: 0.0, breathRate: 0.0,
    jellyAmp: 0.10,
  },
  thinking: {
    coreSpeed: 1.10, coreGlow: 2.90,
    shellBrightness: 0.38, shellFlowAmp: 0.45, shellFlowFreq: 2.6,
    hazeBrightness: 2.10, hazeRate: 4.30,
    bloomStrength: 2.15,
    spinSpeed: 0.700, tiltAmp: 0.040,
    coreRadialFlow: 0.0, coreVortex: 2.60,
    breathAmp: 0.085, breathRate: 2.20,
    jellyAmp: 0.0,
  },
  speaking: {
    coreSpeed: 1.55, coreGlow: 2.00,
    shellBrightness: 1.15, shellFlowAmp: 0.35, shellFlowFreq: 1.8,
    hazeBrightness: 1.80, hazeRate: 6.20,
    bloomStrength: 1.80,
    spinSpeed: 0.065, tiltAmp: 0.020,
    coreRadialFlow: 0.40, coreVortex: 0.0,
    breathAmp: 0.0, breathRate: 0.0,
    jellyAmp: 0.0,
  },
}
const STATE_LERP = 0.08
const SPEAK_PULSE_DECAY = 4.5

const SIMPLEX_GLSL = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(
       i.z+vec4(0.0,i1.z,i2.z,1.0))
     +i.y+vec4(0.0,i1.y,i2.y,1.0))
     +i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`

// Perlin noise for curl field
function initPerm(): Uint8Array {
  const perm = new Uint8Array(512)
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  return perm
}

function createNoiseHelpers(perm: Uint8Array) {
  function fade(t: number) { return t * t * t * (t * (t * 6 - 15) + 10) }
  function lerp(a: number, b: number, t: number) { return a + t * (b - a) }
  function grad(h: number, x: number, y: number, z: number) {
    const g = h & 15
    const u = g < 8 ? x : y
    const v = g < 4 ? y : (g === 12 || g === 14 ? x : z)
    return ((g & 1) === 0 ? u : -u) + ((g & 2) === 0 ? v : -v)
  }
  function perlin(x: number, y: number, z: number) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z)
    const u = fade(x), v = fade(y), w = fade(z)
    const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z
    const B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z
    return lerp(
      lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
           lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
           lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w)
  }
  const eps = 0.1, invE = 1 / (2 * eps)
  function curl(x: number, y: number, z: number, t: number): [number, number, number] {
    const tA = t * 0.5, tB = tA + 17.3, tC = tA + 41.7
    const Fx1 = perlin(x, y + eps, z + tA), Fx2 = perlin(x, y - eps, z + tA)
    const Fz1 = perlin(x, y, z + eps + tA), Fz2 = perlin(x, y, z - eps + tA)
    const Gx1 = perlin(x + eps, y + 71.0, z + tB), Gx2 = perlin(x - eps, y + 71.0, z + tB)
    const Gz1 = perlin(x, y + 71.0, z + eps + tB), Gz2 = perlin(x, y + 71.0, z - eps + tB)
    const Hx1 = perlin(x + eps, y + 131.0, z + tC), Hx2 = perlin(x - eps, y + 131.0, z + tC)
    const Hy1 = perlin(x, y + eps + 131.0, z + tC), Hy2 = perlin(x, y - eps + 131.0, z + tC)
    return [(Hy1 - Hy2) * invE - (Gz1 - Gz2) * invE,
            (Fz1 - Fz2) * invE - (Hx1 - Hx2) * invE,
            (Gx1 - Gx2) * invE - (Fx1 - Fx2) * invE]
  }
  return { lerp, curl }
}

function fibonacciSphere(count: number, radius: number) {
  const out = new Float32Array(count * 3)
  const phi = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = phi * i
    out[i * 3] = Math.cos(theta) * r * radius
    out[i * 3 + 1] = y * radius
    out[i * 3 + 2] = Math.sin(theta) * r * radius
  }
  return out
}

function randomInBall(radius: number): [number, number, number] {
  while (true) {
    const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1
    if (x * x + y * y + z * z <= 1) return [x * radius, y * radius, z * radius]
  }
}

function gaussian(stdDev: number) {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return stdDev * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

function randomUnitVector(): [number, number, number] {
  const u = Math.random(), w = Math.random()
  const theta = u * Math.PI * 2, phi = Math.acos(2 * w - 1)
  return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)]
}

function createParticleTexture() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.7)')
  g.addColorStop(0.55, 'rgba(255,255,255,0.18)')
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  return tex
}

const RESPONSES = [
  "Got it. Pulling that up for you now.",
  "Sure — here's what I'm seeing on your end. Looks like everything's running smoothly.",
  "Let me check that and get back to you in a moment.",
  "Done. Want me to look at anything else?",
  "On it. That should take just a few seconds to process.",
  "Interesting — let me think about how to approach this one.",
]
const GREETINGS = ["Hey! What can I help you with today?", "Hi — what's on your mind?"]
const THANKS = ["Anytime. Let me know if anything else comes up.", "Happy to help. Just say the word."]

function pickResponse(text: string) {
  const t = text.toLowerCase().trim()
  if (/^(hi|hello|hey|yo|hola)\b/.test(t)) return GREETINGS[Math.floor(Math.random() * GREETINGS.length)]
  if (/\b(thanks|thank you|cheers|ty)\b/.test(t)) return THANKS[Math.floor(Math.random() * THANKS.length)]
  return RESPONSES[Math.floor(Math.random() * RESPONSES.length)]
}

interface ChatMessage { role: 'user' | 'bot'; text: string }

interface RingConfig {
  visible: boolean
  size: number
  borderWidth: number
  color: string
  glowBlur: number
  glowSpread: number
  opacity: number
  offsetY: number
}

const defaultRing: RingConfig = {
  visible: true,
  size: 220,
  borderWidth: 1.5,
  color: '#ffb25f',
  glowBlur: 30,
  glowSpread: 8,
  opacity: 0.6,
  offsetY: 69,
}

function S2Slider({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void
}) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ minWidth: 80, color: '#aaa' }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ flex: 1, accentColor: '#ffb25f' }} />
      <span style={{ minWidth: 40, textAlign: 'right', fontFamily: 'monospace', color: '#ccc', fontSize: 11 }}>
        {value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}
      </span>
    </label>
  )
}

function S2ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ minWidth: 80, color: '#aaa' }}>{label}</span>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)}
        style={{ width: 28, height: 22, border: 'none', background: 'none', cursor: 'pointer' }} />
      <span style={{ fontFamily: 'monospace', color: '#ccc', fontSize: 11 }}>{value}</span>
    </label>
  )
}

export default function Sphere2() {
  const containerRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const [ring, setRing] = useState<RingConfig>(defaultRing)
  const [showPanel, setShowPanel] = useState(false)
  const updateRing = useCallback((patch: Partial<RingConfig>) => setRing(prev => ({ ...prev, ...patch })), [])
  const stateRef = useRef<{ setState: (name: StateName) => void; applyTarget: (name: StateName) => void; speakPulse: number }>({
    setState: () => {},
    applyTarget: () => {},
    speakPulse: 0,
  })

  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'bot', text: 'Hey — what can I help with?' },
    { role: 'user', text: 'Summarize today\u2019s standup.' },
    { role: 'bot', text: 'Three updates: launch is on track, backend needs another sprint, design ships Friday.' },
  ])
  const [inputValue, setInputValue] = useState('')
  const [busy, setBusy] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Three.js setup
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const perm = initPerm()
    const { lerp, curl } = createNoiseHelpers(perm)

    const currentParams: StateParams = { ...STATES.normal }
    const targetParams: StateParams = { ...STATES.normal }
    let activeState: StateName = 'normal'
    let speakPulse = 0

    stateRef.current.setState = (name: StateName) => {
      if (!STATES[name] || activeState === name) return
      activeState = name
      Object.assign(targetParams, STATES[name])
    }
    stateRef.current.applyTarget = (name: StateName) => {
      if (STATES[name]) Object.assign(targetParams, STATES[name])
    }

    const w = window.innerWidth, h = window.innerHeight
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h)
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, w / h, 0.1, 100)
    camera.position.set(0, 0, CAMERA_Z)
    camera.lookAt(0, 0, 0)
    scene.add(new THREE.AmbientLight(0x0a1428, 0.1))

    const orbGroup = new THREE.Group()
    orbGroup.position.y = 0.5
    scene.add(orbGroup)

    const sharedUniforms = {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uViewportH: { value: h },
    }

    const particleTexture = createParticleTexture()

    // Shell
    const shellGeo = new THREE.BufferGeometry()
    const shellPos = fibonacciSphere(SHELL_PARTICLE_COUNT, SPHERE_RADIUS)
    const shellPhases = new Float32Array(SHELL_PARTICLE_COUNT)
    const shellSizes = new Float32Array(SHELL_PARTICLE_COUNT)
    const shellColors = new Float32Array(SHELL_PARTICLE_COUNT * 3)
    for (let i = 0; i < SHELL_PARTICLE_COUNT; i++) {
      shellPhases[i] = Math.random() * Math.PI * 2
      shellSizes[i] = 1.5 + Math.random() * 2.0
      const c = Math.random() < 0.9 ? [1, 1, 1] : [0.659, 0.784, 1.0]
      shellColors[i * 3] = c[0]; shellColors[i * 3 + 1] = c[1]; shellColors[i * 3 + 2] = c[2]
    }
    shellGeo.setAttribute('position', new THREE.BufferAttribute(shellPos, 3))
    shellGeo.setAttribute('aPhase', new THREE.BufferAttribute(shellPhases, 1))
    shellGeo.setAttribute('aSize', new THREE.BufferAttribute(shellSizes, 1))
    shellGeo.setAttribute('aColor', new THREE.BufferAttribute(shellColors, 3))

    const shellMat = new THREE.ShaderMaterial({
      uniforms: {
        ...sharedUniforms,
        uTexture: { value: particleTexture },
        uShellBrightness: { value: 1.0 },
        uShellFlowAmp: { value: 0.20 },
        uShellFlowFreq: { value: 1.20 },
        uBreathAmp: { value: 0.0 },
        uBreathPhase: { value: 0.0 },
        uJellyAmp: { value: 0.0 },
      },
      vertexShader: /* glsl */`
        attribute float aPhase; attribute float aSize; attribute vec3 aColor;
        uniform float uTime; uniform float uPulse; uniform float uPixelRatio; uniform float uViewportH;
        uniform float uBreathAmp; uniform float uBreathPhase; uniform float uJellyAmp;
        varying float vPhase; varying float vAnchorY; varying float vFinalY;
        ${SIMPLEX_GLSL}
        void main() {
          vPhase = aPhase; vAnchorY = position.y;
          vec3 basePos = position; vec3 normalDir = normalize(basePos);
          float n = snoise(basePos * 0.5 + vec3(uTime * 0.15));
          vec3 spherePos = basePos + normalDir * n * 0.04;
          float jelly = snoise(basePos * 0.4 + vec3(uTime * 0.35));
          spherePos += normalDir * jelly * uJellyAmp;
          spherePos += normalDir * uPulse * ${PULSE_EXPAND.toFixed(3)};
          spherePos += normalDir * sin(uBreathPhase) * uBreathAmp;
          vFinalY = spherePos.y;
          vec4 mvPosition = modelViewMatrix * vec4(spherePos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          vec3 viewN = normalize(normalMatrix * normalDir);
          float facing = max(viewN.z, 0.0);
          float facingBoost = 1.0 + facing * 0.4;
          float attenuation = uViewportH * 0.011 / -mvPosition.z;
          gl_PointSize = max(aSize * uPixelRatio * attenuation * facingBoost, uPixelRatio);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform float uShellBrightness; uniform float uShellFlowAmp;
        uniform float uShellFlowFreq; uniform sampler2D uTexture;
        varying float vPhase; varying float vAnchorY; varying float vFinalY;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.01) discard;
          float flicker = 0.7 + 0.3 * sin(uTime * 2.0 + vPhase);
          float flow = sin(vAnchorY * uShellFlowFreq * 1.5 + uTime * uShellFlowFreq * 0.4) * uShellFlowAmp;
          float bright = uShellBrightness * (1.0 + flow);
          vec3 warmTone = vec3(1.00, 0.62, 0.28);
          vec3 coolTone = vec3(0.95, 0.97, 1.05);
          float t = smoothstep(-0.85, 0.95, vFinalY);
          vec3 grad = mix(coolTone, warmTone, t);
          gl_FragColor = vec4(grad * flicker * bright * tex.a, 1.0);
        }
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const shellPoints = new THREE.Points(shellGeo, shellMat)
    orbGroup.add(shellPoints)

    // Core
    const coreGeo = new THREE.BufferGeometry()
    const corePos = new Float32Array(CORE_PARTICLE_COUNT * 3)
    const coreSpeeds = new Float32Array(CORE_PARTICLE_COUNT)
    const corePhases = new Float32Array(CORE_PARTICLE_COUNT)
    const coreSizes = new Float32Array(CORE_PARTICLE_COUNT)
    const coreColors = new Float32Array(CORE_PARTICLE_COUNT * 3)
    for (let i = 0; i < CORE_PARTICLE_COUNT; i++) {
      const [x, y, z] = randomInBall(CORE_RADIUS)
      corePos[i * 3] = x; corePos[i * 3 + 1] = y; corePos[i * 3 + 2] = z
      corePhases[i] = Math.random() * Math.PI * 2
      coreSizes[i] = 2.0 + Math.random() * 2.0
      coreSpeeds[i] = 0.2 * (0.5 + Math.random())
      const c = Math.random() < 0.55 ? [1.00, 0.78, 0.48] : [1.00, 0.96, 0.90]
      coreColors[i * 3] = c[0]; coreColors[i * 3 + 1] = c[1]; coreColors[i * 3 + 2] = c[2]
    }
    coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3))
    coreGeo.setAttribute('aPhase', new THREE.BufferAttribute(corePhases, 1))
    coreGeo.setAttribute('aSize', new THREE.BufferAttribute(coreSizes, 1))
    coreGeo.setAttribute('aColor', new THREE.BufferAttribute(coreColors, 3))

    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        ...sharedUniforms,
        uTexture: { value: particleTexture },
        uGlow: { value: 1.0 },
      },
      vertexShader: /* glsl */`
        attribute float aPhase; attribute float aSize; attribute vec3 aColor;
        uniform float uTime; uniform float uPixelRatio; uniform float uViewportH; uniform float uGlow;
        varying vec3 vColor; varying float vPhase;
        void main() {
          vColor = aColor; vPhase = aPhase;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float glowSize = mix(1.0, 1.18, clamp(uGlow - 1.0, 0.0, 1.0));
          float attenuation = uViewportH * 0.011 / -mvPosition.z;
          gl_PointSize = max(aSize * uPixelRatio * attenuation * glowSize, uPixelRatio);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform float uGlow; uniform sampler2D uTexture;
        varying vec3 vColor; varying float vPhase;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.01) discard;
          float speedMul = mix(1.0, 1.6, clamp(uGlow - 1.0, 0.0, 1.0));
          float flicker = 0.55 + 0.45 * sin(uTime * 1.7 * speedMul + vPhase);
          gl_FragColor = vec4(vColor * flicker * uGlow * tex.a, 1.0);
        }
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const corePoints = new THREE.Points(coreGeo, coreMat)
    orbGroup.add(corePoints)

    // Haze
    const hazeGeo = new THREE.BufferGeometry()
    const hazePos = new Float32Array(HAZE_PARTICLE_COUNT * 3)
    const hazePhaseArr = new Float32Array(HAZE_PARTICLE_COUNT)
    const hazeSizes = new Float32Array(HAZE_PARTICLE_COUNT)
    for (let i = 0; i < HAZE_PARTICLE_COUNT; i++) {
      hazePos[i * 3] = gaussian(0.35); hazePos[i * 3 + 1] = gaussian(0.35); hazePos[i * 3 + 2] = gaussian(0.35)
      hazePhaseArr[i] = Math.random() * Math.PI * 2
      hazeSizes[i] = 4.0 + Math.random() * 4.0
    }
    hazeGeo.setAttribute('position', new THREE.BufferAttribute(hazePos, 3))
    hazeGeo.setAttribute('aPhase', new THREE.BufferAttribute(hazePhaseArr, 1))
    hazeGeo.setAttribute('aSize', new THREE.BufferAttribute(hazeSizes, 1))

    const hazeMat = new THREE.ShaderMaterial({
      uniforms: {
        ...sharedUniforms,
        uHazeBoost: { value: 1.0 },
        uHazePhase: { value: 0.0 },
        uTexture: { value: particleTexture },
      },
      vertexShader: /* glsl */`
        attribute float aPhase; attribute float aSize;
        uniform float uTime; uniform float uPixelRatio; uniform float uViewportH;
        varying float vPhase;
        void main() {
          vPhase = aPhase;
          vec3 pos = position;
          pos.x += sin(uTime * 0.18 + aPhase) * 0.05;
          pos.y += cos(uTime * 0.14 + aPhase * 1.3) * 0.05;
          pos.z += sin(uTime * 0.10 + aPhase * 0.7) * 0.05;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float attenuation = uViewportH * 0.011 / -mvPosition.z;
          gl_PointSize = max(aSize * uPixelRatio * attenuation, uPixelRatio);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uHazeBoost; uniform float uHazePhase; uniform sampler2D uTexture;
        varying float vPhase;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.01) discard;
          float heartbeat = 0.5 + 0.5 * sin(uHazePhase + vPhase * 0.3);
          float opacity = (0.15 + 0.15 * heartbeat) * uHazeBoost;
          vec3 color = vec3(1.00, 0.88, 0.72);
          gl_FragColor = vec4(color * opacity * tex.a, 1.0);
        }
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const hazePoints = new THREE.Points(hazeGeo, hazeMat)
    orbGroup.add(hazePoints)

    // Post-processing
    const composer = new EffectComposer(renderer)
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    composer.setSize(w, h)
    const renderPass = new RenderPass(scene, camera)
    renderPass.clearAlpha = 0
    composer.addPass(renderPass)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD
    )
    const bm = (bloomPass as unknown as { blendMaterial: THREE.ShaderMaterial }).blendMaterial
    if (bm) {
      bm.blending = THREE.CustomBlending
      bm.blendEquation = THREE.AddEquation
      bm.blendSrc = THREE.OneFactor
      bm.blendDst = THREE.OneFactor
      bm.blendEquationAlpha = THREE.AddEquation
      bm.blendSrcAlpha = THREE.ZeroFactor
      bm.blendDstAlpha = THREE.OneFactor
    }
    composer.addPass(bloomPass)
    const outputPass = new OutputPass()
    outputPass.material.transparent = true
    composer.addPass(outputPass)

    // Interaction
    const targetRotation = { x: 0, y: 0 }
    const currentRotation = { x: 0, y: 0 }
    let pulseStartTime: number | null = null
    let hazePulseStartTime: number | null = null
    let hazePhase = 0, breathPhase = 0, spinAngle = 0
    let glowSmoothed = 0.10

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = -((e.clientY / window.innerHeight) * 2 - 1)
      targetRotation.y = nx * MAX_ROTATION_Y
      targetRotation.x = -ny * MAX_ROTATION_X
    }
    const onClick = () => { pulseStartTime = elapsedTime; hazePulseStartTime = elapsedTime }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    renderer.domElement.addEventListener('click', onClick)

    const onResize = () => {
      const rw = window.innerWidth, rh = window.innerHeight
      camera.aspect = rw / rh
      camera.updateProjectionMatrix()
      renderer.setSize(rw, rh)
      composer.setSize(rw, rh)
      bloomPass.setSize(rw, rh)
      sharedUniforms.uViewportH.value = rh
    }
    window.addEventListener('resize', onResize)

    // Core update
    function updateCoreParticles(dt: number, t: number) {
      const positions = coreGeo.attributes.position.array as Float32Array
      const speedMul = currentParams.coreSpeed
      const flow = currentParams.coreRadialFlow
      const flowStep = flow * dt
      const vortexAngle = currentParams.coreVortex * dt
      const cosV = Math.cos(vortexAngle), sinV = Math.sin(vortexAngle)
      for (let i = 0; i < CORE_PARTICLE_COUNT; i++) {
        let x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2]
        const v = curl(x * 0.9, y * 0.9, z * 0.9, t * 0.15)
        const s = coreSpeeds[i] * speedMul * dt
        x += v[0] * s; y += v[1] * s; z += v[2] * s
        const rx = x * cosV - z * sinV; const rz = x * sinV + z * cosV
        x = rx; z = rz
        if (flow !== 0) {
          const r = Math.sqrt(x * x + y * y + z * z)
          if (r > 1e-4) { const k = flowStep / r; x += x * k; y += y * k; z += z * k }
        }
        const r2sq = x * x + y * y + z * z
        if (r2sq < 0.0025 && flow < 0) {
          const [nx, ny, nz] = randomUnitVector()
          x = nx * CORE_RADIUS; y = ny * CORE_RADIUS; z = nz * CORE_RADIUS
        } else if (r2sq > CORE_RADIUS * CORE_RADIUS) {
          const [nx, ny, nz] = randomInBall(CORE_RADIUS * 0.2)
          x = nx; y = ny; z = nz
        }
        positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z
      }
      coreGeo.attributes.position.needsUpdate = true
    }

    // Animation
    const clock = new THREE.Clock()
    let elapsedTime = 0
    let rafId: number

    function animate() {
      rafId = requestAnimationFrame(animate)
      const dt = Math.min(clock.getDelta(), 1 / 30)
      elapsedTime += dt
      sharedUniforms.uTime.value = elapsedTime

      speakPulse = stateRef.current.speakPulse
      stateRef.current.speakPulse = Math.max(0, stateRef.current.speakPulse - dt * SPEAK_PULSE_DECAY)

      if (pulseStartTime !== null) {
        const age = elapsedTime - pulseStartTime
        if (age >= PULSE_DURATION) { pulseStartTime = null; sharedUniforms.uPulse.value = 0 }
        else sharedUniforms.uPulse.value = Math.sin((age / PULSE_DURATION) * Math.PI)
      }

      for (const key of Object.keys(currentParams) as (keyof StateParams)[]) {
        (currentParams as unknown as Record<string, number>)[key] = lerp(
          currentParams[key], targetParams[key], STATE_LERP
        )
      }

      shellMat.uniforms.uShellBrightness.value = currentParams.shellBrightness + speakPulse * 0.15
      shellMat.uniforms.uShellFlowAmp.value = currentParams.shellFlowAmp
      shellMat.uniforms.uShellFlowFreq.value = currentParams.shellFlowFreq
      shellMat.uniforms.uBreathAmp.value = currentParams.breathAmp
      shellMat.uniforms.uJellyAmp.value = currentParams.jellyAmp
      coreMat.uniforms.uGlow.value = currentParams.coreGlow + speakPulse * 0.35
      bloomPass.strength = currentParams.bloomStrength + speakPulse * 0.12

      hazePhase += dt * currentParams.hazeRate
      breathPhase += dt * currentParams.breathRate
      hazeMat.uniforms.uHazePhase.value = hazePhase
      shellMat.uniforms.uBreathPhase.value = breathPhase

      let clickAdd = 0
      if (hazePulseStartTime !== null) {
        const age = elapsedTime - hazePulseStartTime
        if (age >= PULSE_HAZE_DURATION) hazePulseStartTime = null
        else clickAdd = 1.0 - age / PULSE_HAZE_DURATION
      }
      hazeMat.uniforms.uHazeBoost.value = currentParams.hazeBrightness + clickAdd + speakPulse * 0.5

      const ambientPulse = Math.sin(elapsedTime * 0.65) * 0.014
      const breathMod = Math.sin(breathPhase) * currentParams.breathAmp * 1.5
      const glowBase = (currentParams.bloomStrength - 1.20) * 0.07 + 0.07
      const glowTarget = Math.max(0.03, glowBase + ambientPulse + breathMod + speakPulse * 0.05 + clickAdd * 0.07)
      glowSmoothed += (glowTarget - glowSmoothed) * 0.08
      if (glowRef.current) {
        glowRef.current.style.setProperty('--glow-amp', glowSmoothed.toFixed(3))
      }

      updateCoreParticles(dt, elapsedTime)

      currentRotation.x += (targetRotation.x - currentRotation.x) * ROTATION_LERP
      currentRotation.y += (targetRotation.y - currentRotation.y) * ROTATION_LERP
      spinAngle += dt * currentParams.spinSpeed
      const tilt = Math.sin(elapsedTime * 0.45) * currentParams.tiltAmp
      orbGroup.rotation.x = currentRotation.x + tilt
      orbGroup.rotation.y = spinAngle + currentRotation.y

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onResize)
      renderer.domElement.removeEventListener('click', onClick)
      renderer.dispose()
      shellGeo.dispose(); shellMat.dispose()
      coreGeo.dispose(); coreMat.dispose()
      hazeGeo.dispose(); hazeMat.dispose()
      particleTexture.dispose()
      composer.dispose()
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement)
    }
  }, [])

  const handleSubmit = useCallback(async () => {
    const text = inputValue.trim()
    if (!text || busy) return
    setBusy(true)
    setInputValue('')
    setMessages(prev => [...prev, { role: 'user', text }])

    stateRef.current.setState('thinking')
    await new Promise(r => setTimeout(r, 6600 + Math.random() * 4800))

    stateRef.current.setState('speaking')
    const response = pickResponse(text)
    const words = response.split(' ')
    setMessages(prev => [...prev, { role: 'bot', text: '' }])

    for (let i = 0; i < words.length; i++) {
      const partial = words.slice(0, i + 1).join(' ')
      setMessages(prev => [...prev.slice(0, -1), { role: 'bot', text: partial }])
      stateRef.current.speakPulse = 1.0
      if (i === words.length - 2) stateRef.current.applyTarget('normal')
      await new Promise(r => setTimeout(r, 70 + Math.random() * 110))
    }

    stateRef.current.setState('normal')
    setBusy(false)
  }, [inputValue, busy])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      <div
        ref={glowRef}
        style={{
          position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
          boxShadow: 'inset 0 0 110px 0px rgba(255,178,95,calc(var(--glow-amp,0.14)*1.2)), inset 0 0 35px 0px rgba(255,165,70,calc(var(--glow-amp,0.14)*0.7))',
        }}
      />
      <div ref={containerRef} style={{ position: 'fixed', inset: 0, zIndex: 1 }} />

      {ring.visible && (
        <div
          style={{
            position: 'fixed',
            top: `calc(38% + ${ring.offsetY}px)`,
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: ring.size,
            height: ring.size,
            borderRadius: '50%',
            border: `${ring.borderWidth}px solid ${ring.color}`,
            background: 'transparent',
            boxShadow: [
              `0 0 ${ring.glowBlur}px ${ring.glowSpread}px ${ring.color}`,
              `inset 0 0 ${ring.glowBlur * 0.6}px ${ring.glowSpread * 0.4}px ${ring.color}`,
            ].join(', '),
            opacity: ring.opacity,
            pointerEvents: 'none',
            zIndex: 2,
            transition: 'opacity 0.3s',
          }}
        />
      )}

      {/* Settings panel */}
      <button
        data-no-bg-drag
        onClick={() => setShowPanel(!showPanel)}
        style={{
          position: 'fixed', top: 20, right: 20, zIndex: 102,
          width: 40, height: 40, borderRadius: '50%',
          background: 'rgba(10,10,20,0.85)', backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.12)', color: '#ffb25f',
          fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
        }}
      >
        {showPanel ? '✕' : '⚙'}
      </button>

      {showPanel && (
        <div
          data-no-bg-drag
          style={{
            position: 'fixed', top: 70, right: 20, width: 280, zIndex: 101,
            background: 'rgba(10,10,20,0.92)', backdropFilter: 'blur(20px)',
            borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)',
            color: '#fff', boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            maxHeight: '70vh', overflowY: 'auto', padding: 16,
            display: 'flex', flexDirection: 'column', gap: 6,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#ffb25f' }}>Glow Ring</span>
            <button
              onClick={() => updateRing({ visible: !ring.visible })}
              style={{
                background: ring.visible ? 'rgba(255,178,95,0.15)' : 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)', borderRadius: 4,
                color: ring.visible ? '#ffb25f' : '#666', fontSize: 10, padding: '2px 8px', cursor: 'pointer',
              }}
            >{ring.visible ? 'ON' : 'OFF'}</button>
          </div>
          <S2Slider label="size" value={ring.size} min={80} max={500} step={1} onChange={v => updateRing({ size: v })} />
          <S2Slider label="border" value={ring.borderWidth} min={0.5} max={6} step={0.5} onChange={v => updateRing({ borderWidth: v })} />
          <S2Slider label="glow blur" value={ring.glowBlur} min={0} max={80} step={1} onChange={v => updateRing({ glowBlur: v })} />
          <S2Slider label="glow spread" value={ring.glowSpread} min={0} max={30} step={1} onChange={v => updateRing({ glowSpread: v })} />
          <S2Slider label="opacity" value={ring.opacity} min={0} max={1} step={0.01} onChange={v => updateRing({ opacity: v })} />
          <S2Slider label="offset Y" value={ring.offsetY} min={-100} max={100} step={1} onChange={v => updateRing({ offsetY: v })} />
          <S2ColorPicker label="color" value={ring.color} onChange={v => updateRing({ color: v })} />
        </div>
      )}
      <div
        data-no-bg-drag
        style={{
          position: 'fixed', top: '56vh', left: '50%', transform: 'translateX(-50%)',
          width: 'min(460px, calc(100vw - 32px))', display: 'flex', flexDirection: 'column',
          gap: 14, zIndex: 5,
        }}
      >
        <div style={{
          display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 200,
          overflowY: 'auto', paddingRight: 4,
        }}>
          {messages.map((msg, i) => (
            <div key={i} style={{
              padding: '9px 13px', borderRadius: 16, fontSize: 13.5, lineHeight: 1.45, maxWidth: '88%',
              ...(msg.role === 'bot' ? {
                background: 'rgba(255,255,255,0.045)', color: 'rgba(255,255,255,0.88)',
                alignSelf: 'flex-start' as const, border: '1px solid rgba(255,255,255,0.06)',
                borderBottomLeftRadius: 5,
              } : {
                background: 'rgba(255,178,95,0.10)', color: 'rgba(255,255,255,0.95)',
                alignSelf: 'flex-end' as const, border: '1px solid rgba(255,178,95,0.18)',
                borderBottomRightRadius: 5,
              }),
            }}>{msg.text}</div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); handleSubmit() }}
          style={{
            display: 'flex', alignItems: 'center', padding: '4px 4px 4px 18px',
            borderRadius: 999, background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(14px) saturate(140%)',
            WebkitBackdropFilter: 'blur(14px) saturate(140%)',
          }}
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onFocus={() => { if (!busy) stateRef.current.setState('listening') }}
            onBlur={() => { if (!busy && !inputValue.trim()) stateRef.current.setState('normal') }}
            disabled={busy}
            placeholder="Message\u2026"
            style={{
              flex: 1, background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.95)',
              fontFamily: 'inherit', fontSize: 13.5, outline: 'none', padding: '9px 8px', minWidth: 0,
              opacity: busy ? 0.55 : 1, cursor: busy ? 'not-allowed' : 'text',
            }}
          />
          <button
            type="submit"
            disabled={busy}
            style={{
              width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,178,95,0.88)',
              color: '#1a0e00', border: 'none', cursor: busy ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              opacity: busy ? 0.4 : 1,
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
              strokeLinecap="round" strokeLinejoin="round" width={14} height={14}>
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  )
}
