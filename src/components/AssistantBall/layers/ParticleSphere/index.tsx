'use client'

import { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react'
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  BufferGeometry,
  Float32BufferAttribute,
  PointsMaterial,
  Points,
  Color,
  AdditiveBlending,
  Vector2,
  Vector3,
  Raycaster,
  Plane,
} from 'three'
import { ParticleSphereConfig } from '../../hooks/useLayerStore'

interface Props {
  size: number
  config: ParticleSphereConfig
}

export interface ParticleSphereHandle {
  morphToText: (text: string) => void
}

function buildSphere(config: ParticleSphereConfig) {
  const { particleCount, sphereRadius, hueBase, hueRange, saturation, lightnessBase, lightnessRange, jitter, colorOverride } = config
  const positions = new Float32Array(particleCount * 3)
  const colors = new Float32Array(particleCount * 3)

  const hasOverride = colorOverride && colorOverride !== ''
  const overrideColor = hasOverride ? new Color(colorOverride) : null

  for (let i = 0; i < particleCount; i++) {
    const phi = Math.acos(-1 + (2 * i) / particleCount)
    const theta = Math.sqrt(particleCount * Math.PI) * phi

    const x = sphereRadius * Math.cos(theta) * Math.sin(phi)
    const y = sphereRadius * Math.sin(theta) * Math.sin(phi)
    const z = sphereRadius * Math.cos(phi)

    positions[i * 3] = x + (Math.random() - 0.5) * jitter
    positions[i * 3 + 1] = y + (Math.random() - 0.5) * jitter
    positions[i * 3 + 2] = z + (Math.random() - 0.5) * jitter

    if (overrideColor) {
      const depth = Math.sqrt(x * x + y * y + z * z) / sphereRadius
      const brightness = lightnessBase + depth * lightnessRange
      colors[i * 3] = overrideColor.r * (0.5 + brightness)
      colors[i * 3 + 1] = overrideColor.g * (0.5 + brightness)
      colors[i * 3 + 2] = overrideColor.b * (0.5 + brightness)
    } else {
      const depth = Math.sqrt(x * x + y * y + z * z) / sphereRadius
      const color = new Color()
      color.setHSL(hueBase + depth * hueRange, saturation, lightnessBase + depth * lightnessRange)
      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
    }
  }

  return { positions, colors }
}

function createTextPoints(text: string): { x: number; y: number }[] {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const fontSize = 100
  const padding = 20

  ctx.font = `bold ${fontSize}px Arial`
  const textMetrics = ctx.measureText(text)
  const textWidth = textMetrics.width
  const textHeight = fontSize

  canvas.width = textWidth + padding * 2
  canvas.height = textHeight + padding * 2

  ctx.fillStyle = 'white'
  ctx.font = `bold ${fontSize}px Arial`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2)

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = imageData.data
  const points: { x: number; y: number }[] = []

  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > 128) {
      const x = (i / 4) % canvas.width
      const y = Math.floor(i / 4 / canvas.width)
      if (Math.random() < 0.3) {
        points.push({
          x: (x - canvas.width / 2) / (fontSize / 10),
          y: -(y - canvas.height / 2) / (fontSize / 10),
        })
      }
    }
  }

  return points
}

