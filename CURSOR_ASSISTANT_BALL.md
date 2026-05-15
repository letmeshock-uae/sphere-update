# Assistant Ball — Cursor Instruction
> Model: **claude-opus-4-5** · Stack: **Next.js 14 App Router + React Three Fiber + Vite-compatible canvas**

---

## 🎯 Цель

Собрать единую интерактивную сцену «шар-ассистент» из трёх независимых визуальных слоёв, размещённых на одном `<canvas>`-стеке. Все слои рендерятся поверх друг друга через абсолютное позиционирование. Каждый слой инкапсулирует свои настройки в отдельном конфиг-объекте. Каждый слой можно скрыть/показать через UI-панель.

---

## 📐 Архитектура слоёв

```
┌─────────────────────────────────────────────────────┐
│  Layer 3 — Glass Shell (R3F + shaders)  z-index: 3  │  ← чуть БОЛЬШЕ
│  ┌─────────────────────────────────────────────┐    │
│  │  Layer 2 — Energy Rings (Canvas 2D)  z:2    │    │  ← равен Layer 1
│  │  ┌───────────────────────────────────┐      │    │
│  │  │  Layer 1 — Dot Sphere (Three.js)  │      │    │
│  │  │  z-index: 1                       │      │    │
│  │  └───────────────────────────────────┘      │    │
│  └─────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

---

## 🗂 Структура проекта

```
src/
├── app/
│   └── page.tsx                  # root page
├── components/
│   └── AssistantBall/
│       ├── index.tsx             # orchestrator — монтирует все слои
│       ├── ControlPanel.tsx      # UI переключатели + слайдеры
│       │
│       ├── layers/
│       │   ├── DotSphere/
│       │   │   ├── index.tsx     # Layer 1 — Three.js точечный шар
│       │   │   └── config.ts     # настройки Layer 1
│       │   ├── EnergyRings/
│       │   │   ├── index.tsx     # Layer 2 — Canvas 2D оболочка
│       │   │   └── config.ts     # настройки Layer 2
│       │   └── GlassShell/
│       │       ├── index.tsx     # Layer 3 — R3F шейдерный шар
│       │       ├── shaders/
│       │       │   ├── vertex.glsl
│       │       │   └── fragment.glsl
│       │       └── config.ts     # настройки Layer 3
│       │
│       └── hooks/
│           └── useLayerStore.ts  # Zustand — visibility + configs
```

---

## 📦 Зависимости

```bash
npm install three @react-three/fiber @react-three/drei zustand
npm install -D @types/three
```

> **Не используй** `@react-three/rapier` — физика из оригинального репо нам не нужна, только шейдеры и геометрия стеклянного шара.

---

## 🔧 Шаг 1 — Store (Zustand)

Файл: `hooks/useLayerStore.ts`

```typescript
import { create } from 'zustand'

export interface DotSphereConfig {
  radius: number          // default: 120
  dotCount: number        // default: 2000
  dotSize: number         // default: 2
  rotationSpeed: number   // default: 0.003
  colorPrimary: string    // default: '#4fc3f7'
  colorSecondary: string  // default: '#0d47a1'
  pulseAmplitude: number  // default: 0.08
  pulseSpeed: number      // default: 1.2
}

export interface EnergyRingsConfig {
  ringCount: number       // default: 4
  baseOpacity: number     // default: 0.35
  glowSize: number        // default: 18
  rotationSpeed: number   // default: 0.6
  colorGlow: string       // default: '#81d4fa'
  colorRing: string       // default: '#29b6f6'
  dashLength: number      // default: 12
  gapLength: number       // default: 8
}

export interface GlassShellConfig {
  scale: number           // default: 1.28  ← больше Layer 1
  ior: number             // default: 1.5   (index of refraction)
  roughness: number       // default: 0.05
  metalness: number       // default: 0.1
  envMapIntensity: number // default: 2.0
  transmission: number    // default: 0.95
  thickness: number       // default: 0.4
  dispersion: number      // default: 0.08
  fresnelBias: number     // default: 0.02
  fresnelScale: number    // default: 1.0
  fresnelPower: number    // default: 2.0
}

