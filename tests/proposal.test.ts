import { describe, expect, it } from 'vitest'
import { bathroomExample } from '../src/example'
import { record, redo, startHistory, undo } from '../src/project'
import { geometryKeys, reviewProposal } from '../src/proposal'

function fixture() {
  const project = bathroomExample()
  const layer = project.layers.find(item => item.id === 'furniture')!
  const [first, second] = layer.objects
  const edit = (shape = first, set: Record<string, unknown> = { x: 12.75, rotation: 7.5 }) => ({
    objectId: shape.id, expected: Object.fromEntries(geometryKeys.map(key => [key, shape[key]])), set,
  })
  const proposal = (...edits: ReturnType<typeof edit>[]) => JSON.stringify({ format: 'floorplan-proposal', version: 1, edits })
  return { project, layer, first, second, edit, proposal }
}

describe('proposal review', () => {
  it('previews an exact batch without changing the base and records it as one undo step', () => {
    const { project, layer, first, second, edit, proposal } = fixture()
    const review = reviewProposal(project, proposal(edit(), edit(second, { w: 74.25, h: 42.5 })))
    expect(layer.objects[0]).toBe(first)
    expect(review.changes.map(change => change.fields)).toEqual([['x', 'rotation'], ['w', 'h']])
    expect(review.changes[0].after).toMatchObject({ id: first.id, x: 12.75, rotation: 7.5 })
    expect(review.changes[1].after).toMatchObject({ id: second.id, w: 74.25, h: 42.5 })
    expect(review.proposed.layers.find(item => item.id === 'floor')).toBe(project.layers.find(item => item.id === 'floor'))
    const history = record(startHistory(project), review.proposed)
    expect(undo(history).present).toBe(project)
    expect(redo(undo(history)).present).toBe(review.proposed)
  })

  it('rejects entire batches with stale, repeated, unsupported, malformed, or missing targets', () => {
    const { project, first, second, edit, proposal } = fixture()
    const stale = edit(second)
    stale.expected.w = second.w + 1
    expect(() => reviewProposal(project, proposal(edit(), stale))).toThrow('Edit 2. “Shower drain” has changed')
    expect(() => reviewProposal(project, proposal(edit(), edit()))).toThrow('listed more than once')
    expect(() => reviewProposal(project, proposal({ ...edit(), objectId: 'missing' }))).toThrow('missing from this project')
    expect(() => reviewProposal(project, proposal(edit(first, { x: '15' })))).toThrow('finite number')
    expect(() => reviewProposal(project, proposal(edit(first, { w: 0 })))).toThrow('greater than zero')
    expect(() => reviewProposal(project, proposal(edit(first, { fill: '#ffffff' })))).toThrow('Unsupported geometry field')
    expect(() => reviewProposal(project, proposal(edit(first, { x: first.x })))).toThrow('no changed geometry')
    expect(() => reviewProposal(project, JSON.stringify(project))).toThrow('floorplan-proposal version 1')
    expect(project.layers.find(item => item.id === 'furniture')!.objects[0]).toBe(first)
  })

  it('honors visibility and object or layer locks', () => {
    const { project, layer, first, edit, proposal } = fixture()
    const text = proposal(edit())
    first.locked = true
    expect(() => reviewProposal(project, text)).toThrow('locked or on a hidden layer')
    first.locked = false
    layer.locked = true
    expect(() => reviewProposal(project, text)).toThrow('locked or on a hidden layer')
    layer.locked = false
    layer.visible = false
    expect(() => reviewProposal(project, text)).toThrow('locked or on a hidden layer')
  })
})
