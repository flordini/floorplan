import { FixtureDrawing } from './fixture-drawing'
import { doorGeometry } from './prefab-model'
import type { Shape } from './project'

export function PrefabDrawing({ shape }: { shape: Shape }) {
  const { x, y, w, h, fill, stroke, strokeWidth, prefab } = shape
  switch (prefab?.type) {
    case 'fixture': return <FixtureDrawing shape={shape} fixture={prefab.fixture} />
    case 'door': {
      const { hinge, hand, side, tip } = doorGeometry(shape, prefab)
      const leafWidth = strokeWidth * 1.5
      return <g stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round">
        <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="none" data-hit-area="true" />
        <path d={`M ${x} ${y} v ${h} M ${x + w} ${y} v ${h}`} fill="none" />
        <g transform={`translate(${hinge.x} ${hinge.y}) scale(${hand} ${side})`}>
          {prefab.angle > 0 && <path data-door-swing="true" d={`M ${w} 0 A ${w} ${w} 0 0 1 ${tip.x} ${tip.y}`}
            fill="none" strokeWidth={strokeWidth * 0.65} strokeDasharray="2.5 2" />}
          <path d={`M 0 0 L ${tip.x} ${tip.y}`} fill="none" stroke="transparent"
            strokeWidth={Math.max(5, leafWidth)} data-hit-area="true" />
          <path data-door-leaf="true" d={`M 0 0 L ${tip.x} ${tip.y}`} fill="none" strokeWidth={leafWidth} />
          <circle r={Math.min(h * 0.24, strokeWidth * 1.4)} fill={fill} />
        </g>
      </g>
    }
    case 'window':
      return <g stroke={stroke} strokeWidth={strokeWidth}>
        <rect x={x} y={y} width={w} height={h} fill={fill} />
        <path d={`M ${x} ${y + h / 2} h ${w}`} />
        {Array.from({ length: prefab.panes - 1 }, (_, i) =>
          <path key={i} data-prefab-divider="true" d={`M ${x + w * (i + 1) / prefab.panes} ${y} v ${h}`} />)}
      </g>
    case 'vanity': {
      const count = prefab.basins
      const radius = Math.min(w * 0.025, h * 0.04)
      return <g stroke={stroke} strokeWidth={strokeWidth}>
        <rect x={x} y={y} width={w} height={h} rx={radius} fill={fill} />
        {Array.from({ length: count }, (_, i) => {
          const cx = x + w * (i + 0.5) / count
          return <g key={i} data-prefab-basin="true">
            <ellipse cx={cx} cy={y + h * 0.54} rx={w * 0.31 / count} ry={h * 0.31} fill="#f7f8f0" />
            <circle cx={cx} cy={y + h * 0.53} r={Math.min(w / count, h) * 0.035} fill={stroke} stroke="none" />
            <path d={`M ${cx} ${y + h * 0.13} v ${h * 0.17}`} strokeLinecap="round" />
          </g>
        })}
      </g>
    }
    case 'shower': {
      const drain = { x: x + w / 2, y: y + h * (prefab.drain === 'rear' ? 0.2 : 0.5) }
      const radius = Math.min(w, h) * 0.055
      return <g stroke={stroke} strokeWidth={strokeWidth}>
        <rect x={x} y={y} width={w} height={h} fill={fill} />
        <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="none" data-hit-area="true" />
        {prefab.screen !== 'open' && <path data-prefab-screen="true"
          d={`M ${x + (prefab.screen === 'left' ? 0 : w)} ${y + h} h ${w * (prefab.screen === 'left' ? 0.55 : -0.55)}`}
          strokeWidth={strokeWidth * 2.4} />}
        <circle cx={drain.x} cy={drain.y} r={radius} fill="#e5ece4" />
        <path d={`M ${drain.x - radius * 0.55} ${drain.y} h ${radius * 1.1} M ${drain.x} ${drain.y - radius * 0.55} v ${radius * 1.1}`} />
        <circle cx={x + w * 0.15} cy={y + h * 0.13} r={radius * 0.82} fill={fill} />
      </g>
    }
    default: return null
  }
}
