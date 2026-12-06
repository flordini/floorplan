import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowDown, ArrowUp, Bath, Boxes, Check, ChevronDown, ChevronRight, CloudOff, DoorOpen, Download, Eye, EyeOff,
  FilePlus2, FolderOpen, Grid2X2, ImagePlus, Keyboard, Layers, LockKeyhole, Magnet, Maximize,
  Minus, Moon, PanelsTopLeft, Plus, Redo2, Save, ShowerHead, Sun, Trash2, Undo2, UnlockKeyhole, Workflow, X,
} from 'lucide-react'
import { Canvas, centeredView, worldAt, type Size, type View } from './canvas'
import { arrange, changeZ, cloneShapes, moveShapes, resizeShape, selectionBounds, type Handle } from './commands'
import { exportSvg } from './drawing'
import { bathroomExample } from './example'
import { download, fileName, importImage, persist, recover, saveJson, savePng } from './files'
import {
  bounds, boxBetween, cellRange, center, clamp, contains, corners, distance, lengthLabel, round, snap, strokeCells, type Box, type Point,
} from './geometry'
import {
  blankProject, defaultStyle, editShapes, editable, extractPaint, fromPoints, grids, makeLayer,
  newPrefab, newShape, paintAt, parseProject, projectBounds, putPaint, record, redo, shapeBounds, startHistory,
  undo, updateLayer, uid, type Kind, type Paint, type Project, type Shape, type Style,
} from './project'
import { isWallPrefab, prefabNames, prefabTypes, type PrefabType } from './prefab-model'
import { reviewProposal, type ProposalReview } from './proposal'
import { ProposalInput, ProposalPanel } from './proposal-ui'
import { Field, IconButton, Inspector, NameField, tools, type Tool } from './ui'

type CellSelection = { layer: string; box: Box }
type Clipboard = { objects: Shape[] } | { paint: Paint[]; box: Box }
type Gesture =
  | { type: 'pan'; screen: Point; original: View }
  | { type: 'draw' | 'marquee' | 'range' | 'calibrate'; start: Point }
  | { type: 'objects'; start: Point; original: Project; ids: string[] }
  | { type: 'resize' | 'rotate'; start: Point; original: Project; shape: Shape; handle?: Handle }
  | { type: 'brush'; last: Point; original: Project; layer: string }
  | { type: 'cells'; start: Point; original: Project; range: CellSelection; pieces: Paint[] }

const fallbackBox = { x: 0, y: 0, w: 250, h: 260 }
const prefabIcons = { door: DoorOpen, window: PanelsTopLeft, vanity: Bath, shower: ShowerHead }
const allowedDraw = ['rectangle', 'ellipse', 'wall', 'line', 'measure']
const arrow: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}
const offset = (start: Point, end: Point): Point => ({ x: end.x - start.x, y: end.y - start.y })
const moved = <T extends Point>(item: T, delta: Point): T =>
  ({ ...item, x: round(item.x + delta.x), y: round(item.y + delta.y) })

function toolStyle(tool: Tool, style: Style): Style {
  if (tool === 'wall') return { ...style, fill: 'none', stroke: '#37423b', strokeWidth: 8 }
  if (tool === 'measure') return { ...style, fill: 'none', stroke: '#84603b', strokeWidth: 0.65 }
  if (tool === 'text') return { ...style, fill: '#37423b', stroke: 'none', strokeWidth: 0 }
  return style
}

function constrained(a: Point, b: Point, tool: Tool) {
  const d = offset(a, b)
  if (tool === 'rectangle' || tool === 'ellipse') {
    const extent = Math.max(Math.abs(d.x), Math.abs(d.y))
    return { x: a.x + (Math.sign(d.x) || 1) * extent, y: a.y + (Math.sign(d.y) || 1) * extent }
  }
  const angle = Math.round(Math.atan2(d.y, d.x) / (Math.PI / 4)) * Math.PI / 4
  const length = Math.hypot(d.x, d.y)
  return { x: round(a.x + Math.cos(angle) * length), y: round(a.y + Math.sin(angle) * length) }
}

