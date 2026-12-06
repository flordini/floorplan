import { describe, expect, it } from 'vitest'
import { resizeShape } from '../src/commands'
import { bathroomExample } from '../src/example'
import { center, corners, polygonArea, rotate, strokeCells } from '../src/geometry'
import { blankProject, extractPaint, newShape, paintAt, parseProject, record, redo, startHistory, undo } from '../src/project'

describe('centimeter geometry', () => {
  it('keeps a rotated object’s opposite corner fixed during resize', () => {
    const original = newShape('rectangle', { x: 12, y: 18, w: 73.5, h: 42 }, {}, { rotation: 30 })
    const resized = resizeShape(original, 'se', { x: 24, y: 19 }, false)
    const anchor = (shape: typeof original) => rotate(corners(shape)[0], center(shape), shape.rotation)
    expect(anchor(resized).x).toBeCloseTo(anchor(original).x, 3)
    expect(anchor(resized).y).toBeCloseTo(anchor(original).y, 3)
  })
  it('resizes along a rotated edge normal and snaps only along that axis', () => {
    const original = newShape('rectangle', { x: 12, y: 18, w: 73.5, h: 42 }, {}, { rotation: 30 })
    const toWorld = (x: number, y: number) => rotate({ x, y }, { x: 0, y: 0 }, original.rotation)
    const resized = resizeShape(original, 'e', toWorld(11, 38), true, 2.5)
    const left = (shape: typeof original) => rotate({ x: shape.x, y: shape.y + shape.h / 2 }, center(shape), shape.rotation)
    expect(resized.w).toBe(83.5)
    expect(resized.h).toBe(original.h)
    expect(left(resized).x).toBeCloseTo(left(original).x, 3)
    expect(left(resized).y).toBeCloseTo(left(original).y, 3)
    expect(resizeShape(original, 'e', toWorld(0, 38), false)).toBe(original)
  })
  it('calculates fractional polygon area and fills the cells between pointer events', () => {
    expect(polygonArea([{ x: 0, y: 0 }, { x: 73.5, y: 0 }, { x: 0, y: 42 }])).toBe(1543.5)
    expect(strokeCells({ x: -5, y: 5 }, { x: 45, y: 5 }, 10).map(c => c.x)).toEqual([-10, 0, 10, 20, 30, 40])
  })
})

describe('project transactions', () => {
  it('splits overlapping paint at its actual physical bounds', () => {
    const style = { fill: '#123456', border: 'none', borderWidth: 0 }
    const original = paintAt([], { x: 0, y: 0, w: 20, h: 20 }, style)
    const erased = paintAt(original, { x: 5, y: 5, w: 5, h: 5 })
    expect(erased.reduce((area, p) => area + p.w * p.h, 0)).toBe(375)
    expect(extractPaint(erased, { x: 5, y: 5, w: 5, h: 5 })).toEqual([])
    expect(original).toHaveLength(1)
  })
  it('changes the grid as one undoable setting without changing existing layers', () => {
    const original = bathroomExample()
    const next = record(startHistory(original), { ...original, grid: 5 })
    expect(next.present.layers).toBe(original.layers)
    expect(undo(next).present).toBe(original)
    expect(redo(undo(next)).present).toBe(next.present)
  })
  it('round-trips the complete example and rejects unsupported or malformed files', () => {
    const sample = bathroomExample()
    expect(parseProject(JSON.stringify(sample))).toEqual(sample)
    expect(() => parseProject(JSON.stringify({ ...sample, version: 2 }))).toThrow('unsupported')
    expect(() => parseProject(JSON.stringify({ ...sample, snap: 0 }))).toThrow('invalid')
    const bad = blankProject()
    bad.layers[0].objects.push(newShape('image', { x: 0, y: 0, h: 42, w: 73.5 }, {}, { src: 'https://example.com/remote.png' }))
    expect(() => parseProject(JSON.stringify(bad))).toThrow('invalid')
  })
})