interface LayerStore {
  layers: {
    dotSphere: { visible: boolean; config: DotSphereConfig }
    energyRings: { visible: boolean; config: EnergyRingsConfig }
    glassShell: { visible: boolean; config: GlassShellConfig }
  }
  toggleLayer: (name: keyof LayerStore['layers']) => void
  updateConfig: <K extends keyof LayerStore['layers']>(
    layer: K,
    patch: Partial<LayerStore['layers'][K]['config']>
  ) => void
}

export const useLayerStore = create<LayerStore>((set) => ({
  layers: {
    dotSphere:  { visible: true, config: { /* defaults */ } as DotSphereConfig },
    energyRings:{ visible: true, config: { /* defaults */ } as EnergyRingsConfig },
    glassShell: { visible: true, config: { /* defaults */ } as GlassShellConfig },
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
}))
```

---

## 🔵 Шаг 2 — Layer 1: DotSphere (Three.js vanilla)

Файл: `layers/DotSphere/index.tsx`

Реализация на базе [codepen.io/sabosugi/pen/jErWrMe](https://codepen.io/sabosugi/pen/jErWrMe).

**Требования к реализации:**

```typescript
// Монтируется на <canvas> через useEffect + useRef
// Three.js создаёт отдельный WebGLRenderer с alpha: true, antialias: true
// Геометрия: THREE.BufferGeometry с вершинами, равномерно распределёнными
//   по сфере через Фибоначчи-спираль (golden angle distribution)
// Материал: THREE.PointsMaterial с vertexColors: true
// Анимация: requestAnimationFrame, шар вращается по Y
// Пульсация: Math.sin(time * pulseSpeed) * pulseAmplitude изменяет scale
// Цвет: градиент от colorPrimary (top) до colorSecondary (bottom)
//   вычисляется через нормализованную Y-координату каждой вершины
// При изменении config — пересоздаёт геометрию через useMemo
// При unmount — очищает renderer.dispose()
```

**Ключевые параметры (берутся из store):**
- `radius` → радиус сферы в пикселях (размер canvas = radius * 2 + padding)
- `dotCount`, `dotSize`, `rotationSpeed`, `pulseAmplitude`, `pulseSpeed`
- `colorPrimary`, `colorSecondary`

---

## 🌀 Шаг 3 — Layer 2: EnergyRings (Canvas 2D)

Файл: `layers/EnergyRings/index.tsx`

Реализация на базе [codepen.io/kowlor/pen/NqVozL](https://codepen.io/kowlor/pen/NqVozL).

**Требования к реализации:**

```typescript
// Монтируется на <canvas> поверх Layer 1 через абсолютное позиционирование
// Размер canvas = ИДЕНТИЧЕН Layer 1 (одинаковый width/height из shared константы BALL_SIZE)
// Рендер через requestAnimationFrame + ctx.clearRect каждый кадр
// ringCount колец, каждое кольцо:
//   - эллипс вокруг центра с разным наклоном (i * Math.PI / ringCount)
//   - rotationAngle += rotationSpeed * dt — каждое кольцо вращается
//   - пунктирная линия: ctx.setLineDash([dashLength, gapLength])
//   - свечение: ctx.shadowBlur = glowSize, ctx.shadowColor = colorGlow
//   - прозрачность пульсирует: Math.abs(Math.sin(time + i)) * baseOpacity
// Кольца синхронизированы с пульсацией Layer 1 через shared zustand state
//   (можно передать через props или читать напрямую из store)
```

**Важно:** canvas Layer 2 должен быть `pointer-events: none` чтобы не блокировать события мыши.

---

## 💎 Шаг 4 — Layer 3: GlassShell (React Three Fiber)

Файл: `layers/GlassShell/index.tsx`

Реализация шейдеров на базе [r3f-rapier-ball-of-glass](https://github.com/antonbobrov/r3f-rapier-ball-of-glass).

**Требования к реализации:**

```typescript
// R3F Canvas с alpha: true, style={{ position: 'absolute', pointerEvents: 'none' }}
// Размер: BALL_SIZE * config.scale (т.е. чуть больше Layer 1 и 2)
// Центрирован абсолютно поверх других слоёв через CSS transform: translate(-50%, -50%)
//
// Mesh: THREE.SphereGeometry(1, 64, 64)
// ShaderMaterial с:
//   - uniforms: uTime, uIor, uRoughness, uTransmission, uThickness,
//               uDispersion, uFresnelBias, uFresnelScale, uFresnelPower,
//               uEnvMap (CubeCamera или HDR environment)
//   - transparent: true, depthWrite: false, side: THREE.FrontSide
//
// Vertex shader (vertex.glsl):
//   - стандартный + vNormal, vPosition, vViewDirection
//
// Fragment shader (fragment.glsl):
//   - Fresnel эффект: F = fresnelBias + fresnelScale * pow(1.0 - dot(N, V), fresnelPower)
//   - Хроматическая аберрация: отдельные refract() для R, G, B каналов
//     с offset ±dispersion
//   - Transmission: смешивание prefiltered env с refraction color
//   - Финальный цвет: mix(refractColor, reflectColor, fresnel)
//   - Тонкий rim: добавляет голубоватое свечение по краю
//
// Environment: используй <Environment preset="studio" /> из @react-three/drei
// Rotation: useFrame((state) => { mesh.current.rotation.y = state.clock.elapsedTime * 0.1 })
```

**Фрагмент vertex.glsl:**

```glsl
varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewDirection;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
  vViewDirection = normalize(cameraPosition - vPosition);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
```

**Фрагмент fragment.glsl (скелет):**

```glsl
uniform float uTime;
uniform float uIor;
uniform float uTransmission;
uniform float uDispersion;
uniform float uFresnelBias;
uniform float uFresnelScale;
uniform float uFresnelPower;
uniform samplerCube uEnvMap;

varying vec3 vNormal;
varying vec3 vViewDirection;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDirection);

  // Fresnel
  float fresnel = uFresnelBias + uFresnelScale * pow(1.0 - dot(N, V), uFresnelPower);
  fresnel = clamp(fresnel, 0.0, 1.0);

  // Chromatic aberration refraction
  vec3 refractR = refract(-V, N, 1.0 / (uIor + uDispersion));
  vec3 refractG = refract(-V, N, 1.0 / uIor);
  vec3 refractB = refract(-V, N, 1.0 / (uIor - uDispersion));

  float r = textureCube(uEnvMap, refractR).r;
  float g = textureCube(uEnvMap, refractG).g;
  float b = textureCube(uEnvMap, refractB).b;
  vec3 refractColor = vec3(r, g, b);

  // Reflection
  vec3 reflectDir = reflect(-V, N);
  vec3 reflectColor = textureCube(uEnvMap, reflectDir).rgb;

  // Mix
  vec3 color = mix(refractColor, reflectColor, fresnel) * uTransmission;

  // Rim glow
  float rim = 1.0 - dot(N, V);
  color += vec3(0.3, 0.6, 1.0) * pow(rim, 3.0) * 0.4;

  gl_FragColor = vec4(color, 0.15 + fresnel * 0.6);
}
```

---

## 🖥 Шаг 5 — Orchestrator

Файл: `components/AssistantBall/index.tsx`

```typescript
// Общая константа размера шара
export const BALL_SIZE = 280 // px — базовый диаметр Layer 1 и Layer 2

