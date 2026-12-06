import type { PointerEventHandler, RefObject } from 'react'
import { boxBetween, center, lengthLabel, type Box, type Point } from './geometry'
import { resizeHandles } from './commands'
import { DrawingLayers, DrawingObject } from './drawing'
import type { Project, Shape } from './project'
import type { ProposedChange } from './proposal'
import type { Tool } from './ui'

export type View = { x: number; y: number; scale: number }
export type Size = { w: number; h: number }
const ruler = 25
const resizeCursors = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'] as const
export const viewBox = (view: View, size: Size): Box => ({
  x: -view.x / view.scale, y: -view.y / view.scale, w: size.w / view.scale, h: size.h / view.scale,
})
export function worldAt(point: Point, view: View): Point {
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale }
}
export function centeredView(box: Box, size: Size): View {
  const scale = Math.max(0.015, Math.min(18, (size.w - 120) / Math.max(1, box.w),
    (size.h - 116) / Math.max(1, box.h)))
  return { scale, x: (size.w + ruler) / 2 - (box.x + box.w / 2) * scale,
    y: (size.h + ruler) / 2 - (box.y + box.h / 2) * scale }
}
export const gridPath = (spacing: number) => `M${spacing} 0H0V${spacing}`
function ticks(offset: number, scale: number, size: number) {
  const minimum = 65 / scale
  const factor = 10 ** Math.floor(Math.log10(minimum))
  const unit = [1, 2, 5, 10].find(n => n * factor >= minimum)! * factor
  const minor = unit / 5
  const start = Math.ceil((ruler - offset) / scale / minor)
  const end = Math.floor((size - offset) / scale / minor)
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => {
    const index = start + i
    return { pos: offset + index * minor * scale, text: index % 5 === 0 ? String(Math.round(index * minor * 100) / 100) : '' }
  })
}
function Rulers({ view, size, cursor }: { view: View; size: Size; cursor: Point | null }) {
  const x = ticks(view.x, view.scale, size.w), y = ticks(view.y, view.scale, size.h)
  return <g className="rulers">
    <path className="ruler-bg" d={`M0 0H${size.w}V${ruler}H${ruler}V${size.h}H0Z`} />
    <path className="ruler-edge" d={`M${size.w} ${ruler}H${ruler}V${size.h}M0 ${ruler}H${ruler}V0`} />
    <text x="5" y="15">cm</text>
    {x.map(t => <g key={t.pos}><path d={`M${t.pos} ${t.text ? 16 : 21}V25`} />
      {t.text && <text x={t.pos + 3} y="12">{t.text}</text>}</g>)}
    {y.map(t => <g key={t.pos}><path d={`M${t.text ? 16 : 21} ${t.pos}H25`} />
      {t.text && t.pos > ruler + 17 && <text transform={`translate(11 ${t.pos - 3}) rotate(-90)`}>{t.text}</text>}</g>)}
    {cursor && cursor.x > ruler && cursor.y > ruler && <path className="ruler-cursor"
      d={`M${cursor.x} 18V25M18 ${cursor.y}H25`} />}
  </g>
}
const drawBox = (box: Box, className: string) => <rect x={box.x} y={box.y} width={box.w} height={box.h} className={className} vectorEffect="non-scaling-stroke" />
export function Canvas(p: {
  svg: RefObject<SVGSVGElement | null>; host: RefObject<HTMLDivElement | null>
  project: Project; size: Size; view: View; tool: Tool; panning: boolean; placingPrefab?: boolean
  selected: Shape[]; proposal?: ProposedChange[]; draft?: Shape; range?: Box; marquee?: Box; polygon: Point[]; cursor: Point | null
  onDown: PointerEventHandler<SVGSVGElement>; onMove: PointerEventHandler<SVGSVGElement>
  onUp: PointerEventHandler<SVGSVGElement>; onCancel: PointerEventHandler<SVGSVGElement>
  onLeave: PointerEventHandler<SVGSVGElement>; onDouble: () => void
}) {
  const { view, size, project } = p
  const box = viewBox(view, size)
  const handle = 7 / view.scale
  const polygon = p.polygon.length && p.cursor ? [...p.polygon, worldAt(p.cursor, view)] : p.polygon
  const rulerCursor = p.cursor
  const grid = project.grid
  const fine = grid * view.scale >= 5
  const major = grid * (fine ? 5 : Math.max(5, Math.ceil(28 / (grid * view.scale) / 5) * 5))
  return <div ref={p.host} className={`canvas-host tool-${p.panning ? 'panning' : p.placingPrefab ? 'prefab' : p.tool}`}>
    <svg ref={p.svg} className="canvas" aria-label="Drawing canvas" data-testid="canvas" onPointerDown={p.onDown}
      onPointerMove={p.onMove} onPointerUp={p.onUp} onPointerCancel={p.onCancel}
      onPointerLeave={p.onLeave} onDoubleClick={p.onDouble} onContextMenu={e => e.preventDefault()}>
      <defs>
        <pattern id="grid-fine" width={grid} height={grid} patternUnits="userSpaceOnUse">
          <path d={gridPath(grid)} className="grid-fine" strokeWidth={1.65 / view.scale} fill="none" />
        </pattern>
        <pattern id="grid-major" width={major} height={major} patternUnits="userSpaceOnUse">
          <path d={gridPath(major)} className="grid-major" strokeWidth={1.8 / view.scale} fill="none" />
        </pattern>
      </defs>
      <g data-testid="world" transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} className="canvas-paper" />
        {project.showGrid && <g pointerEvents="none">
          {fine && <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="url(#grid-fine)" />}
          <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="url(#grid-major)" />
          <path className="grid-axis" d={`M0 ${box.y}V${box.y + box.h}M${box.x} 0H${box.x + box.w}`}
            vectorEffect="non-scaling-stroke" />
        </g>}
        <DrawingLayers project={project} onShape />
        {p.proposal && <g pointerEvents="none" aria-hidden="true">
          {p.proposal.map(({ before, after }) => <g key={before.id}>
            {([['current', before], ['proposed', after]] as const).map(([state, shape]) => {
              const pivot = center(shape)
              const min = 4 / view.scale
              const w = Math.max(shape.w, min), h = Math.max(shape.h, min)
              const frame = { x: pivot.x - w / 2, y: pivot.y - h / 2, w, h }
              return <g key={state} data-proposal-outline={state}
                transform={`rotate(${shape.rotation} ${pivot.x} ${pivot.y})`}>
                {drawBox(frame, 'proposal-outline ' + state)}
              </g>
            })}
          </g>)}
        </g>}
        {p.range && drawBox(p.range, 'cell-selection')}
        {p.marquee && drawBox(p.marquee, 'marquee')}
        {p.draft && <g pointerEvents="none"><DrawingObject shape={p.draft} /></g>}
        {polygon.length > 0 && <g pointerEvents="none">
          <polyline points={polygon.map(pt => pt.x + ',' + pt.y).join(' ')}
            className="polygon-preview" vectorEffect="non-scaling-stroke" />
          {p.polygon.map((pt, i) => <circle key={i} cx={pt.x} cy={pt.y} r={3 / view.scale} className="polygon-point" />)}
        </g>}
        {p.selected.map(s => {
          const pivot = center(s)
          const frame = { x: s.x - (s.w ? 0 : 2 / view.scale), y: s.y - (s.h ? 0 : 2 / view.scale),
            w: s.w || 4 / view.scale, h: s.h || 4 / view.scale }
          const showHandles = p.selected.length === 1 && !s.locked && p.tool === 'select'
          return <g key={s.id} className="selection" transform={`rotate(${s.rotation} ${pivot.x} ${pivot.y})`}>
            {drawBox(frame, 'object-outline')}
            {showHandles && <>
              <line x1={pivot.x} x2={pivot.x} y1={frame.y} y2={frame.y - 19 / view.scale} vectorEffect="non-scaling-stroke" />
              <circle cx={pivot.x} cy={frame.y - 22 / view.scale} r={handle * .62}
                data-handle="rotate" className="rotation-handle" />
              {Object.entries(resizeHandles).map(([name, direction]) => {
                const edge = !direction.x || !direction.y
                const length = direction.x ? frame.h : frame.w
                if (edge && (s.kind === 'image' || !s.w || !s.h || length < 2.5 * handle)) return null
                const angle = Math.atan2(direction.y, direction.x) * 180 / Math.PI + s.rotation
                const cursorIndex = ((Math.round(angle / 45) % 4) + 4) % 4
                return <rect key={name} x={pivot.x + direction.x * frame.w / 2 - handle / 2}
                  y={pivot.y + direction.y * frame.h / 2 - handle / 2}
                  width={handle} height={handle} vectorEffect="non-scaling-stroke" data-handle={name}
                  style={{ cursor: resizeCursors[cursorIndex] }} />
              })}
            </>}
          </g>
        })}
      </g>
      <Rulers view={view} size={size} cursor={rulerCursor} />
    </svg>
  </div>
}
export function drawDimensions(a: Point, b: Point) {
  const box = boxBetween(a, b)
  return `${lengthLabel(box.w)} × ${lengthLabel(box.h)}`
}
