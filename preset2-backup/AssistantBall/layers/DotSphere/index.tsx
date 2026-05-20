'use client'

import { useRef, useEffect } from 'react'
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  SphereGeometry,
  ShaderMaterial,
  Mesh,
  PointLight,
  BufferGeometry,
  BufferAttribute,
  Points,
  Color,
  AdditiveBlending,
  FrontSide,
  BackSide,
  DoubleSide,
  ACESFilmicToneMapping,
} from 'three'
import { PlasmaSphereConfig } from '../../hooks/useLayerStore'

interface Props {
  size: number
  config: PlasmaSphereConfig
}

const noiseFunctions = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fbm(vec3 p) {
  float total = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  for (int i = 0; i < 3; i++) {
    total += snoise(p * frequency) * amplitude;
    amplitude *= 0.5;
    frequency *= 2.0;
  }
  return total;
}
`

const shellVertexShader = `
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`

const shellFragmentShader = `
varying vec3 vNormal;
varying vec3 vViewPosition;
uniform vec3 uColor;
uniform float uOpacity;
void main() {
  float fresnel = pow(1.0 - dot(normalize(vNormal), normalize(vViewPosition)), 2.5);
  gl_FragColor = vec4(uColor, fresnel * uOpacity);
}
`

const plasmaVertexShader = `
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
  vPosition = position;
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`

const plasmaFragmentShader = `
uniform float uTime;
uniform float uScale;
uniform float uBrightness;
uniform float uThreshold;
uniform vec3 uColorDeep;
uniform vec3 uColorMid;
uniform vec3 uColorBright;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vViewPosition;
${noiseFunctions}
void main() {
  vec3 p = vPosition * uScale;
  vec3 q = vec3(
    fbm(p + vec3(0.0, uTime * 0.05, 0.0)),
    fbm(p + vec3(5.2, 1.3, 2.8) + uTime * 0.05),
    fbm(p + vec3(2.2, 8.4, 0.5) - uTime * 0.02)
  );
  float density = fbm(p + 2.0 * q);
  float t = (density + 0.4) * 0.8;
  float alpha = smoothstep(uThreshold, 0.7, t);
  vec3 cWhite = vec3(1.0, 1.0, 1.0);
  vec3 color = mix(uColorDeep, uColorMid, smoothstep(uThreshold, 0.5, t));
  color = mix(color, uColorBright, smoothstep(0.5, 0.8, t));
  color = mix(color, cWhite, smoothstep(0.8, 1.0, t));
  float facing = dot(normalize(vNormal), normalize(vViewPosition));
  float depthFactor = (facing + 1.0) * 0.5;
  float finalAlpha = alpha * (0.02 + 0.98 * depthFactor);
  gl_FragColor = vec4(color * uBrightness, finalAlpha);
}
`

const particleVertexShader = `
uniform float uTime;
attribute float aSize;
varying float vAlpha;
void main() {
  vec3 pos = position;
  pos.y += sin(uTime * 0.2 + pos.x) * 0.02;
  pos.x += cos(uTime * 0.15 + pos.z) * 0.02;
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float baseSize = 8.0 * aSize + 4.0;
  gl_PointSize = baseSize * (1.0 / -mvPosition.z);
  vAlpha = 0.8 + 0.2 * sin(uTime + aSize * 10.0);
}
`

const particleFragmentShader = `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float dist = length(uv);
  if(dist > 0.5) discard;
  float glow = 1.0 - (dist * 2.0);
  glow = pow(glow, 1.8);
  gl_FragColor = vec4(uColor, glow * vAlpha);
}
`

export default function PlasmaSphere({ size, config }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const configRef = useRef(config)
  configRef.current = config

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const scene = new Scene()
    scene.background = null

    const camera = new PerspectiveCamera(75, 1, 0.1, 100)
    camera.position.z = 2.4

    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
    renderer.setSize(size, size)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.9

    const mainGroup = new Group()
    scene.add(mainGroup)

    const pointLight = new PointLight(0x0088ff, 2.0, 10)
    mainGroup.add(pointLight)

    const shellGeo = new SphereGeometry(1.0, 64, 64)

    const shellBackMat = new ShaderMaterial({
      vertexShader: shellVertexShader,
      fragmentShader: shellFragmentShader,
      uniforms: {
        uColor: { value: new Color(config.shellBackColor) },
        uOpacity: { value: config.shellBackOpacity },
      },
      transparent: true,
      blending: AdditiveBlending,
      side: BackSide,
      depthWrite: false,
    })

    const shellFrontMat = new ShaderMaterial({
      vertexShader: shellVertexShader,
      fragmentShader: shellFragmentShader,
      uniforms: {
        uColor: { value: new Color(config.shellColor) },
        uOpacity: { value: config.shellOpacity },
      },
      transparent: true,
      blending: AdditiveBlending,
      side: FrontSide,
      depthWrite: false,
    })

    mainGroup.add(new Mesh(shellGeo, shellBackMat))
    mainGroup.add(new Mesh(shellGeo, shellFrontMat))

    const plasmaGeo = new SphereGeometry(0.998, 128, 128)
    const plasmaMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: config.plasmaScale },
        uBrightness: { value: config.plasmaBrightness },
        uThreshold: { value: config.voidThreshold },
        uColorDeep: { value: new Color(config.colorDeep) },
        uColorMid: { value: new Color(config.colorMid) },
        uColorBright: { value: new Color(config.colorBright) },
      },
      vertexShader: plasmaVertexShader,
      fragmentShader: plasmaFragmentShader,
      transparent: true,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
    })
    const plasmaMesh = new Mesh(plasmaGeo, plasmaMat)
    mainGroup.add(plasmaMesh)

    const pCount = 600
    const pPos = new Float32Array(pCount * 3)
    const pSizes = new Float32Array(pCount)
    const sphereRadius = 0.95
    for (let i = 0; i < pCount; i++) {
      const r = sphereRadius * Math.cbrt(Math.random())
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pPos[i * 3 + 2] = r * Math.cos(phi)
      pSizes[i] = Math.random()
    }
    const pGeo = new BufferGeometry()
    pGeo.setAttribute('position', new BufferAttribute(pPos, 3))
    pGeo.setAttribute('aSize', new BufferAttribute(pSizes, 1))
    const pMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new Color(0xffffff) },
      },
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const particles = new Points(pGeo, pMat)
    mainGroup.add(particles)

    const startTime = performance.now()
    let rafId: number

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const cfg = configRef.current
      const t = (performance.now() - startTime) / 1000

      plasmaMat.uniforms.uTime.value = t * cfg.timeScale
      plasmaMat.uniforms.uScale.value = cfg.plasmaScale
      plasmaMat.uniforms.uBrightness.value = cfg.plasmaBrightness
      plasmaMat.uniforms.uThreshold.value = cfg.voidThreshold
      plasmaMat.uniforms.uColorDeep.value.set(cfg.colorDeep)
      plasmaMat.uniforms.uColorMid.value.set(cfg.colorMid)
      plasmaMat.uniforms.uColorBright.value.set(cfg.colorBright)

      shellFrontMat.uniforms.uColor.value.set(cfg.shellColor)
      shellFrontMat.uniforms.uOpacity.value = cfg.shellOpacity
      shellBackMat.uniforms.uColor.value.set(cfg.shellBackColor)
      shellBackMat.uniforms.uOpacity.value = cfg.shellBackOpacity

      pMat.uniforms.uTime.value = t

      plasmaMesh.rotation.y = t * 0.08
      mainGroup.rotation.x += cfg.rotationSpeedX
      mainGroup.rotation.y += cfg.rotationSpeedY

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(rafId)
      renderer.dispose()
      shellGeo.dispose()
      shellBackMat.dispose()
      shellFrontMat.dispose()
      plasmaGeo.dispose()
      plasmaMat.dispose()
      pGeo.dispose()
      pMat.dispose()
    }
  }, [size])

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        zIndex: 1,
        width: size,
        height: size,
      }}
    />
  )
}