const ParticleSphere = forwardRef<ParticleSphereHandle, Props>(({ config }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const configRef = useRef(config)
  const particlesRef = useRef<Points | null>(null)
  const morphingRef = useRef(false)
  const morphTargetRef = useRef<Float32Array | null>(null)
  const morphStartRef = useRef<Float32Array | null>(null)
  const morphProgressRef = useRef(0)
  const morphDuration = 2.0
  const stateRef = useRef<'sphere' | 'text'>('sphere')
  const returnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const spherePositionsRef = useRef<Float32Array | null>(null)
  const mouseNDC = useRef(new Vector2(9999, 9999))
  const mouseWorld = useRef(new Vector3())
  const mouseActive = useRef(false)

  configRef.current = config

  const doMorph = useCallback((text: string) => {
    const pts = particlesRef.current
    if (!pts) return

    const posAttr = pts.geometry.attributes.position
    const count = posAttr.count
    const currentPositions = new Float32Array(posAttr.array as Float32Array)
    const textPoints = createTextPoints(text)
    const target = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      if (i < textPoints.length) {
        target[i * 3] = textPoints[i].x
        target[i * 3 + 1] = textPoints[i].y
        target[i * 3 + 2] = 0
      } else {
        const angle = Math.random() * Math.PI * 2
        const radius = Math.random() * 20 + 10
        target[i * 3] = Math.cos(angle) * radius
        target[i * 3 + 1] = Math.sin(angle) * radius
        target[i * 3 + 2] = (Math.random() - 0.5) * 10
      }
    }

    morphStartRef.current = currentPositions
    morphTargetRef.current = target
    morphProgressRef.current = 0
    morphingRef.current = true
    stateRef.current = 'text'

    if (returnTimerRef.current) clearTimeout(returnTimerRef.current)
    returnTimerRef.current = setTimeout(() => {
      morphBackToSphere()
    }, 4000)
  }, [])

  const morphBackToSphere = useCallback(() => {
    const pts = particlesRef.current
    if (!pts || !spherePositionsRef.current) return

    const posAttr = pts.geometry.attributes.position
    const currentPositions = new Float32Array(posAttr.array as Float32Array)

    morphStartRef.current = currentPositions
    morphTargetRef.current = new Float32Array(spherePositionsRef.current)
    morphProgressRef.current = 0
    morphingRef.current = true
    stateRef.current = 'sphere'
  }, [])

  useImperativeHandle(ref, () => ({
    morphToText: doMorph,
  }), [doMorph])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const w = window.innerWidth
    const h = window.innerHeight

    const scene = new Scene()
    const camera = new PerspectiveCamera(75, w / h, 0.1, 1000)
    camera.position.z = 25

    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setSize(w, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    const raycaster = new Raycaster()
    const intersectPlane = new Plane(new Vector3(0, 0, 1), 0)
    const intersectPoint = new Vector3()

    const onResize = () => {
      const nw = window.innerWidth
      const nh = window.innerHeight
      camera.aspect = nw / nh
      camera.updateProjectionMatrix()
      renderer.setSize(nw, nh)
    }

    const onMouseMove = (e: MouseEvent) => {
      mouseNDC.current.x = (e.clientX / window.innerWidth) * 2 - 1
      mouseNDC.current.y = -(e.clientY / window.innerHeight) * 2 + 1
      mouseActive.current = true
    }

    const onMouseLeave = () => {
      mouseActive.current = false
    }

    window.addEventListener('resize', onResize)
    window.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseleave', onMouseLeave)

    const { positions, colors } = buildSphere(config)
    spherePositionsRef.current = new Float32Array(positions)

    const displacedPositions = new Float32Array(positions)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(displacedPositions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))

    const material = new PointsMaterial({
      size: config.particleSize,
      vertexColors: true,
      blending: AdditiveBlending,
      transparent: true,
      opacity: config.opacity,
      sizeAttenuation: true,
    })

    const particles = new Points(geometry, material)
    scene.add(particles)
    particlesRef.current = particles

    const count = config.particleCount
    const velocities = new Float32Array(count * 3)
    const noiseAngles = new Float32Array(count)
    const noiseSpeeds = new Float32Array(count)
    const noiseAmps = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      noiseAngles[i] = Math.random() * Math.PI * 2
      noiseSpeeds[i] = 1.5 + Math.random() * 3.0
      noiseAmps[i] = 0.6 + Math.random() * 1.0
    }

    const tmpVec = new Vector3()

    let lastTime = performance.now()
    let rafId: number
    let elapsed = 0

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const now = performance.now()
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      elapsed += dt
      const cfg = configRef.current

      material.opacity = cfg.opacity
      material.size = cfg.particleSize
      particles.scale.setScalar(cfg.scale)

      if (morphingRef.current && morphStartRef.current && morphTargetRef.current) {
        morphProgressRef.current += dt / morphDuration
        const t = Math.min(morphProgressRef.current, 1)
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

        const posArray = geometry.attributes.position.array as Float32Array
        for (let i = 0; i < posArray.length; i++) {
          posArray[i] = morphStartRef.current[i] + (morphTargetRef.current[i] - morphStartRef.current[i]) * ease
        }
        geometry.attributes.position.needsUpdate = true

        if (t >= 1) {
          morphingRef.current = false
        }
      }

      if (stateRef.current === 'sphere' && !morphingRef.current) {
        particles.rotation.y += cfg.rotationSpeed
      }

      if (!morphingRef.current) {
        const posArray = geometry.attributes.position.array as Float32Array
        const baseArray = spherePositionsRef.current!
        const pCount = posArray.length / 3

        let mx = 9999, my = 9999
        let hasMouseInfluence = false

        if (mouseActive.current) {
          raycaster.setFromCamera(mouseNDC.current, camera)
          raycaster.ray.intersectPlane(intersectPlane, intersectPoint)
          mouseWorld.current.copy(intersectPoint)
          const invScale = 1 / cfg.scale
          mx = mouseWorld.current.x * invScale
          my = mouseWorld.current.y * invScale
          hasMouseInfluence = true
        }

        for (let i = 0; i < pCount; i++) {
          const i3 = i * 3
          const bx = baseArray[i3]
          const by = baseArray[i3 + 1]
          const bz = baseArray[i3 + 2]

          if (hasMouseInfluence) {
            const cosY = Math.cos(particles.rotation.y)
            const sinY = Math.sin(particles.rotation.y)
            const rx = bx * cosY + bz * sinY
            const ry = by

            tmpVec.set(rx - mx, ry - my, 0)
            const dist = tmpVec.length()

            if (dist < cfg.repelRadius && dist > 0.01) {
              const t = 1 - dist / cfg.repelRadius
              const force = t * t * cfg.repelStrength

              const na = cfg.noiseAmount
              const noisePhase = noiseAngles[i] + elapsed * noiseSpeeds[i]
              const nx = Math.cos(noisePhase) * noiseAmps[i] * na
              const ny = Math.sin(noisePhase * 1.3) * noiseAmps[i] * na
              const nz = Math.sin(noisePhase * 0.7) * noiseAmps[i] * 0.6 * na

              tmpVec.normalize()
              velocities[i3] += (tmpVec.x * force + nx * t) * dt * 60
              velocities[i3 + 1] += (tmpVec.y * force + ny * t) * dt * 60
              velocities[i3 + 2] += (nz * t + tmpVec.x * force * 0.3) * dt * 60
            }
          }

          velocities[i3] += (bx - posArray[i3]) * cfg.returnStiffness
          velocities[i3 + 1] += (by - posArray[i3 + 1]) * cfg.returnStiffness
          velocities[i3 + 2] += (bz - posArray[i3 + 2]) * cfg.returnStiffness

          velocities[i3] *= cfg.dampening
          velocities[i3 + 1] *= cfg.dampening
          velocities[i3 + 2] *= cfg.dampening

          posArray[i3] += velocities[i3] * dt * 60
          posArray[i3 + 1] += velocities[i3 + 1] * dt * 60
          posArray[i3 + 2] += velocities[i3 + 2] * dt * 60
        }

        geometry.attributes.position.needsUpdate = true
      }

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseleave', onMouseLeave)
      if (returnTimerRef.current) clearTimeout(returnTimerRef.current)
      renderer.dispose()
      geometry.dispose()
      material.dispose()
      particlesRef.current = null
    }
  }, [config.particleCount, config.sphereRadius, config.hueBase, config.hueRange, config.saturation, config.lightnessBase, config.lightnessRange, config.jitter, config.colorOverride])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
      }}
    />
  )
})

ParticleSphere.displayName = 'ParticleSphere'
export default ParticleSphere
