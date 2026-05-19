'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useLayerStore, ExportData, PRESETS } from './hooks/useLayerStore'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}

function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ minWidth: 90, color: '#aaa' }}>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ flex: 1, accentColor: '#4fc3f7' }}
      />
      <span style={{ minWidth: 48, textAlign: 'right', fontFamily: 'monospace', color: '#ccc', fontSize: 11 }}>
        {value.toFixed(step < 0.1 ? 3 : step < 1 ? 2 : 0)}
      </span>
    </label>
  )
}

interface ColorPickerProps {
  label: string
  value: string
  onChange: (v: string) => void
}

function ColorPicker({ label, value, onChange }: ColorPickerProps) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ minWidth: 90, color: '#aaa' }}>{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ width: 28, height: 22, border: 'none', background: 'none', cursor: 'pointer' }}
      />
      <span style={{ fontFamily: 'monospace', color: '#ccc', fontSize: 11 }}>{value}</span>
    </label>
  )
}

interface SectionProps {
  title: string
  visible: boolean
  onToggle: () => void
  children: React.ReactNode
}

function Section({ title, visible, onToggle, children }: SectionProps) {
  const [open, setOpen] = useState(true)

  return (
    <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: 8, marginBottom: 8 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setOpen(!open)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: visible ? '#4fc3f7' : '#555',
              transition: 'background 0.2s',
            }}
          />
          <span style={{ fontSize: 13, fontWeight: 600, color: '#e0e0e0' }}>{title}</span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onToggle()
          }}
          style={{
            background: visible ? 'rgba(79,195,247,0.15)' : 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 4,
            color: visible ? '#4fc3f7' : '#666',
            fontSize: 10,
            padding: '2px 8px',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          {visible ? 'ON' : 'OFF'}
        </button>
      </div>
      {open && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4, paddingLeft: 16 }}>
          {children}
        </div>
      )}
    </div>
  )
}

function useDraggable(initialX: number, initialY: number) {
  const [pos, setPos] = useState({ x: initialX, y: initialY })
  const dragging = useRef(false)
  const offset = useRef({ x: 0, y: 0 })

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    dragging.current = true
    offset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }
    e.preventDefault()
  }, [pos])

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging.current) return
      setPos({
        x: e.clientX - offset.current.x,
        y: e.clientY - offset.current.y,
      })
    }
    const onMouseUp = () => {
      dragging.current = false
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  return { pos, onMouseDown }
}

const btnStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 4,
  color: '#aaa',
  fontSize: 10,
  padding: '3px 8px',
  cursor: 'pointer',
  transition: 'all 0.15s',
}