// Компонент:
// <div style={{ position: 'relative', width: BALL_SIZE, height: BALL_SIZE }}>
//   {layers.dotSphere.visible  && <DotSphere  size={BALL_SIZE} config={...} />}
//   {layers.energyRings.visible && <EnergyRings size={BALL_SIZE} config={...} />}
//   {layers.glassShell.visible  && <GlassShell  size={BALL_SIZE * config.scale} config={...} />}
// </div>
// <ControlPanel />
```

**Размещение GlassShell:** поскольку он чуть больше, его `<div>` позиционируется абсолютно с отрицательным отступом:

```typescript
const shellSize = BALL_SIZE * glassConfig.scale
const offset = (shellSize - BALL_SIZE) / 2

// style={{ position: 'absolute', top: -offset, left: -offset, pointerEvents: 'none' }}
```

---

## 🎛 Шаг 6 — ControlPanel

Файл: `ControlPanel.tsx`

```typescript
// Floating панель (position: fixed, bottom-right corner)
// Три секции, каждая схлопывается:
//
// [ ● ] Layer 1 · Dot Sphere              [toggle]
//     radius ────●──────  120
//     dots   ──────●────  2000
//     speed  ────●──────  0.003
//     pulse  ──────●────  0.08
//     [colorPrimary] [colorSecondary]
//
// [ ● ] Layer 2 · Energy Rings            [toggle]
//     rings  ────●──────  4
//     opacity────●──────  0.35
//     speed  ──────●────  0.6
//     glow   ────●──────  18
//     [colorGlow] [colorRing]
//
// [ ● ] Layer 3 · Glass Shell             [toggle]
//     scale  ────●──────  1.28
//     IOR    ──────●────  1.5
//     transmission──●──  0.95
//     dispersion ─●────  0.08
//     fresnel power──●─  2.0
//
// Стиль: тёмный glass-morphism, backdrop-filter blur
// Все слайдеры вызывают updateConfig() из store
// Toggle кнопки вызывают toggleLayer() из store
```

---

## ⚙️ Шаг 7 — Интеграция и синхронизация

**Пульс-шина:** Layer 1 вычисляет `pulseValue = Math.sin(time * config.pulseSpeed) * config.pulseAmplitude` и **пишет** его в Zustand. Layer 2 **читает** это значение и умножает свою opacity на `(1 + pulseValue)` — так кольца пульсируют в такт с точками шара.

```typescript
// В DotSphere useFrame/useEffect:
const setPulse = useLayerStore((s) => s.setPulse) // добавить в store
setPulse(Math.sin(elapsedTime * config.pulseSpeed) * config.pulseAmplitude)

