import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import {
  ArrowDown, ArrowUp, BoxSelect, Circle, Grid2X2, Hand, Image, Layers, LockKeyhole,
  Minus, MousePointer2, Paintbrush, Pentagon, Ruler, Square, Type, UnlockKeyhole, Eraser,
} from 'lucide-react'
import { areaLabel, lengthLabel, polygonArea, round, type Box } from './geometry'
import { editable, localPoints, shapeNames, type Layer, type Shape, type Style } from './project'
import { isWallPrefab, prefabLabel, type PrefabSettings } from './prefab-model'

export const tools = [
  { id: 'select', name: 'Select', key: 'V', Icon: MousePointer2 },
  { id: 'hand', name: 'Pan', key: 'H', Icon: Hand },
  { id: 'range', name: 'Select cells', key: 'M', Icon: BoxSelect },
  { id: 'paint', name: 'Paint cells', key: 'B', Icon: Paintbrush },
  { id: 'erase', name: 'Erase cells', key: 'E', Icon: Eraser },
  { id: 'rectangle', name: 'Rectangle', key: 'R', Icon: Square },
  { id: 'ellipse', name: 'Ellipse', key: 'O', Icon: Circle },
  { id: 'line', name: 'Line', key: 'L', Icon: Minus },
  { id: 'polygon', name: 'Polygon', key: 'P', Icon: Pentagon },
  { id: 'wall', name: 'Wall', key: 'W', Icon: Layers },
  { id: 'text', name: 'Text label', key: 'T', Icon: Type },
  { id: 'measure', name: 'Measure distance', key: 'D', Icon: Ruler },
] as const
export type Tool = typeof tools[number]['id']
export const palette = ['#d7e5dc', '#e9deca', '#d1b895', '#9fb9ac', '#9cacc5', '#cf998b', '#555b54', '#f9f6ee']

export function IconButton({ label, children, active, shortcut, ...props }: ButtonHTMLAttributes<HTMLButtonElement> &
  { label: string; children: ReactNode; active?: boolean; shortcut?: string }) {
  return <button {...props} type="button" className={`icon-button ${active ? 'active' : ''} ${props.className || ''}`}
    aria-label={label} aria-pressed={active} data-tooltip={shortcut ? `${label} · ${shortcut}` : label}
    title={shortcut ? `${label} (${shortcut})` : label}>{children}</button>
}
export function Field({ label, value, onCommit, disabled = false, min, max, suffix }: {
  label: string; value: number; onCommit: (value: number) => void
  disabled?: boolean; min?: number; max?: number; suffix?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return <label className="number-field">
    <span>{label}</span>
    <span className="input-wrap"><input aria-label={label} type="number" step="any" value={draft ?? round(value)}
      disabled={disabled} min={min} max={max} onChange={e => setDraft(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.value = String(value); e.currentTarget.blur() }
      }}
      onBlur={e => {
        const raw = e.currentTarget.value
        const n = Number(raw)
        if (raw && Number.isFinite(n) && n !== round(value)) onCommit(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)))
        setDraft(null)
      }} />{suffix && <span className="unit">{suffix}</span>}</span>
  </label>
}
export function NameField({ label, value, onCommit, disabled }: {
  label: string; value: string; onCommit: (value: string) => void; disabled?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return <input className="name-field" aria-label={label} value={draft ?? value} disabled={disabled}
    onChange={e => setDraft(e.target.value)}
    onBlur={e => {
      const next = e.currentTarget.value.trim()
      if (next && next !== value) onCommit(next)
      setDraft(null)
    }}
    onKeyDown={e => {
      if (e.key === 'Enter') e.currentTarget.blur()
      if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.value = value; e.currentTarget.blur() }
    }} />
}
export function ColorField({ label, value, onChange, disabled }: {
  label: string; value: string; onChange: (value: string) => void; disabled?: boolean
}) {
  return <div className="color-field">
    <label><span>{label}</span><input aria-label={label} type="color" value={value.startsWith('#') ? value : '#555b54'}
      onChange={e => onChange(e.target.value)} disabled={disabled} /></label>
    <button type="button" className={value === 'none' ? 'none-active' : ''} disabled={disabled}
      aria-label={label + ' none'} title={'Toggle ' + label.toLowerCase()} onClick={() => onChange(value === 'none' ? '#555b54' : 'none')}>∅</button>
  </div>
}
export type InspectorProps = {
  selected: Shape[]; layer?: Layer; range?: Box; style: Style
  tool: Tool; wallThickness: number; onWallThickness: (next: number) => void; paintBorder: boolean; onPaintBorder: (next: boolean) => void
  onStyle: (patch: Partial<Style>) => void; onShape: (patch: Partial<Shape>) => void
  onLock: () => void; onCalibrate: () => void
  onPaint: () => void; onConvert: () => void; onDelete: () => void
  onGroup: (ungroup: boolean) => void; onDuplicate: () => void
  onArrange: (action: 'left' | 'right' | 'top' | 'bottom' | 'horizontal' | 'vertical') => void
  onZ: (front: boolean) => void
}
function PrefabSelect<T extends string | number>({ label, value, options, disabled, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]
  disabled: boolean; onChange: (value: T) => void
}) {
  return <label className="number-field prefab-select">{label}
    <select aria-label={label} value={value} disabled={disabled} onChange={event => {
      const option = options.find(([key]) => String(key) === event.target.value)
      if (option) onChange(option[0])
    }}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
  </label>
}

