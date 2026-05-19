'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import dynamic from 'next/dynamic'

const AssistantBall = dynamic(
  () => import('@/components/AssistantBall'),
  { ssr: false }
)

const Sphere2 = dynamic(
  () => import('@/components/Sphere2'),
  { ssr: false }
)

type Mode = 'pilgrim' | 'sphere2'

function useDraggableBackground() {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const dragging = useRef(false)
  const start = useRef({ x: 0, y: 0 })
  const base = useRef({ x: 0, y: 0 })

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-no-bg-drag]')) return
    dragging.current = true
    start.current = { x: e.clientX, y: e.clientY }
    base.current = { ...offset }
  }, [offset])

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging.current) return
      setOffset({
        x: base.current.x + (e.clientX - start.current.x),
        y: base.current.y + (e.clientY - start.current.y),
      })
    }
    const onMouseUp = () => { dragging.current = false }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  return { offset, onMouseDown }
}

const tabStyle = (active: boolean): React.CSSProperties => ({
  padding: '6px 16px',
  borderRadius: 8,
  border: 'none',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'all 0.2s',
  background: active ? 'rgba(255,255,255,0.15)' : 'transparent',
  color: active ? '#fff' : 'rgba(255,255,255,0.45)',
  backdropFilter: active ? 'blur(8px)' : 'none',
})

export default function Home() {
  const [mode, setMode] = useState<Mode>('pilgrim')
  const { offset, onMouseDown } = useDraggableBackground()

  return (
    <>
      <nav
        data-no-bg-drag
        style={{
          position: 'fixed',
          top: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 200,
          display: 'flex',
          gap: 4,
          padding: 4,
          borderRadius: 12,
          background: 'rgba(10,10,20,0.6)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <button style={tabStyle(mode === 'pilgrim')} onClick={() => setMode('pilgrim')}>
          Pilgrim
        </button>
        <button style={tabStyle(mode === 'sphere2')} onClick={() => setMode('sphere2')}>
          Sphere 2.0
        </button>
      </nav>

      {mode === 'pilgrim' && (
        <main
          onMouseDown={onMouseDown}
          style={{
            width: '100vw',
            height: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundImage: 'url(/bg.png)',
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            backgroundAttachment: 'fixed',
            backgroundPosition: `calc(50% + ${offset.x}px) calc(50% + ${offset.y}px)`,
            overflow: 'hidden',
            cursor: 'grab',
          }}
        >
          <AssistantBall />
        </main>
      )}

      {mode === 'sphere2' && <Sphere2 />}
    </>
  )
}
