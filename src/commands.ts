import { bounds, corners, rotate, round, snap, type Box, type Point } from './geometry'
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
export const resizeHandles = {
  nw: { x: -1, y: -1 }, n: { x: 0, y: -1 }, ne: { x: 1, y: -1 }, e: { x: 1, y: 0 },
  se: { x: 1, y: 1 }, s: { x: 0, y: 1 }, sw: { x: -1, y: 1 }, w: { x: -1, y: 0 },
} as const
export type Handle = keyof typeof resizeHandles

export function resizeShape(s: Shape, handle: Handle, delta: Point, proportional: boolean, increment?: number) {
  const direction = resizeHandles[handle]
  const edge = !direction.x || !direction.y
  const origin = { x: 0, y: 0 }
  const drag = increment && !edge ? { x: snap(delta.x, increment), y: snap(delta.y, increment) } : delta
  const local = rotate(drag, origin, -s.rotation)
  const xDrag = edge && increment ? snap(local.x, increment) : round(local.x)
  const yDrag = edge && increment ? snap(local.y, increment) : round(local.y)
  if ((!direction.x || !xDrag) && (!direction.y || !yDrag)) return s

  let w = direction.x ? Math.max(0.1, s.w + xDrag * direction.x) : s.w
  let h = direction.y ? Math.max(0.1, s.h + yDrag * direction.y) : s.h
  if (!edge && proportional && s.w > 0 && s.h > 0) {
    const scale = Math.max(w / s.w, h / s.h)
    w = s.w * scale
    h = s.h * scale
  }
  if (w !== s.w) w = round(w)
  if (h !== s.h) h = round(h)
  if (w === s.w && h === s.h) return s

  const halfWidthChange = (w - s.w) / 2
  const halfHeightChange = (h - s.h) / 2
  const displacement = rotate({ x: halfWidthChange * direction.x, y: halfHeightChange * direction.y }, origin, s.rotation)
  const xShift = displacement.x - halfWidthChange
  const yShift = displacement.y - halfHeightChange
  return {
    ...s, w, h,
    x: round(xShift) ? round(s.x + xShift) : s.x,
    y: round(yShift) ? round(s.y + yShift) : s.y,
    ...(s.kind === 'text' && s.h > 0 && h !== s.h ? { fontSize: round((s.fontSize ?? 8) * h / s.h) } : {}),
  }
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