// В EnergyRings:
const pulse = useLayerStore((s) => s.pulse)
// opacity = baseOpacity * (1 + pulse)
```

**Размер:** `BALL_SIZE` — единственная константа. Менять только её, Layer 2 подхватит автоматически. Layer 3 всегда = `BALL_SIZE * glassConfig.scale`.

**Z-index стек:**
```css
.layer-dot-sphere   { z-index: 1; position: absolute; }
.layer-energy-rings { z-index: 2; position: absolute; pointer-events: none; }
.layer-glass-shell  { z-index: 3; position: absolute; pointer-events: none; }
```

---

## 🚫 Антипаттерны — не делай так

| ❌ Плохо | ✅ Правильно |
|---|---|
| Три отдельных `requestAnimationFrame` без синхронизации | Один RAF loop в orchestrator, передаёт `timestamp` через context |
| Хардкод размеров в каждом слое | Единая константа `BALL_SIZE` |
| `useEffect` без cleanup в Three.js слоях | Всегда `renderer.dispose()`, `geometry.dispose()`, `material.dispose()` |
| Смешивать R3F Canvas и vanilla Three.js на одном canvas | Разные canvas элементы, абсолютно позиционированные |
| Импортировать всё из `three` | Именованные импорты: `import { WebGLRenderer, ... } from 'three'` |

---

## ✅ Acceptance Criteria

- [ ] Все три слоя видны одновременно и визуально компонуются корректно
- [ ] Layer 3 (стекло) визуально «обволакивает» Layer 1 и 2 — чуть крупнее
- [ ] Каждый слой можно отключить — остальные продолжают работать
- [ ] Слайдеры в панели изменяют параметры в реальном времени без перезагрузки
- [ ] Кольца Layer 2 пульсируют синхронно с шаром Layer 1
- [ ] Нет утечек памяти при toggle слоёв (проверить в DevTools → Memory)
- [ ] FPS не падает ниже 55 на средней машине

---

## 🚀 Запуск

```bash
npm run dev
# открыть http://localhost:3000
```
