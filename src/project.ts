import { bounds, center, corners, intersection, rotate, round, subtract, type Box, type Point } from './geometry'
import { doorSwingPoints, prefabDefaults, prefabLabel, validPrefab, type PrefabSettings, type PrefabKey } from './prefab-model'

export const grids = [1, 5, 10, 20, 50] as const
export const kinds = ['rectangle', 'ellipse', 'line', 'polygon', 'wall', 'text', 'measure', 'image', 'prefab'] as const
export type Kind = typeof kinds[number]
export type Style = { fill: string; stroke: string; strokeWidth: number; opacity: number }
export type Shape = Box & Style & {
  id: string; kind: Kind; name: string; rotation: number; locked: boolean
  points?: Point[]; text?: string; fontSize?: number; src?: string; group?: string; prefab?: PrefabSettings
}
export type Paint = Box & { fill: string; border: string; borderWidth: number }
export type Layer = {
  id: string; name: string; visible: boolean; locked: boolean; opacity: number
  objects: Shape[]; paint: Paint[]
}
export type Project = {
  version: 1; name: string; grid: number; snap: number; showGrid: boolean; snapping: boolean
  layers: Layer[]
}
export type History = { past: Project[]; present: Project; future: Project[] }

export const uid = (): string => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
export const defaultStyle: Style = { fill: '#d7e5dc', stroke: '#3f5149', strokeWidth: 1, opacity: 1 }
export const shapeNames: Record<Kind, string> = {
  rectangle: 'Rectangle', ellipse: 'Ellipse', line: 'Line', polygon: 'Polygon',
  wall: 'Wall', text: 'Text label', measure: 'Dimension', image: 'Reference image', prefab: 'Prefab',
}
export const newShape = (kind: Kind, box: Box, style: Partial<Style> = {}, extra: Partial<Shape> = {}): Shape => ({
  ...box, ...defaultStyle, ...style, id: uid(), kind, name: shapeNames[kind], rotation: 0, locked: false, ...extra,
})
export function newPrefab(type: PrefabKey, origin: Point): Shape {
  const { w, h, fill, settings, strokeWidth } = prefabDefaults(type)
  return newShape('prefab', { ...origin, w, h }, { fill, strokeWidth }, { name: prefabLabel(settings), prefab: settings })
}
export function fromPoints(kind: Kind, points: Point[], style: Partial<Style>, extra?: Partial<Shape>) {
  const box = bounds(points)
  return newShape(kind, box, style, {
    ...extra, points: points.map(p => ({ x: box.w ? (p.x - box.x) / box.w : 0, y: box.h ? (p.y - box.y) / box.h : 0 })),
  })
}
export const defaultWallThickness = 8
export function wallGeometry(a: Point, b: Point, h: number) {
  const dx = b.x - a.x, dy = b.y - a.y
  const w = round(Math.hypot(dx, dy))
  return {
    x: round((a.x + b.x - w) / 2), y: round((a.y + b.y - h) / 2),
    w, h, rotation: round(Math.atan2(dy, dx) * 180 / Math.PI),
  }
}
export function newWall(a: Point, b: Point, thickness: number, style: Partial<Style> = {}, name = 'Wall'): Shape {
  const { rotation, ...footprint } = wallGeometry(a, b, thickness)
  return newShape('wall', footprint, {
    fill: '#37423b', stroke: 'none', strokeWidth: 0, ...style,
  }, { name, rotation })
}
export const localPoints = (shape: Shape): Point[] => (shape.points ?? [{ x: 0, y: 0 }, { x: 1, y: 1 }])
  .map(p => ({ x: shape.x + p.x * shape.w, y: shape.y + p.y * shape.h }))
export const shapeBounds = (shape: Shape) => bounds(corners(shape).map(p => rotate(p, center(shape), shape.rotation)))
export const makeLayer = (name: string, id = uid()): Layer => ({
  id, name, visible: true, locked: false, opacity: 1, objects: [], paint: [],
})
export const blankProject = (name = 'Untitled plan'): Project => ({
  version: 1, name, grid: 10, snap: 10, showGrid: true, snapping: true,
  layers: [
    makeLayer('Reference', 'reference'), makeLayer('Floor surfaces', 'floor'),
    makeLayer('Construction', 'construction'), makeLayer('Furniture and objects', 'furniture'),
    makeLayer('Movement and clearance', 'movement'), makeLayer('Measurements and annotations', 'measurements'),
  ],
})
export const editable = (layer?: Layer) => !!layer?.visible && !layer.locked
export const updateLayer = (project: Project, id: string, update: (layer: Layer) => Layer): Project =>
  ({ ...project, layers: project.layers.map(layer => layer.id === id ? update(layer) : layer) })
export function editShapes(project: Project, ids: string[], update: (shape: Shape) => Shape | null): Project {
  const set = new Set(ids)
  return { ...project, layers: project.layers.map(layer => {
    if (!editable(layer) || !layer.objects.some(s => set.has(s.id) && !s.locked)) return layer
    return { ...layer, objects: layer.objects.flatMap(s => {
      const next = set.has(s.id) && !s.locked ? update(s) : s
      return next ? [next] : []
    }) }
  }) }
}
export const paintAt = (paint: Paint[], box: Box, appearance?: Omit<Paint, keyof Box>): Paint[] => [
  ...paint.flatMap(piece => subtract(piece, box).map(part => ({ ...piece, ...part }))),
  ...(appearance ? [{ ...appearance, ...box }] : []),
]
export const extractPaint = (paint: Paint[], range: Box): Paint[] => paint.flatMap(piece => {
  const part = intersection(piece, range)
  return part ? [{ ...piece, ...part }] : []
})
export const putPaint = (paint: Paint[], pieces: Paint[]) =>
  pieces.reduce((result, piece) => paintAt(result, piece, piece), paint)
