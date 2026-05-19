import { create } from 'zustand'

export interface PlasmaSphereConfig {
  diameter: number
  timeScale: number
  rotationSpeedX: number
  rotationSpeedY: number
  plasmaScale: number
  plasmaBrightness: number
  voidThreshold: number
  colorDeep: string
  colorMid: string
  colorBright: string
  shellColor: string
  shellOpacity: number
  shellBackColor: string
  shellBackOpacity: number
  bgBlur: number
  bgBlurSize: number
}

export interface GhostlySphereConfig {
  ringCount: number
  diameter: number
  spinDuration: number
  ringDuration: number
  delayStep: number
  opacityStep: number
  borderWidth: number
  color: string
  rainbowColors: string[]
}

export interface BobbingConfig {
  enabled: boolean
  amplitude: number
  speed: number
  easing: number
}

export interface ParticleSphereConfig {
  scale: number
  particleCount: number
  sphereRadius: number
  particleSize: number
  rotationSpeed: number
  opacity: number
  hueBase: number
  hueRange: number
  saturation: number
  lightnessBase: number
  lightnessRange: number
  jitter: number
  colorOverride: string
  repelRadius: number
  repelStrength: number
  dampening: number
  returnStiffness: number
  noiseAmount: number
}

export type LayerData = {
  plasmaSphere: { visible: boolean; config: PlasmaSphereConfig }
  ghostlySphere: { visible: boolean; config: GhostlySphereConfig }
  particleSphere: { visible: boolean; config: ParticleSphereConfig }
}

export interface ExportData {
  layers: LayerData
  bobbing: BobbingConfig
}

interface LayerStore {
  layers: LayerData
  bobbing: BobbingConfig
  activePreset: number | null
  toggleLayer: (name: keyof LayerData) => void
  updateConfig: <K extends keyof LayerData>(
    layer: K,
    patch: Partial<LayerData[K]['config']>
  ) => void
  updateBobbing: (patch: Partial<BobbingConfig>) => void
  loadPreset: (index: number) => void
  importAll: (data: ExportData) => void
}

const defaultPlasmaSphere: PlasmaSphereConfig = {
  diameter: 100,
  timeScale: 1.2,
  rotationSpeedX: 0.002,
  rotationSpeedY: 0.005,
  plasmaScale: 0.2,
  plasmaBrightness: 1.31,
  voidThreshold: 0.09,
  colorDeep: '#000000',
  colorMid: '#0084ff',
  colorBright: '#00ffe1',
  shellColor: '#ffffff',
  shellOpacity: 0.41,
  shellBackColor: '#000055',
  shellBackOpacity: 0,
  bgBlur: 0,
  bgBlurSize: 100,
}

const defaultGhostlySphere: GhostlySphereConfig = {
  ringCount: 10,
  diameter: 63,
  spinDuration: 20,
  ringDuration: 20,
  delayStep: 0.07,
  opacityStep: 0.03,
  borderWidth: 1,
  color: '',
  rainbowColors: ['#e87d7d', '#dbdb76', '#5eba5e', '#00ffff', '#94bfff', '#ffdbb3'],
}

const defaultBobbing: BobbingConfig = {
  enabled: true,
  amplitude: 12,
  speed: 0.1,
  easing: 0.5,
}

const defaultParticleSphere: ParticleSphereConfig = {
  scale: 0.48,
  particleCount: 2000,
  sphereRadius: 8,
  particleSize: 0.08,
  rotationSpeed: 0.002,
  opacity: 0.8,
  hueBase: 0.5,
  hueRange: 0.2,
  saturation: 0.7,
  lightnessBase: 0.4,
  lightnessRange: 0.3,
  jitter: 0.5,
  colorOverride: '#0055ff',
  repelRadius: 0.9,
  repelStrength: 1.2,
  dampening: 0.88,
  returnStiffness: 0.06,
  noiseAmount: 0.4,
}

export const PRESETS: ExportData[] = [
  {
    layers: {
      plasmaSphere: { visible: true, config: defaultPlasmaSphere },
      ghostlySphere: { visible: true, config: defaultGhostlySphere },
      particleSphere: { visible: true, config: defaultParticleSphere },
    },
    bobbing: defaultBobbing,
  },
  {
    layers: {
      plasmaSphere: {
        visible: true,
        config: {
          ...defaultPlasmaSphere,
          colorDeep: '#ffffff',
          colorMid: '#fbd6b1',
          colorBright: '#c9a378',
          shellColor: '#ffffff',
          shellBackColor: '#c9975e',
          shellBackOpacity: 0.13,
          bgBlur: 5,
          bgBlurSize: 59,
        },
      },
      ghostlySphere: {
        visible: true,
        config: {
          ...defaultGhostlySphere,
          rainbowColors: ['#e87d7d', '#dbdb76', '#5eba5e', '#7ad1d1', '#94bfff', '#ffdbb3'],
        },
      },
      particleSphere: {
        visible: true,
        config: {
          ...defaultParticleSphere,
          colorOverride: '#ffdd94',
        },
      },
    },
    bobbing: defaultBobbing,
  },
]

export const useLayerStore = create<LayerStore>((set) => ({
  layers: {
    plasmaSphere: { visible: true, config: { ...PRESETS[1].layers.plasmaSphere.config } },
    ghostlySphere: { visible: true, config: { ...PRESETS[1].layers.ghostlySphere.config } },
    particleSphere: { visible: true, config: { ...PRESETS[1].layers.particleSphere.config } },
  },
  bobbing: { ...PRESETS[1].bobbing },
  activePreset: 1,
  toggleLayer: (name) =>
    set((s) => ({
      activePreset: null,
      layers: {
        ...s.layers,
        [name]: { ...s.layers[name], visible: !s.layers[name].visible },
      },
    })),
  updateConfig: (layer, patch) =>
    set((s) => ({
      activePreset: null,
      layers: {
        ...s.layers,
        [layer]: {
          ...s.layers[layer],
          config: { ...s.layers[layer].config, ...patch },
        },
      },
    })),
  updateBobbing: (patch) =>
    set((s) => ({ activePreset: null, bobbing: { ...s.bobbing, ...patch } })),
  loadPreset: (index) =>
    set(() => {
      const p = PRESETS[index]
      return {
        activePreset: index,
        layers: {
          plasmaSphere: { visible: p.layers.plasmaSphere.visible, config: { ...p.layers.plasmaSphere.config } },
          ghostlySphere: { visible: p.layers.ghostlySphere.visible, config: { ...p.layers.ghostlySphere.config } },
          particleSphere: { visible: p.layers.particleSphere.visible, config: { ...p.layers.particleSphere.config } },
        },
        bobbing: { ...p.bobbing },
      }
    }),
  importAll: (data) =>
    set(() => ({
      layers: {
        plasmaSphere: {
          visible: data.layers?.plasmaSphere?.visible ?? true,
          config: { ...defaultPlasmaSphere, ...data.layers?.plasmaSphere?.config },
        },
        ghostlySphere: {
          visible: data.layers?.ghostlySphere?.visible ?? true,
          config: { ...defaultGhostlySphere, ...data.layers?.ghostlySphere?.config },
        },
        particleSphere: {
          visible: data.layers?.particleSphere?.visible ?? true,
          config: { ...defaultParticleSphere, ...data.layers?.particleSphere?.config },
        },
      },
      bobbing: { ...defaultBobbing, ...data.bobbing },
    })),
}))