function PrefabFields({ settings, disabled, onChange }: {
  settings: PrefabSettings; disabled: boolean; onChange: (value: PrefabSettings) => void
}) {
  switch (settings.type) {
    case 'door': return <>
      <PrefabSelect label="Hinge side" value={settings.hinge} options={[[ 'left', 'Left' ], [ 'right', 'Right' ]]}
        disabled={disabled} onChange={hinge => onChange({ ...settings, hinge })} />
      <PrefabSelect label="Swing direction" value={settings.swing} options={[[ 'above', 'Above opening' ], [ 'below', 'Below opening' ]]}
        disabled={disabled} onChange={swing => onChange({ ...settings, swing })} />
      <Field label="Swing angle" value={settings.angle} min={0} max={180} suffix="°"
        disabled={disabled} onCommit={angle => onChange({ ...settings, angle })} />
    </>
    case 'window': return <PrefabSelect label="Panes" value={settings.panes} options={[[1, '1'], [2, '2'], [3, '3'], [4, '4']]}
      disabled={disabled} onChange={panes => onChange({ ...settings, panes })} />
    case 'vanity': return <PrefabSelect label="Basins" value={settings.basins} options={[[0, 'None'], [1, 'Single'], [2, 'Double']]}
      disabled={disabled} onChange={basins => onChange({ ...settings, basins })} />
    case 'shower': return <>
      <PrefabSelect label="Drain position" value={settings.drain} options={[[ 'center', 'Centered' ], [ 'rear', 'Rear' ]]}
        disabled={disabled} onChange={drain => onChange({ ...settings, drain })} />
      <PrefabSelect label="Front screen" value={settings.screen} options={[[ 'left', 'Left' ], [ 'right', 'Right' ], [ 'open', 'Open' ]]}
        disabled={disabled} onChange={screen => onChange({ ...settings, screen })} />
    </>
  }
}

