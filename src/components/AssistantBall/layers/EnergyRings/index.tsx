'use client'

import { useMemo } from 'react'
import { GhostlySphereConfig } from '../../hooks/useLayerStore'

interface Props {
  size: number
  config: GhostlySphereConfig
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100
  l /= 100
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

export default function GhostlySphere({ size, config }: Props) {
  const ringDiameter = Math.round(size * (config.diameter / 100))

  const rings = useMemo(() => {
    const items = []
    for (let i = 0; i < config.ringCount; i++) {
      const hue = (i / config.ringCount) * 300
      const color = hslToHex(hue, 100, 50)
      const opacity = config.opacityStep * (i + 1)
      const delay = config.delayStep * (i + 1)
      items.push({ color, opacity, delay })
    }
    return items
  }, [config.ringCount, config.opacityStep, config.delayStep])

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
