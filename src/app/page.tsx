'use client'

import dynamic from 'next/dynamic'

const AssistantBall = dynamic(
  () => import('@/components/AssistantBall'),
  { ssr: false }
)

export default function Home() {
  return (
    <main
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at center, #0a1628 0%, #000000 70%)',
        overflow: 'hidden',
      }}
    >
      <AssistantBall />
    </main>
  )
}
