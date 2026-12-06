import type { Box } from './geometry'
import { center, distance, lengthLabel } from './geometry'
import { PrefabDrawing } from './prefab-drawing'
import { localPoints, type Project, type Shape } from './project'

export function DrawingObject({ shape: s }: { shape: Shape }) {
  const paint = { fill: s.fill, stroke: s.stroke, strokeWidth: s.strokeWidth, strokeLinejoin: 'round' as const }
  const pivot = center(s)
  const points = localPoints(s)
  let drawing
  switch (s.kind) {
    case 'prefab':
      drawing = <PrefabDrawing shape={s} />
      break
    case 'wall':
    case 'rectangle':
      drawing = s.kind === 'wall' && s.points
        ? <polyline points={points.map(p => p.x + ',' + p.y).join(' ')} {...paint} fill="none" />
        : <rect x={s.x} y={s.y} width={s.w} height={s.h} {...paint} />
      break
    case 'ellipse':
      drawing = <ellipse cx={pivot.x} cy={pivot.y} rx={s.w / 2} ry={s.h / 2} {...paint} />
      break
    case 'text': {
      const font = s.fontSize || 8
      drawing = <svg x={s.x} y={s.y} width={Math.max(0.1, s.w)} height={Math.max(0.1, s.h)} overflow="hidden">
        <rect width="100%" height="100%" fill="transparent" />
        <text x="0" y={font} fontSize={font} fill={s.fill} stroke={s.stroke}
          strokeWidth={s.strokeWidth} paintOrder="stroke" fontFamily="system-ui, sans-serif">
          {(s.text || 'Label').split('\n').map((line, i) => <tspan key={i} x="0" dy={i ? font * 1.2 : 0}>{line}</tspan>)}
        </text>
      </svg>
      break
    }
    case 'image':
      drawing = <image x={s.x} y={s.y} width={s.w} height={s.h} href={s.src} preserveAspectRatio="none" />
      break
    case 'polygon':
      drawing = <polygon points={points.map(p => p.x + ',' + p.y).join(' ')} {...paint} />
      break
    case 'measure': {
      const [a, b] = points
      if (!a || !b) break
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
      const length = distance(a, b)
      const labelAngle = angle + (angle > 90 || angle < -90 ? 180 : 0)
      drawing = <>
        <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`} stroke={s.stroke} strokeWidth={s.strokeWidth}>
          <path d={`M0 0H${length} M0 -3V3 M${length} -3V3 M3 -1.7L0 0l3 1.7 M${length - 3} -1.7L${length} 0l-3 1.7`} fill="none" />
        </g>
        <text x={pivot.x} y={pivot.y - 3.5} transform={`rotate(${labelAngle} ${pivot.x} ${pivot.y})`}
          fill={s.stroke} fontSize="5.6" fontFamily="system-ui, sans-serif" fontWeight="650" textAnchor="middle">{lengthLabel(length)}</text>
      </>
      break
    }
    default:
      drawing = <polyline points={points.map(p => p.x + ',' + p.y).join(' ')} {...paint}
        fill="none" strokeLinecap="round" />
  }
  const line = s.kind === 'line' || s.kind === 'measure' || s.kind === 'wall' && !!s.points
  return <g transform={`rotate(${s.rotation} ${pivot.x} ${pivot.y})`} opacity={s.opacity}>
    {line && <polyline points={points.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke="transparent"
      strokeWidth={Math.max(6, s.strokeWidth)} data-hit-area="true" />}
    {drawing}
  </g>
}

export function DrawingLayers({ project, onShape }: { project: Project; onShape?: boolean }) {
  return <>{project.layers.filter(layer => layer.visible).map(layer =>
    <g key={layer.id} opacity={layer.opacity} data-layer={layer.id}>
      <g pointerEvents="none">{layer.paint.map((p, i) =>
        <g key={i}><rect x={p.x} y={p.y} width={p.w} height={p.h} fill={p.fill} />
          {p.borderWidth > 0 && p.border !== 'none' && <rect
            x={p.x + Math.min(p.w, p.borderWidth) / 2} y={p.y + Math.min(p.h, p.borderWidth) / 2}
            width={Math.max(0, p.w - p.borderWidth)} height={Math.max(0, p.h - p.borderWidth)}
            fill="none" stroke={p.border} strokeWidth={Math.min(p.borderWidth, p.w, p.h)} />}
        </g>)}</g>
      {layer.objects.map(shape => <g key={shape.id} data-shape={onShape && !layer.locked ? shape.id : undefined}
        data-name={onShape ? shape.name : undefined}
        pointerEvents={onShape && !layer.locked ? undefined : 'none'}>
        <DrawingObject shape={shape} />
      </g>)}
    </g>)}</>
}

export function exportSvg(box: Box, layers: string) {
  const view = [box.x, box.y, box.w, box.h].join(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(box.w * 3)}" height="${Math.ceil(box.h * 3)}" viewBox="${view}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="#faf7ef"/>${layers}</svg>`
}