export default function ControlPanel() {
  const [collapsed, setCollapsed] = useState(false)
  const { layers, bobbing, activePreset, toggleLayer, updateConfig, updateBobbing, loadPreset, importAll } = useLayerStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const plasma = layers.plasmaSphere
  const ghost = layers.ghostlySphere
  const particle = layers.particleSphere

  const handleExport = useCallback(() => {
    const data: ExportData = { layers, bobbing }
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sphere-preset.json'
    a.click()
    URL.revokeObjectURL(url)
  }, [layers, bobbing])

  const handleImport = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const raw = JSON.parse(ev.target?.result as string)
        const data: ExportData = raw.layers ? raw : { layers: raw, bobbing: {} }
        importAll(data)
      } catch {
        alert('Invalid preset file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }, [importAll])

  const { pos, onMouseDown } = useDraggable(
    typeof window !== 'undefined' ? window.innerWidth - 330 : 600,
    typeof window !== 'undefined' ? window.innerHeight - 500 : 300
  )

  return (
    <div data-no-bg-drag>
      <button
        onClick={() => setCollapsed(!collapsed)}
        style={{
          position: 'fixed',
          top: 20,
          right: 20,
          zIndex: 102,
          width: 40,
          height: 40,
          borderRadius: '50%',
          background: 'rgba(10, 10, 20, 0.85)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.12)',
          color: '#4fc3f7',
          fontSize: 18,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          transition: 'transform 0.2s',
        }}
        title={collapsed ? 'Show controls' : 'Hide controls'}
      >
        {collapsed ? '⚙' : '✕'}
      </button>

      {!collapsed && (
        <div
          style={{
            position: 'fixed',
            left: pos.x,
            top: pos.y,
            width: 310,
            background: 'rgba(10, 10, 20, 0.92)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#fff',
            zIndex: 101,
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            maxHeight: '80vh',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            onMouseDown={onMouseDown}
            style={{
              padding: '12px 16px 8px',
              cursor: 'grab',
              userSelect: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              flexShrink: 0,
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 700, color: '#4fc3f7' }}>
              Layer Controls
            </span>
            <span style={{ fontSize: 11, color: '#555', letterSpacing: 1 }}>⠿ drag</span>
          </div>

          <div style={{ display: 'flex', gap: 6, padding: '6px 16px 0', flexShrink: 0, flexWrap: 'wrap' }}>
            {PRESETS.map((_, i) => (
              <button
                key={i}
                onClick={() => loadPreset(i)}
                style={{
                  ...btnStyle,
                  background: activePreset === i ? 'rgba(79,195,247,0.2)' : btnStyle.background,
                  border: activePreset === i ? '1px solid rgba(79,195,247,0.4)' : btnStyle.border,
                  color: activePreset === i ? '#4fc3f7' : btnStyle.color,
                }}
              >
                Preset {i + 1}
              </button>
            ))}
            <button onClick={handleExport} style={btnStyle}>Export</button>
            <button onClick={handleImport} style={btnStyle}>Import</button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={onFileChange}
              style={{ display: 'none' }}
            />
          </div>

          <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
            <Section title="Layer 1 · Plasma Sphere" visible={plasma.visible} onToggle={() => toggleLayer('plasmaSphere')}>
              <Slider label="diameter %" value={plasma.config.diameter} min={20} max={200} step={1} onChange={(v) => updateConfig('plasmaSphere', { diameter: v })} />
              <Slider label="anim speed" value={plasma.config.timeScale} min={0} max={3} step={0.1} onChange={(v) => updateConfig('plasmaSphere', { timeScale: v })} />
              <Slider label="texture scale" value={plasma.config.plasmaScale} min={0.05} max={0.5} step={0.01} onChange={(v) => updateConfig('plasmaSphere', { plasmaScale: v })} />
              <Slider label="brightness" value={plasma.config.plasmaBrightness} min={0.5} max={3} step={0.01} onChange={(v) => updateConfig('plasmaSphere', { plasmaBrightness: v })} />
              <Slider label="voids" value={plasma.config.voidThreshold} min={0} max={0.8} step={0.01} onChange={(v) => updateConfig('plasmaSphere', { voidThreshold: v })} />
              <Slider label="rot speed X" value={plasma.config.rotationSpeedX} min={-0.01} max={0.01} step={0.001} onChange={(v) => updateConfig('plasmaSphere', { rotationSpeedX: v })} />
              <Slider label="rot speed Y" value={plasma.config.rotationSpeedY} min={-0.01} max={0.01} step={0.001} onChange={(v) => updateConfig('plasmaSphere', { rotationSpeedY: v })} />
              <Slider label="shell opacity" value={plasma.config.shellOpacity} min={0} max={1} step={0.01} onChange={(v) => updateConfig('plasmaSphere', { shellOpacity: v })} />
              <ColorPicker label="deep" value={plasma.config.colorDeep} onChange={(v) => updateConfig('plasmaSphere', { colorDeep: v })} />
              <ColorPicker label="mid" value={plasma.config.colorMid} onChange={(v) => updateConfig('plasmaSphere', { colorMid: v })} />
              <ColorPicker label="bright" value={plasma.config.colorBright} onChange={(v) => updateConfig('plasmaSphere', { colorBright: v })} />
              <ColorPicker label="shell" value={plasma.config.shellColor} onChange={(v) => updateConfig('plasmaSphere', { shellColor: v })} />
              <ColorPicker label="inner shell" value={plasma.config.shellBackColor} onChange={(v) => updateConfig('plasmaSphere', { shellBackColor: v })} />
              <Slider label="inner opacity" value={plasma.config.shellBackOpacity} min={0} max={1} step={0.01} onChange={(v) => updateConfig('plasmaSphere', { shellBackOpacity: v })} />
              <Slider label="bg blur" value={plasma.config.bgBlur} min={0} max={40} step={1} onChange={(v) => updateConfig('plasmaSphere', { bgBlur: v })} />
              <Slider label="blur size %" value={plasma.config.bgBlurSize} min={20} max={200} step={1} onChange={(v) => updateConfig('plasmaSphere', { bgBlurSize: v })} />
            </Section>

            <Section title="Layer 2 · Ghostly Sphere" visible={ghost.visible} onToggle={() => toggleLayer('ghostlySphere')}>
              <Slider label="diameter %" value={ghost.config.diameter} min={20} max={200} step={1} onChange={(v) => updateConfig('ghostlySphere', { diameter: v })} />
              <Slider label="ring count" value={ghost.config.ringCount} min={10} max={80} step={1} onChange={(v) => updateConfig('ghostlySphere', { ringCount: v })} />
              <Slider label="spin dur" value={ghost.config.spinDuration} min={2} max={20} step={0.5} onChange={(v) => updateConfig('ghostlySphere', { spinDuration: v })} />
              <Slider label="ring dur" value={ghost.config.ringDuration} min={2} max={20} step={0.1} onChange={(v) => updateConfig('ghostlySphere', { ringDuration: v })} />
              <Slider label="delay step" value={ghost.config.delayStep} min={0.01} max={0.2} step={0.01} onChange={(v) => updateConfig('ghostlySphere', { delayStep: v })} />
              <Slider label="opacity step" value={ghost.config.opacityStep} min={0.002} max={0.03} step={0.001} onChange={(v) => updateConfig('ghostlySphere', { opacityStep: v })} />
              <Slider label="border" value={ghost.config.borderWidth} min={1} max={4} step={1} onChange={(v) => updateConfig('ghostlySphere', { borderWidth: v })} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <span style={{ minWidth: 90, color: '#aaa' }}>color mode</span>
                <button
                  onClick={() => updateConfig('ghostlySphere', {
                    color: ghost.config.color ? '' : '#4fc3f7'
                  })}
                  style={{
                    background: ghost.config.color ? 'rgba(79,195,247,0.15)' : 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 4,
                    color: ghost.config.color ? '#4fc3f7' : '#666',
                    fontSize: 10,
                    padding: '2px 8px',
                    cursor: 'pointer',
                  }}
                >
                  {ghost.config.color ? 'CUSTOM' : 'RAINBOW'}
                </button>
              </label>
              {ghost.config.color && (
                <ColorPicker
                  label="ring color"
                  value={ghost.config.color}
                  onChange={(v) => updateConfig('ghostlySphere', { color: v })}
                />
              )}
              {!ghost.config.color && (
                <>
                  <div style={{ marginTop: 4, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: '#666', letterSpacing: 0.5 }}>RAINBOW STOPS</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          onClick={() => {
                            const colors = [...ghost.config.rainbowColors, '#ffffff']
                            updateConfig('ghostlySphere', { rainbowColors: colors })
                          }}
                          style={{ ...btnStyle, padding: '1px 6px', fontSize: 12, lineHeight: 1 }}
                        >+</button>
                        {ghost.config.rainbowColors.length > 2 && (
                          <button
                            onClick={() => {
                              const colors = ghost.config.rainbowColors.slice(0, -1)
                              updateConfig('ghostlySphere', { rainbowColors: colors })
                            }}
                            style={{ ...btnStyle, padding: '1px 6px', fontSize: 12, lineHeight: 1 }}
                          >−</button>
                        )}
                      </div>
                    </div>
                    {ghost.config.rainbowColors.map((c, idx) => (
                      <ColorPicker
                        key={idx}
                        label={`stop ${idx + 1}`}
                        value={c}
                        onChange={(v) => {
                          const colors = [...ghost.config.rainbowColors]
                          colors[idx] = v
                          updateConfig('ghostlySphere', { rainbowColors: colors })
                        }}
                      />
                    ))}
                  </div>
                </>
              )}
            </Section>

            <Section title="Layer 3 · Particle Sphere" visible={particle.visible} onToggle={() => toggleLayer('particleSphere')}>
              <Slider label="scale" value={particle.config.scale} min={0.3} max={2.0} step={0.01} onChange={(v) => updateConfig('particleSphere', { scale: v })} />
              <Slider label="particles" value={particle.config.particleCount} min={2000} max={20000} step={1000} onChange={(v) => updateConfig('particleSphere', { particleCount: v })} />
              <Slider label="radius" value={particle.config.sphereRadius} min={3} max={15} step={0.5} onChange={(v) => updateConfig('particleSphere', { sphereRadius: v })} />
              <Slider label="dot size" value={particle.config.particleSize} min={0.02} max={0.3} step={0.01} onChange={(v) => updateConfig('particleSphere', { particleSize: v })} />
              <Slider label="rot speed" value={particle.config.rotationSpeed} min={0} max={0.02} step={0.001} onChange={(v) => updateConfig('particleSphere', { rotationSpeed: v })} />
              <Slider label="opacity" value={particle.config.opacity} min={0} max={1} step={0.05} onChange={(v) => updateConfig('particleSphere', { opacity: v })} />
              <Slider label="hue base" value={particle.config.hueBase} min={0} max={1} step={0.01} onChange={(v) => updateConfig('particleSphere', { hueBase: v })} />
              <Slider label="hue range" value={particle.config.hueRange} min={0} max={0.5} step={0.01} onChange={(v) => updateConfig('particleSphere', { hueRange: v })} />
              <Slider label="saturation" value={particle.config.saturation} min={0} max={1} step={0.05} onChange={(v) => updateConfig('particleSphere', { saturation: v })} />
              <Slider label="lightness" value={particle.config.lightnessBase} min={0} max={0.8} step={0.05} onChange={(v) => updateConfig('particleSphere', { lightnessBase: v })} />
              <Slider label="light range" value={particle.config.lightnessRange} min={0} max={0.5} step={0.05} onChange={(v) => updateConfig('particleSphere', { lightnessRange: v })} />
              <Slider label="jitter" value={particle.config.jitter} min={0} max={2} step={0.1} onChange={(v) => updateConfig('particleSphere', { jitter: v })} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <span style={{ minWidth: 90, color: '#aaa' }}>color mode</span>
                <button
                  onClick={() => updateConfig('particleSphere', {
                    colorOverride: particle.config.colorOverride ? '' : '#4fc3f7'
                  })}
                  style={{
                    background: particle.config.colorOverride ? 'rgba(79,195,247,0.15)' : 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 4,
                    color: particle.config.colorOverride ? '#4fc3f7' : '#666',
                    fontSize: 10,
                    padding: '2px 8px',
                    cursor: 'pointer',
                  }}
                >
                  {particle.config.colorOverride ? 'CUSTOM' : 'HSL'}
                </button>
              </label>
              {particle.config.colorOverride && (
                <ColorPicker
                  label="particle color"
                  value={particle.config.colorOverride}
                  onChange={(v) => updateConfig('particleSphere', { colorOverride: v })}
                />
              )}
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: 11, color: '#666', letterSpacing: 0.5 }}>CURSOR PHYSICS</span>
              </div>
              <Slider label="repel radius" value={particle.config.repelRadius} min={0} max={12} step={0.1} onChange={(v) => updateConfig('particleSphere', { repelRadius: v })} />
              <Slider label="repel force" value={particle.config.repelStrength} min={0} max={10} step={0.1} onChange={(v) => updateConfig('particleSphere', { repelStrength: v })} />
              <Slider label="dampening" value={particle.config.dampening} min={0.8} max={0.99} step={0.01} onChange={(v) => updateConfig('particleSphere', { dampening: v })} />
              <Slider label="spring back" value={particle.config.returnStiffness} min={0.005} max={0.15} step={0.005} onChange={(v) => updateConfig('particleSphere', { returnStiffness: v })} />
              <Slider label="noise" value={particle.config.noiseAmount} min={0} max={3} step={0.1} onChange={(v) => updateConfig('particleSphere', { noiseAmount: v })} />
            </Section>

            <Section title="Bobbing" visible={bobbing.enabled} onToggle={() => updateBobbing({ enabled: !bobbing.enabled })}>
              <Slider label="amplitude" value={bobbing.amplitude} min={0} max={60} step={1} onChange={(v) => updateBobbing({ amplitude: v })} />
              <Slider label="speed" value={bobbing.speed} min={0.1} max={3} step={0.1} onChange={(v) => updateBobbing({ speed: v })} />
              <Slider label="easing" value={bobbing.easing} min={0.5} max={5} step={0.1} onChange={(v) => updateBobbing({ easing: v })} />
            </Section>
          </div>
        </div>
      )}
    </div>
  )
}