export const projectBounds = (project: Project): Box | undefined => {
  const points = project.layers.filter(layer => layer.visible).flatMap(layer => [
    ...layer.paint.flatMap(corners),
    ...layer.objects.flatMap(shape => {
      const box = shape.prefab?.type === 'door'
        ? bounds([...corners(shapeBounds(shape)), ...doorSwingPoints(shape, shape.prefab)])
        : shapeBounds(shape)
      const padding = shape.kind === 'measure' ? 12 : shape.strokeWidth / 2
      return corners({ x: box.x - padding, y: box.y - padding, w: box.w + 2 * padding, h: box.h + 2 * padding })
    }),
  ])
  return points.length ? bounds(points) : undefined
}
export const startHistory = (present: Project): History => ({ past: [], present, future: [] })
export const record = (history: History, present: Project): History => history.present === present ? history :
  { past: [...history.past.slice(-59), history.present], present, future: [] }
export function undo(h: History): History {
  const previous = h.past.at(-1)
  return previous ? { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] } : h
}
export function redo(h: History): History {
  const next = h.future[0]
  return next ? { past: [...h.past, h.present], present: next, future: h.future.slice(1) } : h
}

const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const str = (value: unknown): value is string => typeof value === 'string'
const num = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const positive = (value: unknown): value is number => num(value) && value >= 0
const opacity = (value: unknown) => positive(value) && value <= 1
const flag = (value: unknown) => typeof value === 'boolean'
const color = (value: unknown) => str(value) && /^(none|transparent|#[0-9a-f]{6})$/i.test(value)
const point = (value: unknown) => object(value) && num(value.x) && num(value.y)
const box = (value: Record<string, unknown>) => point(value) && positive(value.w) && positive(value.h)
const imageSource = (value: unknown) => str(value) && /^data:image\/(png|jpeg|webp|gif|bmp);base64,[a-z\d+/=]+$/i.test(value)

export function parseProject(raw: string): Project {
  const value: unknown = JSON.parse(raw)
  if (!object(value) || value.version !== 1) throw Error('This file uses an unsupported project version.')
  const ids = new Set<string>()
  function unique(value: unknown) {
    if (!str(value) || !value || ids.has(value)) return false
    ids.add(value)
    return true
  }
  const validShape = (shape: unknown) => object(shape) && unique(shape.id) && box(shape) &&
    kinds.some(kind => kind === shape.kind) && str(shape.name) && flag(shape.locked) &&
    color(shape.fill) && color(shape.stroke) && positive(shape.strokeWidth) && opacity(shape.opacity) &&
    num(shape.rotation) && (shape.group === undefined || str(shape.group)) &&
    (shape.points === undefined || Array.isArray(shape.points) && shape.points.every(point)) &&
    (!(['line', 'measure', 'polygon'].some(kind => kind === shape.kind) ||
      shape.kind === 'wall' && shape.points !== undefined) ||
      Array.isArray(shape.points) && shape.points.length >= (shape.kind === 'polygon' ? 3 : 2)) &&
    (shape.text === undefined || str(shape.text)) && (shape.fontSize === undefined || positive(shape.fontSize)) &&
    (shape.kind !== 'image' || imageSource(shape.src)) &&
    (shape.kind === 'prefab'
      ? validPrefab(shape.prefab) && positive(shape.w) && shape.w > 0 && positive(shape.h) && shape.h > 0
      : shape.prefab === undefined)
  const validPaint = (paint: unknown) => object(paint) && box(paint) && color(paint.fill) &&
    color(paint.border) && positive(paint.borderWidth)
  const validLayer = (layer: unknown) => object(layer) && unique(layer.id) && str(layer.name) &&
    flag(layer.visible) && flag(layer.locked) && opacity(layer.opacity) &&
    Array.isArray(layer.objects) && layer.objects.every(validShape) &&
    Array.isArray(layer.paint) && layer.paint.every(validPaint)
  if (!str(value.name) || !grids.some(grid => grid === value.grid) || !num(value.snap) || value.snap <= 0 ||
    !flag(value.showGrid) || !flag(value.snapping) || !Array.isArray(value.layers) ||
    !value.layers.length || !value.layers.every(validLayer)) {
    throw Error('The project contains invalid layer, object, paint, or grid data.')
  }
  const project = value as unknown as Project
  return { ...project, layers: project.layers.map(layer => ({
    ...layer, objects: layer.objects.map(shape => {
      if (shape.kind !== 'wall' || shape.points?.length !== 2) return shape
      const [a, b] = localPoints(shape).map(point => rotate(point, center(shape), shape.rotation))
      const wall = { ...shape }
      delete wall.points
      return { ...wall, ...wallGeometry(a, b, shape.strokeWidth), fill: shape.stroke, stroke: 'none', strokeWidth: 0 }
    }),
  })) }
}
