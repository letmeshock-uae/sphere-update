'use client'

import { useMemo } from 'react'
import { GhostlySphereConfig } from '../../hooks/useLayerStore'

interface Props {
  size: number
  config: GhostlySphereConfig
}

function hexToRgb(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return [r, g, b]
}

function lerpColors(colors: string[], t: number): string {
  if (colors.length === 0) return '#ffffff'
  if (colors.length === 1) return colors[0]
  const scaled = t * (colors.length - 1)
  const idx = Math.min(Math.floor(scaled), colors.length - 2)
  const frac = scaled - idx
  const [r1, g1, b1] = hexToRgb(colors[idx])
  const [r2, g2, b2] = hexToRgb(colors[idx + 1])
  const r = Math.round(r1 + (r2 - r1) * frac)
  const g = Math.round(g1 + (g2 - g1) * frac)
  const b = Math.round(b1 + (b2 - b1) * frac)
  return `rgb(${r},${g},${b})`
}

export default function GhostlySphere({ size, config }: Props) {
  const ringDiameter = Math.round(size * (config.diameter / 100))

  const rings = useMemo(() => {
    const hasOverride = config.color && config.color !== ''
    const items = []
    for (let i = 0; i < config.ringCount; i++) {
      let ringColor: string
      const t = config.ringCount > 1 ? i / (config.ringCount - 1) : 0
      if (hasOverride) {
        const lightness = 30 + t * 40
        const [r, g, b] = hexToRgb(config.color)
        const factor = lightness / 70
        ringColor = `rgb(${Math.round(r * factor)},${Math.round(g * factor)},${Math.round(b * factor)})`
      } else {
        ringColor = lerpColors(config.rainbowColors, t)
      }
      const opacity = config.opacityStep * (i + 1)
      const delay = config.delayStep * (i + 1)
      items.push({ color: ringColor, opacity, delay })
    }
    return items
  }, [config.ringCount, config.opacityStep, config.delayStep, config.color, config.rainbowColors])

  const spinKeyframes = `
    @keyframes ghostSpin {
      from {
        transform: rotateY(360deg) rotateX(-360deg) rotateZ(360deg);
      }
      to {
        transform: rotateY(0deg) rotateX(0deg) rotateZ(0deg);
      }
    }
  `

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: size,
        height: size,
        zIndex: 2,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <style>{spinKeyframes}</style>
      <div
        style={{
          width: ringDiameter,
          height: ringDiameter,
          position: 'relative',
          animation: `ghostSpin ${config.spinDuration}s linear infinite`,
          transformStyle: 'preserve-3d',
        }}
      >
        {rings.map((ring, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: ringDiameter,
              height: ringDiameter,
              border: `${config.borderWidth}px solid ${ring.color}`,
              borderRadius: '99em',
              opacity: ring.opacity,
              animation: `ghostSpin ${config.ringDuration}s linear ${ring.delay}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
