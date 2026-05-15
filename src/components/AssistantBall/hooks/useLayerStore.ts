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
}

export interface GhostlySphereConfig {
  ringCount: number
  diameter: number
  spinDuration: number
  ringDuration: number
  delayStep: number
  opacityStep: number
  borderWidth: number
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

interface LayerStore {
  layers: LayerData
  toggleLayer: (name: keyof LayerData) => void
  updateConfig: <K extends keyof LayerData>(
    layer: K,
    patch: Partial<LayerData[K]['config']>
  ) => void
  importLayers: (data: LayerData) => void
}

const defaultPlasmaSphere: PlasmaSphereConfig = {
  diameter: 100,
  timeScale: 1.2,
  rotationSpeedX: 0.002,
  rotationSpeedY: 0.005,
  plasmaScale: 0.2,
  plasmaBrightness: 1.31,
  voidThreshold: 0.09,
  colorDeep: '#001433',
  colorMid: '#0084ff',
  colorBright: '#00ffe1',
  shellColor: '#0066ff',
  shellOpacity: 0.41,
}

const defaultGhostlySphere: GhostlySphereConfig = {
  ringCount: 45,
  diameter: 68,
  spinDuration: 7,
  ringDuration: 7.2,
  delayStep: 0.04,
  opacityStep: 0.015,
  borderWidth: 2,
}

const defaultParticleSphere: ParticleSphereConfig = {
  scale: 1.15,
  particleCount: 12000,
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
  colorOverride: '',
  repelRadius: 3.0,
  repelStrength: 1.2,
  dampening: 0.88,
  returnStiffness: 0.06,
  noiseAmount: 0.4,
}

export const useLayerStore = create<LayerStore>((set) => ({
  layers: {
    plasmaSphere: { visible: true, config: defaultPlasmaSphere },
    ghostlySphere: { visible: true, config: defaultGhostlySphere },
    particleSphere: { visible: true, config: defaultParticleSphere },
  },
  toggleLayer: (name) =>
    set((s) => ({
      layers: {
        ...s.layers,
        [name]: { ...s.layers[name], visible: !s.layers[name].visible },
      },
    })),
  updateConfig: (layer, patch) =>
    set((s) => ({
      layers: {
        ...s.layers,
        [layer]: {
          ...s.layers[layer],
          config: { ...s.layers[layer].config, ...patch },
        },
      },
    })),
  importLayers: (data) =>
    set(() => ({
      layers: {
        plasmaSphere: {
          visible: data.plasmaSphere?.visible ?? true,
          config: { ...defaultPlasmaSphere, ...data.plasmaSphere?.config },
        },
        ghostlySphere: {
          visible: data.ghostlySphere?.visible ?? true,
          config: { ...defaultGhostlySphere, ...data.ghostlySphere?.config },
        },
        particleSphere: {
          visible: data.particleSphere?.visible ?? true,
          config: { ...defaultParticleSphere, ...data.particleSphere?.config },
        },
      },
    })),
}))
