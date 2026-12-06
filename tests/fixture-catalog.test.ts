import { expect, it } from 'vitest'
import { fixtureCategories, fixtureIds, fixtures } from '../src/fixture-catalog'
import { blankProject, newPrefab, parseProject } from '../src/project'

it('validates every bathroom prefab and preserves its primitive-backed identity in project files', () => {
  const project = blankProject()
  const layer = project.layers[0]
  for (const id of fixtureIds) {
    const definition = fixtures[id]
    expect(fixtureCategories).toContain(definition.category)
    expect(definition.primitives.length).toBeGreaterThan(1)
    expect(definition.w).toBeGreaterThan(0)
    expect(definition.h).toBeGreaterThan(0)
    const shape = newPrefab(id, { x: 15, y: 20 })
    expect(shape).toMatchObject({
      name: definition.name, w: definition.w, h: definition.h, prefab: { type: 'fixture', fixture: id },
    })
    layer.objects.push(shape)
  }
  expect(parseProject(JSON.stringify(project))).toEqual(project)
  const malformed = JSON.parse(JSON.stringify(project))
  malformed.layers[0].objects[0].prefab.fixture = 'unknown-fixture'
  expect(() => parseProject(JSON.stringify(malformed))).toThrow('invalid')
})
