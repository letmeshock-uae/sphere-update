'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { useLayerStore } from './hooks/useLayerStore'
import PlasmaSphere from './layers/DotSphere'
import GhostlySphere from './layers/EnergyRings'
import ParticleSphere, { ParticleSphereHandle } from './layers/ParticleSphere'
import ControlPanel from './ControlPanel'

export const BALL_SIZE = 320

function useBobbingOffset() {
  const bobbing = useLayerStore((s) => s.bobbing)
  const [offset, setOffset] = useState(0)
  const rafRef = useRef<number>(0)

  useEffect(() => {
    if (!bobbing.enabled) {
      setOffset(0)
      return
    }

    const start = performance.now()
    const animate = () => {
      const elapsed = (performance.now() - start) / 1000
      const raw = Math.sin(elapsed * bobbing.speed * Math.PI * 2)
      const sign = raw >= 0 ? 1 : -1
      const shaped = sign * Math.pow(Math.abs(raw), 1 / Math.max(bobbing.easing, 0.1))
      setOffset(shaped * bobbing.amplitude)
      rafRef.current = requestAnimationFrame(animate)
    }
    rafRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafRef.current)
  }, [bobbing.enabled, bobbing.amplitude, bobbing.speed, bobbing.easing])

  return offset
}

export default function AssistantBall() {
  const layers = useLayerStore((s) => s.layers)
  const particleRef = useRef<ParticleSphereHandle>(null)
  const [textInput, setTextInput] = useState('')
  const bobOffset = useBobbingOffset()

  const handleSubmit = useCallback(() => {
    const text = textInput.trim()
    if (text && particleRef.current) {
      particleRef.current.morphToText(text)
    }
  }, [textInput])

  const particleConfig = layers.particleSphere.config
  const particleSize = BALL_SIZE * particleConfig.scale
  const containerSize = Math.ceil(Math.max(BALL_SIZE, particleSize))
  const innerOffset = (containerSize - BALL_SIZE) / 2

  return (
    <>
      <div
        style={{
          position: 'relative',
          width: containerSize,
          height: containerSize,
          transform: `translateY(${bobOffset}px)`,
          willChange: 'transform',
        }}
      >
        {layers.plasmaSphere.visible && (
          <div
            style={{
              position: 'absolute',
              top: innerOffset,
              left: innerOffset,
              width: BALL_SIZE,
              height: BALL_SIZE,
              zIndex: 1,
              transform: `scale(${layers.plasmaSphere.config.diameter / 100})`,
              transition: 'transform 0.15s ease',
            }}
          >
            {layers.plasmaSphere.config.bgBlur > 0 && (() => {
              const blurScale = layers.plasmaSphere.config.bgBlurSize / 100
              const blurDim = BALL_SIZE * blurScale
              const blurOffset = (BALL_SIZE - blurDim) / 2
              return (
                <div
                  style={{
                    position: 'absolute',
                    top: blurOffset,
                    left: blurOffset,
                    width: blurDim,
                    height: blurDim,
                    borderRadius: '50%',
                    backdropFilter: `blur(${layers.plasmaSphere.config.bgBlur}px)`,
                    WebkitBackdropFilter: `blur(${layers.plasmaSphere.config.bgBlur}px)`,
                    zIndex: 0,
                    pointerEvents: 'none',
                  }}
                />
              )
            })()}
            <PlasmaSphere size={BALL_SIZE} config={layers.plasmaSphere.config} />
          </div>
        )}

        {layers.ghostlySphere.visible && (
          <div
            style={{
              position: 'absolute',
              top: innerOffset,
              left: innerOffset,
              width: BALL_SIZE,
              height: BALL_SIZE,
              zIndex: 2,
              pointerEvents: 'none',
            }}
          >
            <GhostlySphere size={BALL_SIZE} config={layers.ghostlySphere.config} />
          </div>
        )}
      </div>

      {layers.particleSphere.visible && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 3,
            pointerEvents: 'none',
            opacity: particleConfig.opacity,
            transition: 'opacity 0.15s ease',
            transform: `translateY(${bobOffset}px)`,
            willChange: 'transform',
          }}
        >
          <ParticleSphere
            ref={particleRef}
            size={-1}
            config={particleConfig}
          />
        </div>
      )}

      {layers.particleSphere.visible && (
        <div
          data-no-bg-drag
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10,
            width: '90%',
            maxWidth: 480,
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              borderRadius: 16,
              padding: 6,
              display: 'flex',
              gap: 6,
            }}
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              placeholder="Type text to morph..."
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                padding: '12px 16px',
                color: 'white',
                fontSize: 15,
                fontWeight: 500,
                outline: 'none',
              }}
            />
            <button
              onClick={handleSubmit}
              style={{
                background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                border: 'none',
                padding: '10px 20px',
                color: 'white',
                borderRadius: 12,
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 14,
                transition: 'all 0.2s',
              }}
            >
              Morph
            </button>
          </div>
        </div>
      )}

      <ControlPanel />
    </>
  )
}