export function Inspector(p: InspectorProps) {
  const shape = p.selected.length === 1 ? p.selected[0] : undefined
  const disabled = !!shape?.locked
  const rectangularWall = shape?.kind === 'wall' && !shape.points
  const style = shape ?? p.style
  const brush = p.tool === 'paint' || p.tool === 'range'
  const area = shape?.kind === 'polygon' ? polygonArea(localPoints(shape)) :
    shape?.kind === 'rectangle' ? shape.w * shape.h :
      shape?.kind === 'ellipse' ? Math.PI * shape.w * shape.h / 4 : undefined
  return <section className="inspector">
    <header className="panel-heading"><span>Properties</span>{shape && <span className="subtle">{shape.prefab ? prefabLabel(shape.prefab) : shapeNames[shape.kind]}</span>}</header>
    {shape ? <div className="panel-content">
      <div className="object-name"><NameField label="Object name" value={shape.name} disabled={disabled}
        onCommit={name => p.onShape({ name })} />
        <IconButton label={disabled ? 'Unlock object' : 'Lock object'} onClick={p.onLock}>
          {disabled ? <LockKeyhole size={15} /> : <UnlockKeyhole size={15} />}</IconButton></div>
      <h3>Transform</h3>
      <div className="field-grid">
        <Field label="X position" value={shape.x} suffix="cm" disabled={disabled} onCommit={x => p.onShape({ x })} />
        <Field label="Y position" value={shape.y} suffix="cm" disabled={disabled} onCommit={y => p.onShape({ y })} />
        <Field label={rectangularWall ? 'Length' : isWallPrefab(shape.prefab) ? 'Opening width' : 'Width'} value={shape.w} min={shape.prefab || rectangularWall ? 0.1 : 0} suffix="cm" disabled={disabled} onCommit={w => p.onShape({ w })} />
        <Field label={rectangularWall ? 'Thickness' : shape.prefab ? 'Depth' : 'Height'} value={shape.h} min={shape.prefab || rectangularWall ? 0.1 : 0} suffix="cm" disabled={disabled} onCommit={h => p.onShape({ h })} />
        <Field label="Rotation" value={shape.rotation} suffix="°" disabled={disabled} onCommit={rotation => p.onShape({ rotation })} />
        <Field label="Opacity" value={shape.opacity * 100} min={0} max={100} suffix="%" disabled={disabled} onCommit={n => p.onShape({ opacity: n / 100 })} />
      </div>
      {shape.prefab && shape.prefab.type !== 'fixture' && <><h3>{prefabLabel(shape.prefab)} settings</h3>
        <div className="field-grid">
          <PrefabFields settings={shape.prefab} disabled={disabled} onChange={prefab => p.onShape({ prefab })} />
        </div>
      </>}
      {area !== undefined && <div className="area-line"><span>Area</span><strong>{areaLabel(area)}</strong></div>}
      {shape.kind === 'text' && <>
        <h3>Text</h3><textarea aria-label="Label text" key={shape.id + ':' + shape.text} defaultValue={shape.text}
          disabled={disabled} onBlur={e => { if (e.target.value !== shape.text) p.onShape({ text: e.target.value }) }} />
        <Field label="Font size" value={shape.fontSize ?? 8} min={0.1} suffix="cm" disabled={disabled}
          onCommit={fontSize => p.onShape({ fontSize })} />
      </>}
      {shape.kind === 'image' && <button className="small-button wide" disabled={disabled} onClick={p.onCalibrate}>
        <Image size={14} /> Calibrate scale</button>}
    </div> : p.selected.length ? <div className="panel-content multiple">
      <strong>{p.selected.length} objects selected</strong><span>Transform the selection on the canvas.</span>
    </div> : p.range ? <div className="panel-content multiple">
      <strong>Cell selection</strong><span>{lengthLabel(p.range.w)} × {lengthLabel(p.range.h)}</span>
      <div className="mini-actions">
        <button className="small-button" disabled={!editable(p.layer)} onClick={p.onPaint}>Apply paint</button>
        <button className="small-button" disabled={!editable(p.layer)} onClick={p.onConvert}>Convert to objects</button>
        <button className="small-button" disabled={!editable(p.layer)} onClick={p.onDelete}>Clear</button>
      </div>
    </div> : <div className="empty-inspector">
      {brush ? <Grid2X2 size={19} /> : <MousePointer2 size={19} />}
      <span>{brush ? 'Cell appearance' : 'No object selected'}</span>
      <small>{brush ? 'Paint or select cells on the active layer.' : 'Select an object to edit its dimensions and appearance.'}</small>
    </div>}
    {shape?.kind !== 'image' && p.selected.length < 2 && <div className="panel-content style-block">
      <h3>{shape ? 'Appearance' : brush ? 'Paint style' : 'Drawing style'}</h3>
      <div className="field-grid">
        {!shape && p.tool === 'wall' && <Field label="Wall thickness" value={p.wallThickness} min={0.1}
          suffix="cm" onCommit={p.onWallThickness} />}
        <ColorField label="Fill" value={style.fill} disabled={disabled} onChange={fill => p.onStyle({ fill })} />
        <ColorField label={brush ? 'Border color' : 'Stroke'} value={style.stroke} disabled={disabled} onChange={stroke => p.onStyle({ stroke })} />
        <Field label={brush ? 'Border width' : 'Stroke width'} value={style.strokeWidth} min={0} suffix="cm"
          disabled={disabled} onCommit={strokeWidth => p.onStyle({ strokeWidth })} />
        {!shape && !brush && <Field label="Opacity" value={style.opacity * 100} min={0} max={100}
          suffix="%" onCommit={n => p.onStyle({ opacity: n / 100 })} />}
      </div>
      {brush && <label className="check-row"><input type="checkbox" checked={p.paintBorder}
        onChange={e => p.onPaintBorder(e.target.checked)} /> Draw cell borders</label>}
      <div className="palette" aria-label="Fill presets">{palette.map(fill => <button key={fill} type="button"
        title={fill} aria-label={'Use fill ' + fill} disabled={disabled} style={{ background: fill }}
        aria-pressed={style.fill === fill} onClick={() => p.onStyle({ fill })} />)}</div>
    </div>}
    {!!p.selected.length && <div className="panel-content style-block">
      <h3>Arrange</h3>
      <div className="mini-actions">
        <button className="small-button" disabled={disabled} onClick={p.onDuplicate}>Duplicate</button>
        <IconButton label="Bring to front" disabled={disabled} onClick={() => p.onZ(true)}><ArrowUp size={15} /></IconButton>
        <IconButton label="Send to back" disabled={disabled} onClick={() => p.onZ(false)}><ArrowDown size={15} /></IconButton>
        {p.selected.length > 1 && <button className="small-button" onClick={() => p.onGroup(false)}>Group</button>}
        {p.selected.some(s => s.group) && <button className="small-button" onClick={() => p.onGroup(true)}>Ungroup</button>}
      </div>
      {p.selected.length > 1 && <div className="mini-actions align-actions">
        {(['left', 'right', 'top', 'bottom', 'horizontal', 'vertical'] as const).map(action => {
          const distribute = action === 'horizontal' || action === 'vertical'
          return <button className="small-button" key={action} disabled={distribute && p.selected.length < 3}
            onClick={() => p.onArrange(action)}>{distribute ? 'Distribute ' : 'Align '}{action}</button>
        })}
      </div>}
    </div>}
  </section>
}
