import { blankProject, fromPoints, newPrefab, newShape, type Layer, type Shape, type Style } from './project'
import type { Point } from './geometry'

export function bathroomExample() {
  const project = blankProject('Bathroom renovation')
  const lookup = new Map(project.layers.map(layer => [layer.id, layer]))
  const layer = (id: string) => lookup.get(id) as Layer
  const furniture = layer('furniture').objects
  const construction = layer('construction').objects
  const annotations = layer('measurements').objects
  const movement = layer('movement').objects
  const fixture: Partial<Style> = { fill: '#eaf0e9', stroke: '#4e6358', strokeWidth: 1 }
  function rect(name: string, x: number, y: number, w: number, h: number, style = fixture) {
    return newShape('rectangle', { x, y, w, h }, style, { name })
  }
  function ellipse(name: string, x: number, y: number, w: number, h: number, style = fixture) {
    return newShape('ellipse', { x, y, w, h }, style, { name })
  }
  function line(name: string, points: Point[], style: Partial<Style>, kind: Shape['kind'] = 'line') {
    return fromPoints(kind, points, { fill: 'none', ...style }, { name })
  }
  for (let y = 0; y < 260; y += 20) {
    for (let x = 0; x < 250; x += 20) {
      const shower = x < 100 && y < 100
      const alternating = (x + y) % 40 === 0
      layer('floor').paint.push({
        x, y, w: Math.min(20, 250 - x), h: 20, border: shower ? '#a6baab' : '#d4c5af',
        borderWidth: 0.4, fill: shower ? (alternating ? '#c8d9cc' : '#d2e0d4') :
          (alternating ? '#eee4d3' : '#e9deca'),
      })
    }
  }
  for (const [name, a, b] of [
    ['North wall', { x: -4, y: -4 }, { x: 254, y: -4 }],
    ['West wall', { x: -4, y: 0 }, { x: -4, y: 260 }],
    ['East wall', { x: 254, y: 0 }, { x: 254, y: 260 }],
    ['South wall, west', { x: -4, y: 264 }, { x: 154, y: 264 }],
    ['South wall, east', { x: 230, y: 264 }, { x: 254, y: 264 }],
  ] as const) construction.push(line(name, [a, b], { stroke: '#37423b', strokeWidth: 8 }, 'wall'))
  construction.push({
    ...newPrefab('door', { x: 154, y: 260 }), w: 76, h: 8,
    stroke: '#6a5844', strokeWidth: 1.2, prefab: { type: 'door', hinge: 'right', swing: 'above', angle: 90 },
  })
  furniture.push(
    { ...newPrefab('shower', { x: 4, y: 4 }), w: 96, h: 96, stroke: '#647e6e' },
    { ...newPrefab('vanity', { x: 172.5, y: 12 }), w: 73.5, h: 42, stroke: '#607b6b' },
    rect('Toilet cistern', 207, 100, 39, 18, fixture),
    ellipse('Toilet', 208, 113, 37, 55, { fill: '#f3f4eb', stroke: '#526859', strokeWidth: 1 }),
    ellipse('Toilet bowl', 215, 124, 23, 32, { fill: '#dce6dc', stroke: '#81958a', strokeWidth: 0.7 }),
    rect('Tall storage', 4, 175, 43, 71, { fill: '#d1b895', stroke: '#7c654c', strokeWidth: 1 }),
    line('Storage divider', [{ x: 4, y: 211 }, { x: 47, y: 211 }], { stroke: '#937c61', strokeWidth: 0.7 }),
  )
  movement.push(line('Movement path', [
    { x: 192, y: 251 }, { x: 184, y: 222 }, { x: 150, y: 191 }, { x: 121, y: 156 }, { x: 80, y: 111 },
  ], { stroke: '#619280', strokeWidth: 2.1, opacity: 0.84 }))
  movement.push(fromPoints('polygon', [{ x: 77, y: 108 }, { x: 88, y: 112 }, { x: 81, y: 119 }],
    { fill: '#619280', stroke: 'none' }, { name: 'Path arrow' }))
  const dim = { stroke: '#84603b', strokeWidth: 0.65 }
  annotations.push(
    line('Room width', [{ x: 0, y: -19 }, { x: 250, y: -19 }], dim, 'measure'),
    line('Room depth', [{ x: -21, y: 0 }, { x: -21, y: 260 }], dim, 'measure'),
    line('Vanity clearance', [{ x: 100, y: 85 }, { x: 172.5, y: 85 }], dim, 'measure'),
    line('Storage clearance', [{ x: 47, y: 213 }, { x: 150, y: 213 }], dim, 'measure'),
  )
  for (const [text, x, y, w] of [
    ['SHOWER', 20, 71, 54], ['VANITY', 190, 56, 39], ['STORAGE', 6, 248, 43], ['ENTRY', 175, 271, 36],
  ] as const) annotations.push(newShape('text', { x, y, w, h: 7 },
    { fill: '#344a3f', stroke: 'none' }, { name: text, text, fontSize: 4.4 }))
  return project
}
