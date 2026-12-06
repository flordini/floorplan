import { editShapes, editable, type Project, type Shape } from './project'

export const geometryKeys = ['x', 'y', 'w', 'h', 'rotation'] as const
type GeometryKey = typeof geometryKeys[number]
type Geometry = Pick<Shape, GeometryKey>
export type ProposedChange = { before: Shape; after: Shape; layerName: string; fields: GeometryKey[] }
export type ProposalReview = { proposed: Project; changes: ProposedChange[] }
export const maxProposalBytes = 128 * 1024
const maxEdits = 100

export const geometryLabels: Record<GeometryKey, string> = {
  x: 'X position', y: 'Y position', w: 'Width', h: 'Height', rotation: 'Rotation',
}

export const assistantInstructions = `Use my attached Floorplan Studio project JSON to propose the requested layout changes. Return only a JSON object in this format:

{
  "format": "floorplan-proposal",
  "version": 1,
  "edits": [
    {
      "objectId": "<copy the object id exactly>",
      "expected": { "x": 172.5, "y": 12, "w": 73.5, "h": 42, "rotation": 0 },
      "set": { "x": 168.25, "rotation": 15 }
    }
  ]
}

Copy all five expected numbers from the target object in the attached project. The numbers above are examples. Use set for only the fields that should change. Use centimeters for x, y, w and h, and clockwise degrees for rotation. X increases rightward and Y increases downward. X and Y describe the unrotated bounding box. Rotation is about the object's center.

List each object once. Target existing objects on visible, unlocked layers and skip locked objects. This format supports geometry changes only. Keep all unrequested objects and dimensions in place. Return JSON without Markdown fences.`

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function exactKeys(value: Record<string, unknown>, keys: readonly string[]) {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

function parseGeometry(value: unknown, full: true): Geometry
function parseGeometry(value: unknown, full: false): Partial<Geometry>
function parseGeometry(value: unknown, full: boolean): Partial<Geometry> {
  if (!object(value) || (full && !exactKeys(value, geometryKeys)) || !Object.keys(value).length) {
    throw Error(full ? 'Expected geometry must contain x, y, w, h and rotation.' : 'Set must contain at least one geometry field.')
  }
  for (const [field, amount] of Object.entries(value)) {
    if (!geometryKeys.some(key => key === field)) throw Error(`Unsupported geometry field “${field}”.`)
    if (typeof amount !== 'number' || !Number.isFinite(amount) || Math.abs(amount) > Number.MAX_SAFE_INTEGER) {
      throw Error(`${field} must be a finite number within the supported precision.`)
    }
    if ((field === 'w' || field === 'h') && amount < 0) throw Error(`${field} must be nonnegative.`)
  }
  return value
}

function validateDimensions(before: Shape, patch: Partial<Geometry>, after: Shape) {
  if (patch.w === undefined && patch.h === undefined) return
  if (before.points?.length) {
    const first = before.points[0]
    const xSpan = after.w > 0 && before.points.some(p => p.x !== first.x)
    const ySpan = after.h > 0 && before.points.some(p => p.y !== first.y)
    if (before.kind === 'polygon' ? !xSpan || !ySpan : !xSpan && !ySpan) {
      throw Error('The new dimensions would collapse the geometry.')
    }
    if ((patch.w && !xSpan) || (patch.h && !ySpan)) throw Error('This object has no point span on the requested axis.')
  } else if (after.w <= 0 || after.h <= 0) {
    throw Error('The new width and height must be greater than zero.')
  }
}

export function reviewProposal(project: Project, text: string): ProposalReview {
  if (text.length > maxProposalBytes || new TextEncoder().encode(text).length > maxProposalBytes) {
    throw Error('The proposal must be 128 KB or smaller.')
  }
  let value: unknown
  try { value = JSON.parse(text) } catch { throw Error('Enter a valid JSON proposal.') }
  if (!object(value) || !exactKeys(value, ['format', 'version', 'edits']) ||
    value.format !== 'floorplan-proposal' || value.version !== 1 || !Array.isArray(value.edits)) {
    throw Error('Use the floorplan-proposal version 1 format with an edits array.')
  }
  if (!value.edits.length || value.edits.length > maxEdits) throw Error(`A proposal must contain 1–${maxEdits} edits.`)

  const objects = new Map(project.layers.flatMap(layer => layer.objects.map(shape => [shape.id, { layer, shape }] as const)))
  const replacements = new Map<string, Shape>()
  const changes: ProposedChange[] = value.edits.map((edit: unknown, index) => {
    try {
      if (!object(edit) || !exactKeys(edit, ['objectId', 'expected', 'set']) || typeof edit.objectId !== 'string') {
        throw Error('Each edit needs an objectId, expected geometry and set values.')
      }
      const target = objects.get(edit.objectId)
      if (!target) throw Error(`Object ID “${edit.objectId}” is missing from this project.`)
      const { layer, shape: before } = target
      if (!editable(layer) || before.locked) throw Error(`“${before.name}” is locked or on a hidden layer.`)
      if (replacements.has(before.id)) throw Error(`“${before.name}” is listed more than once.`)

      const expected = parseGeometry(edit.expected, true)
      if (geometryKeys.some(key => before[key] !== expected[key])) {
        throw Error(`“${before.name}” has changed. Export the latest project and regenerate the proposal.`)
      }
      const patch = parseGeometry(edit.set, false)
      const after = { ...before, ...patch }
      const fields = geometryKeys.filter(key => before[key] !== after[key])
      if (!fields.length) throw Error(`“${before.name}” has no changed geometry.`)
      validateDimensions(before, patch, after)
      replacements.set(before.id, after)
      return { before, after, fields, layerName: layer.name }
    } catch (error) {
      throw Error(`Edit ${index + 1}. ${(error as Error).message}`)
    }
  })
  const proposed = editShapes(project, [...replacements.keys()], shape => replacements.get(shape.id) ?? shape)
  return { proposed, changes }
}
