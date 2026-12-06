import { fixtures, type FixtureId } from './fixture-catalog'
import type { Shape } from './project'

export function FixtureDrawing({ shape, fixture }: { shape: Shape; fixture: FixtureId }) {
  const { x, y, w, h, fill, stroke, strokeWidth } = shape
  const fixtureColor = { body: fill, light: '#f7f8f1', ink: stroke, none: 'none' }
  const worldX = (value: number) => x + value * w / 100
  const worldY = (value: number) => y + value * h / 100
  const sizeX = (value: number) => value * w / 100
  const sizeY = (value: number) => value * h / 100
  return <g stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="none" data-hit-area="true" />
    {fixtures[fixture].primitives.map((part, index) => {
      const paint = fixtureColor[part.fill]
      switch (part.kind) {
        case 'rect':
          return <rect key={index} x={worldX(part.x)} y={worldY(part.y)}
            width={sizeX(part.w)} height={sizeY(part.h)}
            rx={Math.min(sizeX(part.radius), sizeY(part.radius))} fill={paint} />
        case 'ellipse':
          return <ellipse key={index} cx={worldX(part.x)} cy={worldY(part.y)}
            rx={sizeX(part.rx)} ry={sizeY(part.ry)} fill={paint} strokeDasharray={part.dashed ? '4 3' : undefined} />
        case 'path': {
          const points = part.points.map(([px, py]) => `${worldX(px)},${worldY(py)}`).join(' ')
          if (part.closed) return <polygon key={index} points={points} fill={paint}
            strokeDasharray={part.dashed ? '4 3' : undefined} />
          return <polyline key={index} points={points} fill="none" strokeDasharray={part.dashed ? '4 3' : undefined} />
        }
      }
    })}
  </g>
}