export default function App() {
  const [initial] = useState(() => {
    const saved = recover()
    return { project: saved.project ?? bathroomExample(), warning: saved.warning }
  })
  const [history, setHistory] = useState(() => startHistory(initial.project))
  const project = history.present
  const [notice, setNotice] = useState(initial.warning)
  const [storageWarning, setStorageWarning] = useState(initial.warning)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('floorplan-studio.theme') === 'light' ? 'light' : 'dark' }
    catch { return 'dark' }
  })
  const [activeId, setActive] = useState(() =>
    initial.project.layers.find(layer => layer.id === 'furniture' && editable(layer))?.id
      ?? initial.project.layers.find(editable)?.id ?? initial.project.layers[0].id)
  const active = project.layers.find(layer => layer.id === activeId) ?? project.layers[0]
  const [placingPrefab, setPlacingPrefab] = useState<Shape>()
  const [tool, setTool] = useState<Tool>('select')
  const [styles, setStyles] = useState<Partial<Record<Tool, Style>>>({})
  const [paintBorder, setPaintBorder] = useState(false)
  const [selection, setSelection] = useState<string[]>([])
  const [range, setRange] = useState<CellSelection>()
  const [cursor, setCursor] = useState<Point | null>(null)
  const [size, setSize] = useState<Size>({ w: 900, h: 650 })
  const [view, setView] = useState<View>(() =>
    centeredView(projectBounds(initial.project) ?? fallbackBox, { w: 900, h: 650 }))
  const [preview, setPreview] = useState<Project>()
  const [draft, setDraft] = useState<Shape>()
  const [marquee, setMarquee] = useState<Box>()
  const [polygon, setPolygon] = useState<Point[]>([])
  const [space, setSpace] = useState(false)
  const [panning, setPanning] = useState(false)
  const [menu, setMenu] = useState<'project' | 'export' | 'help' | 'prefabs'>()
  const [showLayers, setShowLayers] = useState(true)
  const [calibrate, setCalibrate] = useState<string>()
  const [calibration, setCalibration] = useState<{ id: string; measured: number; start: Point }>()
  const [calibrationLength, setCalibrationLength] = useState('100')
  const [saveAs, setSaveAs] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [layerDelete, setLayerDelete] = useState<string>()
  const [openConfirm, setOpenConfirm] = useState<'new' | 'sample'>()
  const [snapDraft, setSnapDraft] = useState<string>()
  const [proposalOpen, setProposalOpen] = useState(false)
  const [proposalText, setProposalText] = useState('')
  const [proposalError, setProposalError] = useState('')
  const [proposal, setProposal] = useState<{ base: Project; review: ProposalReview; area: Box; previousView: View }>()
  const gesture = useRef<Gesture | undefined>(undefined)
  const previewRef = useRef<Project | undefined>(undefined)
  const clipboard = useRef<Clipboard | undefined>(undefined)
  const previousSize = useRef<Size | undefined>(undefined)
  const host = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const jsonInput = useRef<HTMLInputElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLElement>(null)
  const proposalStale = !!proposal && proposal.base !== project
  const proposalReview = proposalStale ? undefined : proposal?.review
  const visibleProject = proposalReview?.proposed ?? preview ?? project
  const selected = visibleProject.layers.filter(editable).flatMap(layer => layer.objects.filter(s => selection.includes(s.id)))
  const selectedUnlocked = selected.filter(s => !s.locked)
  const liveRange = range && editable(project.layers.find(layer => layer.id === range.layer)) ? range : undefined
  const styleKey = tool === 'range' || tool === 'erase' ? 'paint' : tool
  const shownToolStyle = styles[styleKey] ?? toolStyle(tool, defaultStyle)
  const brushStyle = styles.paint ?? defaultStyle

  function commit(next: Project) { setHistory(h => record(h, next)) }
  function updatePreview(next?: Project) { previewRef.current = next; setPreview(next) }
  function clearSelection() { setSelection([]); setRange(undefined) }
  function chooseTool(next: Tool) {
    if (next === tool && !placingPrefab) return
    setPlacingPrefab(undefined)
    setTool(next); setPolygon([]); setDraft(undefined); setCalibrate(undefined)
    if (next !== 'select') setSelection([])
    if (next !== 'range') setRange(undefined)
  }
  function fit(next = project) {
    setView(centeredView(projectBounds(next) ?? fallbackBox, size))
  }
  function zoom(factor: number, anchor = { x: size.w / 2, y: size.h / 2 }) {
    setView(current => {
      const scale = clamp(current.scale * factor, 0.015, 18)
      const world = worldAt(anchor, current)
      return { x: anchor.x - world.x * scale, y: anchor.y - world.y * scale, scale }
    })
  }

  useLayoutEffect(() => {
    const element = host.current
    if (!element) return
    const resize = () => {
      const w = element.clientWidth, h = element.clientHeight
      if (!w || !h) return
      const previous = previousSize.current
      previousSize.current = { w, h }
      setSize({ w, h })
      if (!previous) setView(centeredView(projectBounds(initial.project) ?? fallbackBox, { w, h }))
      else setView(v => ({ ...v, x: v.x + (w - previous.w) / 2, y: v.y + (h - previous.h) / 2 }))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [initial.project])
  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault()
    const rect = host.current!.getBoundingClientRect()
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.h : 1
    zoom(Math.exp(clamp(-event.deltaY * scale * 0.0016, -1.1, 1.1)), {
      x: event.clientX - rect.left, y: event.clientY - rect.top,
    })
  })
  useEffect(() => {
    const element = host.current
    const handle = (event: WheelEvent) => wheel(event)
    element?.addEventListener('wheel', handle, { passive: false })
    return () => element?.removeEventListener('wheel', handle)
  }, [])
  useEffect(() => {
    if (history.present === initial.project && initial.warning && !history.past.length) return
    try { persist(history.present); setStorageWarning('') }
    catch { setStorageWarning('Local storage is full or unavailable. Save a project file to keep this layout.') }
  }, [history.present, history.past.length, initial])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('floorplan-studio.theme', theme) } catch { /* Theme still applies. */ }
  }, [theme])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const outside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenu(undefined)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])

  function selectLayer(id: string) { setActive(id); setRange(undefined); setSelection([]) }
  function replace(next: Project) {
    commit(next)
    setPlacingPrefab(undefined); setDraft(undefined)
    setActive(next.layers.find(layer => layer.id === 'furniture')?.id ?? next.layers[0].id)
    clearSelection(); setTool('select'); setPolygon([]); setCalibrate(undefined); fit(next)
  }
  function changeLayer(update: Partial<Pick<typeof active, 'name' | 'visible' | 'locked' | 'opacity'>>, id = active.id) {
    commit(updateLayer(project, id, layer => ({ ...layer, ...update })))
    if (update.visible === false || update.locked === true) {
      const layer = project.layers.find(candidate => candidate.id === id)
      setSelection(ids => ids.filter(shapeId => !layer?.objects.some(shape => shape.id === shapeId)))
      if (range?.layer === id) setRange(undefined)
      setPolygon([]); setCalibrate(undefined)
    }
  }
  function reorderLayer(shift: number) {
    const layers = [...project.layers]
    const index = layers.findIndex(layer => layer.id === active.id)
    const target = index + shift
    if (target < 0 || target >= layers.length) return
    const [layer] = layers.splice(index, 1)
    layers.splice(target, 0, layer)
    commit({ ...project, layers })
  }
  function addShapes(shapes: Shape[], layer = active.id, select = true) {
    if (!editable(project.layers.find(candidate => candidate.id === layer))) {
      setNotice('Select a visible, unlocked layer first.'); return
    }
    commit(updateLayer(project, layer, l => ({ ...l, objects: [...l.objects, ...shapes] })))
    if (select) {
      setSelection(shapes.map(s => s.id)); setRange(undefined); setTool('select')
      setPlacingPrefab(undefined); setDraft(undefined)
    }
  }
  function choosePrefab(type: PrefabType) {
    cancel()
    setTool('select')
    setPlacingPrefab(newPrefab(type, { x: 0, y: 0 }))
  }
  function positionPrefab(shape: Shape, point: Point): Shape {
    return { ...shape, x: point.x, y: isWallPrefab(shape.prefab) ? round(point.y - shape.h / 2) : point.y }
  }
  const paintStyle = { fill: brushStyle.fill, border: brushStyle.stroke, borderWidth: paintBorder ? brushStyle.strokeWidth : 0 }
  function updateCells(action: 'fill' | 'erase' | 'convert') {
    if (!liveRange) return
    const target = project.layers.find(l => l.id === liveRange.layer)!
    const pieces = extractPaint(target.paint, liveRange.box)
    const shapes = action === 'convert' ? pieces.map(p =>
      newShape('rectangle', p, { fill: p.fill, stroke: p.border, strokeWidth: p.borderWidth }, { name: 'Painted cell' })) : []
    if (action === 'convert' && !pieces.length) { setNotice('The selected area contains no paint.'); return }
    let next = paintAt(target.paint, liveRange.box)
    if (action === 'fill') {
      const box = liveRange.box
      const columns = Math.ceil(box.w / project.grid), rows = Math.ceil(box.h / project.grid)
      if (columns * rows > 10000) { setNotice('Select a smaller area to apply paint.'); return }
      const cells: Paint[] = []
      for (let y = box.y; y < box.y + box.h; y += project.grid) {
        for (let x = box.x; x < box.x + box.w; x += project.grid) {
          cells.push({ x, y, w: Math.min(project.grid, box.x + box.w - x),
            h: Math.min(project.grid, box.y + box.h - y), ...paintStyle })
        }
      }
      next = [...next, ...cells]
    }
    commit(updateLayer(project, target.id, l => ({ ...l, paint: next, objects: [...l.objects, ...shapes] })))
    if (shapes.length) { setRange(undefined); setSelection(shapes.map(s => s.id)); setTool('select') }
  }
  function removeSelected() {
    if (liveRange) updateCells('erase')
    else if (selectedUnlocked.length) {
      commit(editShapes(project, selection, () => null)); setSelection([])
    }
  }
  function copy(cut = false) {
    if (liveRange) {
      const source = project.layers.find(layer => layer.id === liveRange.layer)!
      clipboard.current = { paint: extractPaint(source.paint, liveRange.box), box: liveRange.box }
    } else if (selected.length) clipboard.current = { objects: selected }
    else return
    if (cut) removeSelected()
    setNotice(cut ? 'Selection cut' : 'Selection copied')
  }
  function paste() {
    const data = clipboard.current
    if (!data || !editable(active)) return
    if ('objects' in data) {
      addShapes(cloneShapes(data.objects, { x: project.grid, y: project.grid }))
      return
    }
    const box = liveRange?.box
    const delta = box && (box.x !== data.box.x || box.y !== data.box.y) ?
      offset(data.box, box) : { x: project.grid, y: project.grid }
    commit(updateLayer(project, active.id, l => ({ ...l, paint: putPaint(l.paint, data.paint.map(p => moved(p, delta))) })))
    setTool('range'); setRange({ layer: active.id, box: moved(data.box, delta) }); setSelection([])
  }
  function duplicate() {
    if (!selected.length) return
    const copies = cloneShapes(selected, { x: project.grid, y: project.grid })
    commit({ ...project, layers: project.layers.map(layer => ({
      ...layer, objects: [...layer.objects, ...copies.filter((_, i) => layer.objects.some(s => s.id === selected[i].id))],
    })) })
    setSelection(copies.map(s => s.id))
  }
  function toggleLock() {
    const target = selected[0]
    if (!target) return
    commit({ ...project, layers: project.layers.map(l => ({
      ...l, objects: l.objects.map(s => s.id === target.id ? { ...s, locked: !s.locked } : s),
    })) })
  }

  function polygonFinish() {
    if (polygon.length < 3) return
    addShapes([fromPoints('polygon', polygon, shownToolStyle)])
    setPolygon([])
  }
  function cancel() {
    gesture.current = undefined
    updatePreview(); setDraft(undefined); setMarquee(undefined); setPanning(false)
    setPolygon([]); setCalibrate(undefined); setPlacingPrefab(undefined); setMenu(undefined); clearSelection()
  }
  function previewProposal() {
    try {
      const review = reviewProposal(project, proposalText)
      const area = bounds([projectBounds(project), projectBounds(review.proposed)]
        .flatMap(box => box ? corners(box) : []))
      cancel()
      setView(centeredView(area, size))
      setProposal({ base: project, review, area, previousView: view })
      setProposalError('')
      setProposalOpen(false)
    } catch (error) {
      setProposalError((error as Error).message)
    }
  }
  function endProposal(action: 'edit' | 'apply' | 'discard') {
    if (proposal && action !== 'apply') setView(proposal.previousView)
    cancel()
    setProposal(undefined)
    setProposalOpen(action === 'edit')
    if (action !== 'edit') setProposalText('')
  }
  function applyProposal() {
    if (!proposal || proposalStale) return
    const { base, review } = proposal
    setHistory(h => h.present === base ? record(h, review.proposed) : h)
    endProposal('apply')
    setNotice('Proposed changes applied. Undo reverts the entire proposal.')
  }
  function historyStep(forward: boolean) {
    cancel()
    setHistory(forward ? redo : undo)
  }
  const keyDown = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target
    if (target instanceof HTMLElement && (target.matches('input, textarea, select') ||
      target.isContentEditable || target.closest('[role=dialog]'))) return
    if (snapDraft !== undefined || proposalOpen || calibration || saveAs || layerDelete || openConfirm) return
    if (proposal) {
      if (event.key === 'Escape') endProposal('discard')
      return
    }
    const key = event.key.toLowerCase()
    const modified = event.ctrlKey || event.metaKey
    if (modified) {
      const handlers: Record<string, () => void> = {
        z: () => historyStep(event.shiftKey), y: () => historyStep(true),
        c: () => copy(), x: () => copy(true), v: paste, d: duplicate,
        a: () => { setRange(undefined); setTool('select'); setSelection(project.layers.filter(editable).flatMap(l => l.objects.map(s => s.id))) },
        s: () => { saveJson(project); setNotice('Project file downloaded') },
        o: () => jsonInput.current?.click(),
      }
      if (handlers[key]) { event.preventDefault(); handlers[key]() }
      return
    }
    if (event.code === 'Space') {
      if (target instanceof HTMLElement && target.matches('button')) return
      event.preventDefault(); setSpace(true); return
    }
    if (event.key === 'Escape') { cancel(); return }
    if (event.key === 'Enter' && tool === 'polygon') { polygonFinish(); return }
    if (key === 'delete' || key === 'backspace') { event.preventDefault(); removeSelected(); return }
    if (key === '0') { fit(); return }
    if (key === '+' || key === '=') { zoom(1.25); return }
    if (key === '-') { zoom(0.8); return }
    const direction = arrow[event.key]
    if (direction && selectedUnlocked.length) {
      event.preventDefault()
      const step = event.shiftKey ? project.snap : 1
      commit(moveShapes(project, selection, { x: direction.x * step, y: direction.y * step }))
      return
    }
    const next = tools.find(t => t.key.toLowerCase() === key)
    if (next) chooseTool(next.id)
  })
  useEffect(() => {
    const down = (event: KeyboardEvent) => keyDown(event)
    const up = (event: KeyboardEvent) => { if (event.code === 'Space') setSpace(false) }
    const blur = () => setSpace(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  function pointer(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const screen = { x: event.clientX - rect.left, y: event.clientY - rect.top }
    const raw = worldAt(screen, view)
    const point = project.snapping && !event.altKey ?
      { x: snap(raw.x, project.snap), y: snap(raw.y, project.snap) } : { x: round(raw.x), y: round(raw.y) }
    return { screen, raw, point }
  }
  function paintStroke(g: Extract<Gesture, { type: 'brush' }>, raw: Point) {
    const encountered = strokeCells(g.last, raw, project.grid)
    if (encountered.length === 1 && previewRef.current) return
    const base = previewRef.current ?? g.original
    updatePreview(updateLayer(base, g.layer, layer => ({
      ...layer, paint: encountered.reduce((pieces, cell) =>
        paintAt(pieces, cell, tool === 'paint' ? paintStyle : undefined), layer.paint),
    })))
    g.last = raw
  }
  function pointSelect(shape: Shape, shift: boolean) {
    const members = shape.group ? project.layers.filter(editable).flatMap(l => l.objects
      .filter(s => s.group === shape.group).map(s => s.id)) : [shape.id]
    const already = members.every(id => selection.includes(id))
    if (shift && already) return selection.filter(id => !members.includes(id))
    if (shift) return [...new Set([...selection, ...members])]
    return already ? selection : members
  }
  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 && event.button !== 1) return
    const focused = document.activeElement
    if (focused instanceof HTMLElement) focused.blur()
    const { screen, raw, point } = pointer(event)
    const capture = (next: Gesture) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      gesture.current = next
    }
    if (event.button === 1 || space || tool === 'hand' || proposal) {
      event.preventDefault()
      setPanning(true); capture({ type: 'pan', screen, original: view }); return
    }
    if (screen.x <= 25 || screen.y <= 25) return
    if (calibrate) { capture({ type: 'calibrate', start: raw }); return }
    if (placingPrefab) {
      if (!editable(active)) { setNotice('Select a visible, unlocked layer first.'); return }
      addShapes([positionPrefab(placingPrefab, point)])
      return
    }
    if (tool === 'select') {
      const target = event.target
      const handle = target instanceof Element ? target.getAttribute('data-handle') : null
      if (handle && selected.length === 1 && !selected[0].locked) {
        capture({ type: handle === 'rotate' ? 'rotate' : 'resize', start: raw, original: project,
          shape: selected[0], handle: handle === 'rotate' ? undefined : handle as Handle }); return
      }
      const id = target instanceof Element ? target.closest('[data-shape]')?.getAttribute('data-shape') : null
      const layer = project.layers.find(l => l.objects.some(s => s.id === id))
      const shape = layer?.objects.find(s => s.id === id)
      if (layer && shape) {
        const ids = pointSelect(shape, event.shiftKey)
        setSelection(ids); setActive(layer.id); setRange(undefined)
        if (ids.includes(shape.id) && !shape.locked) capture({ type: 'objects', start: raw, original: project, ids })
      } else {
        if (!event.shiftKey) clearSelection()
        capture({ type: 'marquee', start: raw })
      }
      return
    }
    if (!editable(active)) { setNotice('Select a visible, unlocked layer first.'); return }
    if (tool === 'paint' || tool === 'erase') {
      const brush = { type: 'brush' as const, last: raw, original: project, layer: active.id }
      capture(brush); paintStroke(brush, raw); return
    }
    if (tool === 'range') {
      const b = liveRange?.box
      if (b && raw.x >= b.x && raw.x < b.x + b.w && raw.y >= b.y && raw.y < b.y + b.h && !event.shiftKey) {
        const target = project.layers.find(l => l.id === liveRange.layer)!
        capture({ type: 'cells', start: raw, original: project, range: liveRange, pieces: extractPaint(target.paint, b) })
      } else {
        setRange({ layer: active.id, box: cellRange(raw, raw, project.grid) })
        capture({ type: 'range', start: raw })
      }
      return
    }
    if (tool === 'polygon') {
      if (polygon.length >= 3 && distance(raw, polygon[0]) * view.scale < 10) polygonFinish()
      else if (!polygon.length || distance(point, polygon.at(-1)!) > 0.001) setPolygon([...polygon, point])
      return
    }
    if (tool === 'text') {
      addShapes([newShape('text', { ...point, w: 60, h: 20 }, shownToolStyle, { text: 'Label', fontSize: 8 })])
      return
    }
    if (allowedDraw.includes(tool)) capture({ type: 'draw', start: point })
  }
  function drawing(start: Point, end: Point, shift: boolean) {
    const point = shift ? constrained(start, end, tool) : end
    if (distance(start, point) < 0.05) return undefined
    const box = boxBetween(start, point)
    if (tool === 'rectangle' || tool === 'ellipse') {
      if (box.w < 0.05 || box.h < 0.05) return undefined
      return newShape(tool, box, shownToolStyle)
    }
    return fromPoints(tool as Kind, [start, point], shownToolStyle)
  }
  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    const { screen, raw, point } = pointer(event)
    setCursor(screen)
    const g = gesture.current
    if (!g) {
      if (placingPrefab) {
        setDraft(screen.x > 25 && screen.y > 25 && editable(active)
          ? { ...positionPrefab(placingPrefab, point), opacity: 0.65 } : undefined)
      }
      return
    }
    if (g.type === 'pan') {
      const delta = offset(g.screen, screen)
      setView({ ...g.original, ...moved(g.original, delta) }); return
    }
    if (g.type === 'brush') { paintStroke(g, raw); return }
    if (g.type === 'draw') { setDraft(drawing(g.start, point, event.shiftKey)); return }
    if (g.type === 'calibrate') {
      setDraft(fromPoints('measure', [g.start, raw], { stroke: '#bc692f', strokeWidth: 0.75 })); return
    }
    if (g.type === 'marquee') { setMarquee(boxBetween(g.start, raw)); return }
    if (g.type === 'range') { setRange({ layer: active.id, box: cellRange(g.start, raw, project.grid) }); return }
    const delta = offset(g.start, raw)
    if (g.type === 'cells') {
      const translation = { x: snap(delta.x, project.grid), y: snap(delta.y, project.grid) }
      setRange({ ...g.range, box: moved(g.range.box, translation) })
      updatePreview(translation.x || translation.y ? updateLayer(g.original, g.range.layer, layer => ({
        ...layer, paint: putPaint(paintAt(layer.paint, g.range.box), g.pieces.map(p => moved(p, translation))),
      })) : undefined)
      return
    }
    if (!('original' in g)) return
    if (event.shiftKey && g.type === 'objects') {
      if (Math.abs(delta.x) > Math.abs(delta.y)) delta.y = 0
      else delta.x = 0
    }
    const increment = project.snapping && !event.altKey ? project.snap : undefined
    if (g.type === 'resize') {
      const resized = resizeShape(g.shape, g.handle!, delta, event.shiftKey || g.shape.kind === 'image', increment)
      updatePreview(resized !== g.shape ? editShapes(g.original, [g.shape.id], () => resized) : undefined)
      return
    }
    if (increment && g.type === 'objects') {
      delta.x = snap(delta.x, increment); delta.y = snap(delta.y, increment)
    }
    if (!delta.x && !delta.y) { updatePreview(); return }
    if (g.type === 'objects') updatePreview(moveShapes(g.original, g.ids, delta))
    if (g.type === 'rotate') {
      const pivot = center(g.shape)
      const angle = (p: Point) => Math.atan2(p.y - pivot.y, p.x - pivot.x)
      const rotation = (g.shape.rotation + (angle(raw) - angle(g.start)) * 180 / Math.PI) % 360
      updatePreview(editShapes(g.original, [g.shape.id], shape => ({
        ...shape, rotation: event.shiftKey ? snap(rotation, 15) : round(rotation),
      })))
    }
  }
  function pointerUp(event: PointerEvent<SVGSVGElement>) {
    const g = gesture.current
    if (!g) return
    pointerMove(event)
    const { raw, point } = pointer(event)
    if (g.type === 'draw') {
      const s = drawing(g.start, point, event.shiftKey)
      if (s) addShapes([s], active.id, false)
    }
    if (g.type === 'calibrate' && calibrate && distance(g.start, raw) > 0.05) {
      setCalibration({ id: calibrate, measured: distance(g.start, raw), start: g.start })
      setCalibrate(undefined)
    }
    if (g.type === 'marquee' && distance(g.start, raw) * view.scale > 3) {
      const box = boxBetween(g.start, raw)
      const shapes = project.layers.filter(editable).flatMap(l => l.objects)
      const hit = shapes.filter(s => contains(box, shapeBounds(s)))
      const groups = new Set(hit.flatMap(s => s.group ? [s.group] : []))
      const ids = shapes.filter(s => hit.includes(s) || s.group && groups.has(s.group)).map(s => s.id)
      setSelection(event.shiftKey ? [...new Set([...selection, ...ids])] : ids)
    }
    if (previewRef.current) commit(previewRef.current)
    gesture.current = undefined
    setPanning(false); setDraft(undefined); setMarquee(undefined); updatePreview()
  }
  function pointerCancel() {
    const g = gesture.current
    if (g?.type === 'cells') setRange(g.range)
    gesture.current = undefined
    setPanning(false); setDraft(undefined); setMarquee(undefined); updatePreview()
  }

  async function openJson(file: File) {
    try { replace(parseProject(await file.text())); setNotice('Project opened') }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open this project.') }
  }
  async function openImage(file: File) {
    try {
      const image = await importImage(file)
      const layer = project.layers.find(l => l.id === 'reference' && editable(l)) ?? project.layers.find(editable)
      if (!layer) throw Error('Unlock or show a layer before importing an image.')
      const w = Math.min(220, 220 * image.aspect), h = w / image.aspect
      const origin = worldAt({ x: size.w / 2, y: size.h / 2 }, view)
      addShapes([newShape('image', { x: round(origin.x - w / 2), y: round(origin.y - h / 2), w, h },
        { fill: 'none', stroke: 'none', opacity: 0.65 }, { name: file.name, src: image.src })], layer.id)
      setActive(layer.id)
      setNotice('Reference imported. Use Calibrate scale to set its size.')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not import this image.') }
  }
  async function exportFile(format: 'svg' | 'png') {
    const b = projectBounds(project) ?? fallbackBox
    const box = { x: b.x - 10, y: b.y - 10, w: b.w + 20, h: b.h + 20 }
    const layers = svg.current?.querySelectorAll('[data-layer]')
    const markup = Array.from(layers ?? [], layer => {
      const copy = layer.cloneNode(true) as Element
      copy.removeAttribute('data-layer')
      copy.querySelectorAll('[data-hit-area]').forEach(hit => hit.remove())
      return copy.outerHTML
    }).join('')
    const source = exportSvg(box, markup)
    try {
      if (format === 'svg') download(new Blob([source], { type: 'image/svg+xml' }), fileName(project.name) + '.svg')
      else await savePng(source, project.name, box.w, box.h)
      setNotice(format.toUpperCase() + ' exported')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Export failed.') }
  }
  function applyCalibration() {
    const known = Number(calibrationLength)
    if (!calibration || !Number.isFinite(known) || known <= 0) return
    const factor = known / calibration.measured
    const anchor = calibration.start
    commit(editShapes(project, [calibration.id], s => ({
      ...s, x: round(anchor.x + (s.x - anchor.x) * factor), y: round(anchor.y + (s.y - anchor.y) * factor),
      w: round(s.w * factor), h: round(s.h * factor),
    })))
    setCalibration(undefined); setNotice('Reference scale updated')
  }

  const coordinate = cursor ? worldAt(cursor, view) : null
  const selectedBox = selected.length === 1 ? selected[0] : selected.length ? selectionBounds(selected) : undefined
  const dimension = draft ?? selectedBox ?? liveRange?.box
  const toolName = placingPrefab ? `Place ${placingPrefab.name.toLowerCase()}` : tools.find(t => t.id === tool)?.name
  const hint = placingPrefab ? (isWallPrefab(placingPrefab.prefab)
    ? 'Click at the opening’s left jamb, on the wall centerline. Esc cancels.'
    : 'Click to place the top-left corner. Esc cancels.') : calibrate ? 'Drag between two known points on the reference image.' :
    tool === 'polygon' ? 'Click vertices. Click the first point or press Enter to close.' :
      tool === 'range' ? 'Drag to select cells. Drag inside the selection to move it.' :
        tool === 'select' ? 'Space + drag to pan · Scroll to zoom' : 'Hold Alt to bypass snapping · Shift to constrain'
  function menuAction(action: () => void) { setMenu(undefined); action() }
  function toggleMenu(which: typeof menu) { setMenu(current => current === which ? undefined : which) }
  return <div className="studio">
    <header className="topbar" ref={menuRef} inert={!!proposal}>
      <div className="brand"><img src="./icon.svg" alt="" /><span>Floorplan Studio</span></div>
      <div className="top-divider" />
      <div className="menu-anchor project-menu">
        <button className="top-button project-trigger" type="button" aria-label="Project menu" aria-expanded={menu === 'project'}
          onClick={() => toggleMenu('project')}><span>{project.name}</span><ChevronDown size={14} /></button>
        {menu === 'project' && <div className="dropdown">
          <button onClick={() => menuAction(() => setOpenConfirm('new'))}><FilePlus2 size={15} /> New project</button>
          <button onClick={() => menuAction(() => jsonInput.current?.click())}><FolderOpen size={15} /> Open or import JSON <kbd>Ctrl O</kbd></button>
          <button onClick={() => menuAction(() => { saveJson(project); setNotice('Project file downloaded') })}><Save size={15} /> Save project <kbd>Ctrl S</kbd></button>
          <button onClick={() => menuAction(() => { setSaveName(project.name); setSaveAs(true) })}><Save size={15} /> Save as…</button>
          <div className="menu-divider" />
          <button onClick={() => menuAction(() => { setProposalError(''); setProposalOpen(true) })}>
            <Workflow size={15} /> Preview proposed changes
          </button>
          <button onClick={() => menuAction(() => imageInput.current?.click())}><ImagePlus size={15} /> Import reference image</button>
          <button onClick={() => menuAction(() => setOpenConfirm('sample'))}><Grid2X2 size={15} /> Open bathroom example</button>
        </div>}
      </div>
      <span className={`local-status ${storageWarning ? 'storage-warning' : ''}`} title={storageWarning || 'Your project is saved on this browser'}>
        {storageWarning ? <CloudOff size={13} /> : <Check size={13} />}{storageWarning ? 'Save a backup' : 'Saved locally'}
      </span>
      <div className="top-spacer" />
      <div className="top-actions">
        <div className="menu-anchor">
          <button className="top-button prefab-trigger" aria-label="Prefabs" aria-expanded={menu === 'prefabs'}
            onClick={() => toggleMenu('prefabs')}><Boxes size={16} /><span>Prefabs</span><ChevronDown size={13} /></button>
          {menu === 'prefabs' && <div className="dropdown right-menu">
            {prefabTypes.map(type => {
              const Icon = prefabIcons[type]
              return <button key={type} onClick={() => menuAction(() => choosePrefab(type))}>
                <Icon size={15} />{prefabNames[type]}
              </button>
            })}
          </div>}
        </div>
        <IconButton label="Undo" shortcut="Ctrl Z" disabled={!history.past.length} onClick={() => historyStep(false)}><Undo2 size={17} /></IconButton>
        <IconButton label="Redo" shortcut="Ctrl Shift Z" disabled={!history.future.length} onClick={() => historyStep(true)}><Redo2 size={17} /></IconButton>
        <div className="top-divider" />
        <IconButton label={theme === 'dark' ? 'Light theme' : 'Dark theme'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</IconButton>
        <div className="menu-anchor">
          <IconButton label="Keyboard shortcuts" active={menu === 'help'} onClick={() => toggleMenu('help')}><Keyboard size={17} /></IconButton>
          {menu === 'help' && <div className="dropdown help-menu">
            <strong>Keyboard shortcuts</strong>
            {tools.map(t => <div key={t.id}><span>{t.name}</span><kbd>{t.key}</kbd></div>)}
            <div><span>Fit drawing</span><kbd>0</kbd></div><div><span>Pan</span><kbd>Space + drag</kbd></div>
            <div><span>Move selection</span><kbd>Arrows</kbd></div><div><span>Cut / Copy / Paste</span><kbd>Ctrl X / C / V</kbd></div>
            <div><span>Duplicate / Select all</span><kbd>Ctrl D / A</kbd></div>
            <div><span>Constrain / Bypass snap</span><kbd>Shift / Alt</kbd></div>
            <div><span>Cancel / Delete</span><kbd>Esc / Del</kbd></div>
          </div>}
        </div>
        <div className="menu-anchor">
          <button className="export-button" onClick={() => toggleMenu('export')} aria-expanded={menu === 'export'}>
            <Download size={15} /> Export <ChevronDown size={13} /></button>
          {menu === 'export' && <div className="dropdown right-menu">
            <button onClick={() => menuAction(() => saveJson(project))}>Project file <kbd>JSON</kbd></button>
            <button onClick={() => menuAction(() => { void exportFile('svg') })}>Vector drawing <kbd>SVG</kbd></button>
            <button onClick={() => menuAction(() => { void exportFile('png') })}>Raster image <kbd>PNG</kbd></button>
          </div>}
        </div>
      </div>
    </header>
    <main className="workspace">
      <nav className="toolbar" aria-label="Drawing tools" inert={!!proposal}>
        {tools.map((t, i) => <div key={t.id} className={i === 2 || i === 5 || i === 10 ? 'tool-break' : ''}>
          <IconButton label={t.name} shortcut={t.key} active={tool === t.id} onClick={() => chooseTool(t.id)}><t.Icon size={18} /></IconButton>
        </div>)}
        <div className="toolbar-spacer" />
        <div className="tool-break"><IconButton label="Import reference image" onClick={() => imageInput.current?.click()}><ImagePlus size={18} /></IconButton></div>
      </nav>
      <div className="canvas-area">
        <div className="canvas-top">
          <div className="canvas-title"><Grid2X2 size={15} /><span>{proposal ? 'Proposal preview' : 'Plan view'}</span></div>
          <div className="canvas-options">
            <IconButton label="Show grid" disabled={!!proposal} active={project.showGrid} onClick={() => commit({ ...project, showGrid: !project.showGrid })}><Grid2X2 size={15} /></IconButton>
            <div className="snap-controls">
              <IconButton label="Snap to increment" disabled={!!proposal} active={project.snapping}
                onClick={() => commit({ ...project, snapping: !project.snapping })}><Magnet size={16} /></IconButton>
              <button type="button" className="small-button snap-value" disabled={!!proposal} aria-label="Set snap increment"
                aria-haspopup="dialog" onClick={() => setSnapDraft(String(project.snap))}>{project.snap} cm</button>
            </div>
            <div className="canvas-divider" />
            <IconButton label="Zoom out" onClick={() => zoom(0.8)}><Minus size={15} /></IconButton>
            <IconButton label="Zoom in" onClick={() => zoom(1.25)}><Plus size={15} /></IconButton>
            <IconButton label="Zoom to fit" shortcut="0" onClick={() => {
              if (proposalReview && proposal) setView(centeredView(proposal.area, size))
              else fit()
            }}><Maximize size={15} /></IconButton>
          </div>
        </div>
        <Canvas svg={svg} host={host} project={visibleProject} size={size} view={view} tool={proposal ? 'hand' : tool} placingPrefab={!!placingPrefab}
          panning={panning || space} selected={selected} proposal={proposalReview?.changes} draft={draft} range={liveRange?.box}
          marquee={marquee} polygon={polygon} cursor={cursor} onDown={pointerDown} onMove={pointerMove}
          onUp={pointerUp} onCancel={pointerCancel} onLeave={() => {
            if (!gesture.current) {
              setCursor(null)
              if (placingPrefab) setDraft(undefined)
            }
          }}
          onDouble={() => { if (!proposal && tool === 'polygon') polygonFinish() }} />
        <div className="canvas-bottom-label"><span className="legend-mark" /> {project.showGrid ? project.grid + ' cm grid' : 'Grid hidden'}</div>
        {notice && <div className="toast" role="status">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={14} /></button></div>}
      </div>
      <aside className="sidebar" aria-label={proposal ? 'Proposal review' : 'Editing panels'}>
        {proposal ? <ProposalPanel review={proposal.review} stale={proposalStale} onApply={applyProposal}
          onBack={() => endProposal('edit')} onCancel={() => endProposal('discard')} /> : <>
        <section className="layer-panel">
          <header className="panel-heading">
            <button className="heading-toggle" aria-expanded={showLayers} onClick={() => setShowLayers(!showLayers)}>
              {showLayers ? <ChevronDown size={13} /> : <ChevronRight size={13} />} Layers
            </button>
            <IconButton label="Add layer" onClick={() => {
              const layer = makeLayer('New layer')
              commit({ ...project, layers: [...project.layers, layer] }); selectLayer(layer.id); setShowLayers(true)
            }}><Plus size={16} /></IconButton>
          </header>
          {showLayers && <>
            <div className="layer-list">
              {[...project.layers].reverse().map(layer => <div className={`layer-row ${layer.id === active.id ? 'current' : ''}`}
                key={layer.id}>
                <button className="layer-name" type="button" aria-pressed={layer.id === active.id}
                  onClick={() => selectLayer(layer.id)}>
                  <span className={'layer-marker layer-' + layer.id}><Layers size={13} /></span><span>{layer.name}</span>
                </button>
                <IconButton label={(layer.visible ? 'Hide ' : 'Show ') + layer.name}
                  onClick={() => changeLayer({ visible: !layer.visible }, layer.id)}>{layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}</IconButton>
                <IconButton label={(layer.locked ? 'Unlock ' : 'Lock ') + layer.name}
                  onClick={() => changeLayer({ locked: !layer.locked }, layer.id)}>{layer.locked ? <LockKeyhole size={13} /> : <UnlockKeyhole size={13} />}</IconButton>
              </div>)}
            </div>
            <div className="layer-settings" key={active.id}>
              <NameField label="Layer name" value={active.name} onCommit={name => changeLayer({ name })} />
              <div className="layer-controls">
                <Field label="Layer opacity" value={active.opacity * 100} min={0} max={100} suffix="%"
                  onCommit={n => changeLayer({ opacity: n / 100 })} />
                <IconButton label="Raise layer" disabled={project.layers.at(-1)?.id === active.id} onClick={() => reorderLayer(1)}><ArrowUp size={15} /></IconButton>
                <IconButton label="Lower layer" disabled={project.layers[0].id === active.id} onClick={() => reorderLayer(-1)}><ArrowDown size={15} /></IconButton>
                <IconButton label="Delete layer" disabled={project.layers.length === 1} onClick={() => setLayerDelete(active.id)}><Trash2 size={14} /></IconButton>
              </div>
            </div>
          </>}
        </section>
        <Inspector key={selected.length === 1 ? selected[0].id : tool} selected={selected} layer={active}
          range={liveRange?.box} style={shownToolStyle} tool={tool} paintBorder={paintBorder} onPaintBorder={setPaintBorder}
          onStyle={patch => {
            if (selected.length === 1) commit(editShapes(project, selection, s => ({ ...s, ...patch })))
            else setStyles(current => ({ ...current, [styleKey]: { ...shownToolStyle, ...patch } }))
          }}
          onShape={patch => commit(editShapes(project, selection, s => ({ ...s, ...patch })))}
          onLock={toggleLock} onCalibrate={() => {
            setCalibrate(selected[0].id); setNotice('Drag between two points with a known distance.')
          }}
          onPaint={() => updateCells('fill')} onConvert={() => updateCells('convert')} onDelete={removeSelected}
          onGroup={ungroup => {
            const group = ungroup ? undefined : uid()
            commit(editShapes(project, selection, s => ({ ...s, group })))
          }} onDuplicate={duplicate} onArrange={action => {
            if (selectedUnlocked.length >= (action === 'horizontal' || action === 'vertical' ? 3 : 2)) {
              commit(arrange(project, selectedUnlocked, action))
            }
          }} onZ={front => commit(changeZ(project, selection, front))} />
        </>}
      </aside>
    </main>
    <footer className="statusbar">
      <span className="mode"><span />{proposal ? 'Proposal review' : calibrate ? 'Image calibration' : toolName}</span>
      <span className="status-hint">{proposal ? 'Drag to pan · Scroll to zoom' : hint}</span>
      <div className="status-spacer" />
      <span className="coordinates">{coordinate ? `X ${round(coordinate.x).toFixed(1)} · Y ${round(coordinate.y).toFixed(1)} cm` : 'X — · Y — cm'}</span>
      {dimension && <span>{lengthLabel(dimension.w)} × {lengthLabel(dimension.h)}</span>}
      <span className="zoom-readout" aria-label="Zoom level">{Math.round(view.scale / 2 * 100)}%</span>
      <label className="status-grid"><Grid2X2 size={13} /> <select aria-label="Grid resolution" disabled={!!proposal} value={project.grid}
        onChange={e => commit({ ...project, grid: Number(e.target.value) })}>
        {grids.map(g => <option key={g} value={g}>{g} cm</option>)}
      </select></label>
    </footer>
    <input ref={jsonInput} type="file" accept="application/json,.json" data-testid="project-file" hidden onChange={e => {
      const file = e.target.files?.[0]; if (file) void openJson(file); e.target.value = ''
    }} />
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" data-testid="image-file" hidden onChange={e => {
      const file = e.target.files?.[0]; if (file) void openImage(file); e.target.value = ''
    }} />
    {snapDraft !== undefined && <Modal title="Set snap increment" close={() => setSnapDraft(undefined)} submit={() => {
      const snap = Number(snapDraft)
      if (!Number.isFinite(snap) || snap < 0.0001 || snap > Number.MAX_SAFE_INTEGER) return
      if (snap !== project.snap) commit({ ...project, snap })
      setSnapDraft(undefined)
    }} action="Set increment">
      <p>Set the spacing for vector drawing and movement. The display grid and cell size use their own setting.</p>
      <label>Snap increment (cm)<input autoFocus type="number" min="0.0001" max={Number.MAX_SAFE_INTEGER}
        step="0.0001" required value={snapDraft} onChange={event => setSnapDraft(event.target.value)} /></label>
    </Modal>}
    {proposalOpen && <Modal title="Preview proposed changes" close={() => {
      setProposalOpen(false); setProposalText(''); setProposalError('')
    }} submit={previewProposal} action="Preview changes">
      <ProposalInput value={proposalText} error={proposalError} exportProject={() => saveJson(project)}
        onChange={text => { setProposalText(text); setProposalError('') }} />
    </Modal>}
    {openConfirm && <Modal title={openConfirm === 'new' ? 'Create a new project' : 'Open the bathroom example'}
      close={() => setOpenConfirm(undefined)} submit={() => { replace(openConfirm === 'new' ? blankProject() : bathroomExample()); setOpenConfirm(undefined) }}
      action={openConfirm === 'new' ? 'Create project' : 'Open example'}>
      <p>The new plan becomes the active local project. Save a project file first if you need a portable copy of this plan.</p>
      <button className="small-button" type="button" onClick={() => saveJson(project)}><Save size={14} /> Save current project</button>
    </Modal>}
    {saveAs && <Modal title="Save project as" close={() => setSaveAs(false)} submit={() => {
      const next = { ...project, name: saveName.trim() || project.name }
      commit(next); saveJson(next); setSaveAs(false); setNotice('Project file downloaded')
    }} action="Download JSON">
      <label>Project name<input autoFocus value={saveName} onChange={e => setSaveName(e.target.value)} /></label>
    </Modal>}
    {calibration && <Modal title="Calibrate reference image" close={() => setCalibration(undefined)} submit={applyCalibration} action="Apply scale">
      <p>The drawn segment currently measures {lengthLabel(calibration.measured)}.</p>
      <label>Known distance (cm)<input autoFocus type="number" min="0.0001" step="any" required
        value={calibrationLength} onChange={e => setCalibrationLength(e.target.value)} /></label>
    </Modal>}
    {layerDelete && <Modal title="Delete layer" close={() => setLayerDelete(undefined)} submit={() => {
      const layers = project.layers.filter(l => l.id !== layerDelete)
      if (layers.length) { commit({ ...project, layers }); selectLayer(layers.at(-1)!.id) }
      setLayerDelete(undefined)
    }} action="Delete layer">
      <p>All objects and paint on {project.layers.find(l => l.id === layerDelete)?.name} will be removed. You can undo this action.</p>
    </Modal>}
  </div>
}

function Modal({ title, children, close, submit, action }: {
  title: string; children: React.ReactNode; close: () => void; submit: () => void; action: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); close() }}>
    <form onSubmit={e => { e.preventDefault(); submit() }}>
      <header><h2>{title}</h2><IconButton label="Close dialog" onClick={close}><X size={18} /></IconButton></header>
      <div className="dialog-content">{children}</div>
      <footer><button className="small-button" type="button" onClick={close}>Cancel</button>
        <button className="export-button" type="submit">{action}</button></footer>
    </form>
  </dialog>
}
