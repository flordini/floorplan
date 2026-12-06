export type Point = { x: number; y: number }
export type Box = Point & { w: number; h: number }

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const round = (value: number) => Math.round(value * 10000) / 10000
export const snap = (value: number, interval: number) => round(Math.round(value / interval) * interval)
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const boxBetween = (a: Point, b: Point): Box => ({
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
})
export function bounds(points: Point[]): Box {
  if (!points.length) return { x: 0, y: 0, w: 0, h: 0 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y)
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}
export const corners = (b: Box): Point[] => [
  { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y },
  { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h },
]
export const center = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
export function rotate(point: Point, pivot: Point, degrees: number): Point {
  const angle = degrees * Math.PI / 180
  const x = point.x - pivot.x, y = point.y - pivot.y
  return { x: pivot.x + x * Math.cos(angle) - y * Math.sin(angle), y: pivot.y + x * Math.sin(angle) + y * Math.cos(angle) }
}
export function intersection(a: Box, b: Box): Box | undefined {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
  const w = Math.min(a.x + a.w, b.x + b.w) - x
  const h = Math.min(a.y + a.h, b.y + b.h) - y
  return w > 0.00001 && h > 0.00001 ? { x, y, w, h } : undefined
}
export function subtract(a: Box, b: Box): Box[] {
  const overlap = intersection(a, b)
  if (!overlap) return [a]
  const { x, y, w, h } = overlap
  return [
    { x: a.x, y: a.y, w: a.w, h: y - a.y },
    { x: a.x, y: y + h, w: a.w, h: a.y + a.h - y - h },
    { x: a.x, y, w: x - a.x, h },
    { x: x + w, y, w: a.x + a.w - x - w, h },
  ].filter(piece => piece.w > 0.00001 && piece.h > 0.00001)
}
export const contains = (outer: Box, inner: Box) => inner.x >= outer.x && inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h
export const cellAt = (p: Point, size: number): Box => ({
  x: Math.floor(p.x / size) * size, y: Math.floor(p.y / size) * size, w: size, h: size,
})
export function cellRange(a: Point, b: Point, size: number): Box {
  const range = boxBetween(cellAt(a, size), cellAt(b, size))
  return { ...range, w: range.w + size, h: range.h + size }
}
export function strokeCells(a: Point, b: Point, size: number): Box[] {
  const first = cellAt(a, size), last = cellAt(b, size)
  let x = first.x / size, y = first.y / size
  const endX = last.x / size, endY = last.y / size
  const dx = Math.abs(endX - x), dy = -Math.abs(endY - y)
  const stepX = Math.sign(endX - x), stepY = Math.sign(endY - y)
  let error = dx + dy
  const result: Box[] = []
  for (let count = 0; count < 4000; count++) {
    result.push({ x: x * size, y: y * size, w: size, h: size })
    if (x === endX && y === endY) break
    const doubled = 2 * error
    if (doubled >= dy) { error += dy; x += stepX }
    if (doubled <= dx) { error += dx; y += stepY }
  }
  return result
}
export function polygonArea(points: Point[]) {
  return Math.abs(points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length]
    return sum + p.x * q.y - p.y * q.x
  }, 0)) / 2
}
const short = (n: number) => String(Math.round(n * 100) / 100)
export const lengthLabel = (cm: number) => Math.abs(cm) >= 100 ? short(cm / 100) + ' m' : short(cm) + ' cm'
export const areaLabel = (cm2: number) => cm2 >= 10000 ? short(cm2 / 10000) + ' m²' : short(cm2) + ' cm²'
