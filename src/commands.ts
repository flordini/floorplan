import { bounds, center, corners, rotate, round, type Box, type Point } from './geometry'
import { editShapes, editable, shapeBounds, uid, type Project, type Shape } from './project'

export function moveShapes(project: Project, ids: string[], delta: Point) {
  return editShapes(project, ids, s => ({ ...s, x: round(s.x + delta.x), y: round(s.y + delta.y) }))
}
export function cloneShapes(shapes: Shape[], delta: Point) {
  const groups = new Map<string, string>()
  return shapes.map(shape => {
    if (shape.group && !groups.has(shape.group)) groups.set(shape.group, uid())
    return { ...shape, id: uid(), group: shape.group ? groups.get(shape.group) : undefined,
      locked: false, x: round(shape.x + delta.x), y: round(shape.y + delta.y) }
  })
}
export const selectionBounds = (shapes: Shape[]): Box => bounds(shapes.flatMap(s => corners(shapeBounds(s))))
export type Arrange = 'left' | 'right' | 'top' | 'bottom' | 'horizontal' | 'vertical'
export function arrange(project: Project, shapes: Shape[], action: Arrange) {
  const box = selectionBounds(shapes)
  const offsets = new Map<string, Point>()
  if (action === 'horizontal' || action === 'vertical') {
    const axis = action === 'horizontal' ? 'x' : 'y'
    const size = axis === 'x' ? 'w' : 'h'
    const ordered = shapes.map(shape => ({ id: shape.id, box: shapeBounds(shape) }))
      .sort((a, b) => a.box[axis] - b.box[axis])
    const span = ordered.at(-1)!.box[axis] + ordered.at(-1)!.box[size] - ordered[0].box[axis]
    const occupied = ordered.reduce((total, item) => total + item.box[size], 0)
    const gap = (span - occupied) / (ordered.length - 1)
    let cursor = ordered[0].box[axis]
    for (const item of ordered) {
      offsets.set(item.id, { x: 0, y: 0, [axis]: cursor - item.box[axis] })
      cursor += item.box[size] + gap
    }
  } else {
    for (const shape of shapes) {
      const b = shapeBounds(shape)
      const x = action === 'left' ? box.x - b.x : action === 'right' ? box.x + box.w - b.x - b.w : 0
      const y = action === 'top' ? box.y - b.y : action === 'bottom' ? box.y + box.h - b.y - b.h : 0
      offsets.set(shape.id, { x, y })
    }
  }
  return editShapes(project, shapes.map(s => s.id), s => {
    const delta = offsets.get(s.id)!
    return { ...s, x: round(s.x + delta.x), y: round(s.y + delta.y) }
  })
}
export const resizeHandles = ['nw', 'ne', 'se', 'sw'] as const
export type Handle = typeof resizeHandles[number]

export function resizeShape(s: Shape, handle: Handle, delta: Point, proportional: boolean) {
  const local = rotate(delta, { x: 0, y: 0 }, -s.rotation)
  const west = handle.endsWith('w'), north = handle.startsWith('n')
  let w = Math.max(0.1, s.w + local.x * (west ? -1 : 1))
  let h = Math.max(0.1, s.h + local.y * (north ? -1 : 1))
  if (proportional && s.w > 0 && s.h > 0) {
    const scale = Math.max(w / s.w, h / s.h)
    w = s.w * scale; h = s.h * scale
  }
  const displacement = rotate({ x: (w - s.w) / 2 * (west ? -1 : 1),
    y: (h - s.h) / 2 * (north ? -1 : 1) }, { x: 0, y: 0 }, s.rotation)
  const pivot = center(s)
  return { ...s, x: round(pivot.x + displacement.x - w / 2), y: round(pivot.y + displacement.y - h / 2),
    w: round(w), h: round(h), ...(s.kind === 'text' ? { fontSize: round((s.fontSize ?? 8) * h / s.h) } : {}) }
}
export function changeZ(project: Project, ids: string[], front: boolean): Project {
  return { ...project, layers: project.layers.map(layer => {
    if (!editable(layer)) return layer
    const selected = layer.objects.filter(s => ids.includes(s.id) && !s.locked)
    if (!selected.length) return layer
    const rest = layer.objects.filter(s => !selected.includes(s))
    return { ...layer, objects: front ? [...rest, ...selected] : [...selected, ...rest] }
  }) }
}
