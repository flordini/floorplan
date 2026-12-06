import { describe, expect, it } from 'vitest'
import { distance, rotate, center } from '../src/geometry'
import { doorGeometry, doorSwingPoints, prefabTypes, type DoorSettings } from '../src/prefab-model'
import { blankProject, newPrefab, newShape, parseProject, projectBounds } from '../src/project'

describe('parametric fixtures', () => {
  it('keeps a quarter-circle swing and leaf tied to the current opening width', () => {
    const shape = { ...newPrefab('door', { x: 20, y: 10 }), w: 73.5, rotation: 37 }
    const door: DoorSettings = { type: 'door', hinge: 'right', swing: 'above', angle: 90 }
    const drawn = doorGeometry(shape, door)
    expect(drawn.hinge).toEqual({ x: 93.5, y: 15 })
    expect(drawn.tip).toEqual({ x: 0, y: 73.5 })
    const rotatedHinge = rotate(drawn.hinge, center(shape), shape.rotation)
    for (const point of doorSwingPoints(shape, door)) {
      expect(distance(point, rotatedHinge)).toBeCloseTo(shape.w)
    }
    const project = blankProject()
    project.layers[0].objects.push({ ...shape, prefab: door })
    const box = projectBounds(project)!
    for (const point of doorSwingPoints(shape, door)) {
      expect(point.x).toBeGreaterThanOrEqual(box.x)
      expect(point.y).toBeGreaterThanOrEqual(box.y)
      expect(point.x).toBeLessThanOrEqual(box.x + box.w)
      expect(point.y).toBeLessThanOrEqual(box.y + box.h)
    }
  })

  it('round-trips all prefab types and existing shapes, and rejects invalid settings', () => {
    const project = blankProject()
    const layer = project.layers[0]
    layer.objects.push(newShape('rectangle', { x: 0, y: 0, w: 20, h: 40 }))
    expect(parseProject(JSON.stringify(project))).toEqual(project)
    layer.objects.push(...prefabTypes.map(type => newPrefab(type, { x: 0, y: 0 })))
    expect(parseProject(JSON.stringify(project))).toEqual(project)
    layer.objects[1].prefab = { type: 'door', hinge: 'right', swing: 'above', angle: 181 }
    expect(() => parseProject(JSON.stringify(project))).toThrow('invalid')
  })
})
