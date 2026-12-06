import { fixtures, validFixtureId, type FixtureId } from './fixture-catalog'
import { center, rotate, type Box, type Point } from './geometry'

export const prefabTypes = ['door', 'window', 'vanity', 'shower'] as const
export type PrefabType = typeof prefabTypes[number]
export type PrefabKey = PrefabType | FixtureId
export const prefabNames: Record<PrefabType, string> = {
  door: 'Door', window: 'Window', vanity: 'Vanity', shower: 'Shower',
}
export type DoorSettings = { type: 'door'; hinge: 'left' | 'right'; swing: 'above' | 'below'; angle: number }
export type PrefabSettings = DoorSettings |
  { type: 'window'; panes: number } |
  { type: 'vanity'; basins: 0 | 1 | 2 } |
  { type: 'shower'; drain: 'center' | 'rear'; screen: 'left' | 'right' | 'open' } |
  { type: 'fixture'; fixture: FixtureId }

const defaults: Record<PrefabType, { w: number; h: number; fill: string; settings: PrefabSettings }> = {
  door: { w: 80, h: 10, fill: '#f4eee2', settings: { type: 'door', hinge: 'left', swing: 'below', angle: 90 } },
  window: { w: 100, h: 12, fill: '#c5dce2', settings: { type: 'window', panes: 2 } },
  vanity: { w: 75, h: 45, fill: '#d4e0d7', settings: { type: 'vanity', basins: 1 } },
  shower: { w: 90, h: 90, fill: 'none', settings: { type: 'shower', drain: 'center', screen: 'left' } },
}

export function prefabDefaults(type: PrefabKey) {
  if (validFixtureId(type)) {
    const { w, h, fill } = fixtures[type]
    const settings: PrefabSettings = { type: 'fixture', fixture: type }
    return { w, h, fill, settings, strokeWidth: Math.min(1.1, Math.min(w, h) * 0.032) }
  }
  const { settings, ...style } = defaults[type]
  return { ...style, settings: { ...settings }, strokeWidth: 1 }
}
export const prefabLabel = (settings: PrefabSettings) =>
  settings.type === 'fixture' ? fixtures[settings.fixture].name : prefabNames[settings.type]

const wallFixtures: readonly FixtureId[] = ['sliding-door', 'pocket-door', 'louver-window', 'threshold']
export const isWallPrefab = (settings?: PrefabSettings) =>
  settings?.type === 'door' || settings?.type === 'window' ||
  (settings?.type === 'fixture' && wallFixtures.includes(settings.fixture))

export function validPrefab(value: unknown): value is PrefabSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || !('type' in value)) return false
  const settings = value as Record<string, unknown>
  switch (settings.type) {
    case 'door':
      return (settings.hinge === 'left' || settings.hinge === 'right') &&
        (settings.swing === 'above' || settings.swing === 'below') &&
        typeof settings.angle === 'number' && settings.angle >= 0 && settings.angle <= 180
    case 'window':
      return typeof settings.panes === 'number' && Number.isInteger(settings.panes) && settings.panes >= 1 && settings.panes <= 4
    case 'vanity': return settings.basins === 0 || settings.basins === 1 || settings.basins === 2
    case 'shower':
      return (settings.drain === 'center' || settings.drain === 'rear') &&
        (settings.screen === 'left' || settings.screen === 'right' || settings.screen === 'open')
    case 'fixture': return validFixtureId(settings.fixture)
    default: return false
  }
}

export function doorGeometry(box: Box, settings: DoorSettings) {
  const hand = settings.hinge === 'left' ? 1 : -1
  const side = settings.swing === 'below' ? 1 : -1
  const hinge = { x: hand === 1 ? box.x : box.x + box.w, y: box.y + box.h / 2 }
  const radians = settings.angle * Math.PI / 180
  const tip = {
    x: settings.angle === 90 ? 0 : box.w * Math.cos(radians),
    y: settings.angle % 180 === 0 ? 0 : box.w * Math.sin(radians),
  }
  return { hand, side, hinge, tip }
}

// Cardinal extrema keep the complete circular swing inside fit and export bounds.
export function doorSwingPoints(shape: Box & { rotation: number }, settings: DoorSettings): Point[] {
  const { hand, side, hinge, tip } = doorGeometry(shape, settings)
  const transform = (p: Point) => rotate({ x: hinge.x + hand * p.x, y: hinge.y + side * p.y }, center(shape), shape.rotation)
  const points = [transform({ x: shape.w, y: 0 }), transform(tip)]
  const pivot = transform({ x: 0, y: 0 })
  const start = (shape.rotation + (hand === -1 ? 180 : 0)) % 360
  const cardinal = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }]
  cardinal.forEach((unit, i) => {
    const delta = (((i * 90 - start) * hand * side) % 360 + 360) % 360
    if (delta <= settings.angle) points.push({ x: pivot.x + unit.x * shape.w, y: pivot.y + unit.y * shape.w })
  })
  return points
}
