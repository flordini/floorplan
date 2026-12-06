import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { Project } from '../src/project'

const recoveryKey = 'floorplan-studio.project.v1'
async function project(page: Page): Promise<Project> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), recoveryKey)
}
async function at(page: Page, x: number, y: number) {
  return page.getByTestId('world').evaluate((element, point) => {
    const matrix = (element as unknown as SVGGraphicsElement).getScreenCTM()!
    const position = new DOMPoint(point.x, point.y).matrixTransform(matrix)
    return { x: position.x, y: position.y }
  }, { x, y })
}
async function drag(page: Page, x: number, y: number, endX: number, endY: number) {
  const a = await at(page, x, y), b = await at(page, endX, endY)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 12 })
  await page.mouse.up()
}
async function clickAt(page: Page, x: number, y: number) {
  const point = await at(page, x, y)
  await page.mouse.click(point.x, point.y)
}
async function blank(page: Page) {
  await page.getByRole('button', { name: 'Project menu' }).click()
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByRole('button', { name: 'Create project' }).click()
}
async function edit(page: Page, label: string, value: string) {
  const field = page.getByRole('spinbutton', { name: label, exact: true })
  await field.fill(value)
  await field.press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Project menu' })).toContainText('Bathroom renovation')
})

test('builds a 250 × 260 cm room, edits fractional furniture, measures clearance, and recovers', async ({ page }) => {
  await blank(page)
  await page.getByRole('button', { name: 'Construction', exact: true }).click()
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await drag(page, 0, 0, 250, 0)
  await drag(page, 250, 0, 250, 260)
  await drag(page, 250, 260, 0, 260)
  await drag(page, 0, 260, 0, 0)
  const walls = (await project(page)).layers.find(l => l.id === 'construction')!.objects
  expect(walls.map(s => [s.w, s.h, s.rotation])).toEqual([[250, 8, 0], [260, 8, 90], [250, 8, 180], [260, 8, -90]])
  expect(walls.every(wall => !wall.points && wall.strokeWidth === 0)).toBe(true)
  await page.getByRole('button', { name: 'Furniture and objects', exact: true }).click()
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click()
  await drag(page, 40, 40, 110, 80)
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await clickAt(page, 60, 60)
  await edit(page, 'Width', '73.5')
  await edit(page, 'Height', '42')
  await drag(page, 60, 60, 80, 70)
  await edit(page, 'Rotation', '30')
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click()
  let furniture = (await project(page)).layers.find(l => l.id === 'furniture')!.objects
  expect(furniture.map(s => [s.x, s.y, s.w, s.h, s.rotation]))
    .toEqual([[60, 50, 73.5, 42, 30], [70, 60, 73.5, 42, 30]])
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  expect((await project(page)).layers.find(l => l.id === 'furniture')!.objects).toHaveLength(1)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await page.getByRole('button', { name: 'Measurements and annotations', exact: true }).click()
  await page.getByRole('button', { name: 'Measure distance', exact: true }).click()
  await drag(page, 250, 70, 140, 70)
  await expect(page.getByText('1.1 m', { exact: true })).toBeVisible()
  await page.getByLabel('Grid resolution').selectOption('5')
  await page.reload()
  await expect(page.getByLabel('Grid resolution')).toHaveValue('5')
  const recovered = await project(page)
  furniture = recovered.layers.find(l => l.id === 'furniture')!.objects
  expect(furniture).toHaveLength(2)
  expect(furniture[0].w).toBe(73.5)
  expect(recovered.layers.find(l => l.id === 'construction')!.objects).toEqual(walls)
})

test('paints, moves, copies and converts cells independently from the grid', async ({ page }) => {
  await blank(page)
  await page.getByRole('button', { name: 'Floor surfaces', exact: true }).click()
  await page.getByRole('button', { name: 'Paint cells', exact: true }).click()
  await page.getByLabel('Draw cell borders').check()
  await drag(page, 5, 5, 35, 5)
  const floor = async () => (await project(page)).layers.find(l => l.id === 'floor')!
  const original = (await floor()).paint
  expect(original).toHaveLength(4)
  await page.getByLabel('Grid resolution').selectOption('5')
  expect((await floor()).paint).toEqual(original)
  await page.getByRole('button', { name: 'Select cells', exact: true }).click()
  await drag(page, 2, 2, 38, 8)
  await drag(page, 3, 3, 3, 23)
  expect((await floor()).paint.every(p => p.y === 20)).toBe(true)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Control+v')
  expect((await floor()).paint.some(p => p.y === 25)).toBe(true)
  await page.getByRole('button', { name: 'Convert to objects' }).click()
  const converted = await floor()
  expect(converted.objects).toHaveLength(4)
  expect(converted.objects.every(s => s.h === 10)).toBe(true)
  await page.keyboard.press('Control+z')
  expect((await floor()).objects).toHaveLength(0)
})

test('round-trips JSON and downloads usable SVG and PNG', async ({ page }) => {
  const original = await project(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  let saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Project file JSON' }).click()
  const json = await saved
  const contents = await readFile(await json.path())
  expect(JSON.parse(contents.toString())).toEqual(original)
  await blank(page)
  await page.getByTestId('project-file').setInputFiles({ name: 'bathroom.json', mimeType: 'application/json', buffer: contents })
  await expect(page.getByRole('button', { name: 'Project menu' })).toContainText(original.name)
  expect(await project(page)).toEqual(original)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Vector drawing SVG' }).click()
  const svg = await readFile(await (await saved).path(), 'utf8')
  expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
  expect(svg).toContain('SHOWER')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Raster image PNG' }).click()
  const png = await readFile(await (await saved).path())
  expect(png.subarray(1, 4).toString()).toBe('PNG')
})

test('adds, renames, hides, locks and undoes custom layers', async ({ page }) => {
  await page.getByRole('button', { name: 'Add layer' }).click()
  const name = page.getByRole('textbox', { name: 'Layer name' })
  await name.fill('Cabinet alternatives')
  await name.press('Enter')
  await edit(page, 'Layer opacity', '63')
  await page.getByRole('button', { name: 'Hide Cabinet alternatives' }).click()
  await page.getByRole('button', { name: 'Lock Cabinet alternatives' }).click()
  expect((await project(page)).layers.at(-1)).toMatchObject({ visible: false, locked: true, opacity: 0.63 })
  await page.getByRole('button', { name: 'Lower layer' }).click()
  await page.getByRole('button', { name: 'Delete layer', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete layer' }).click()
  await expect(page.getByRole('button', { name: 'Cabinet alternatives', exact: true })).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('button', { name: 'Cabinet alternatives', exact: true })).toBeVisible()
})

test('calibrates and locks an embedded reference image', async ({ page }) => {
  await blank(page)
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 40; canvas.height = 20
    const context = canvas.getContext('2d')!
    context.fillStyle = '#abc123'
    context.fillRect(0, 0, 40, 20)
    return canvas.toDataURL().split(',')[1]
  })
  await page.getByTestId('image-file').setInputFiles({ name: 'reference.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') })
  await expect(page.getByRole('button', { name: 'Calibrate scale' })).toBeVisible()
  await page.getByRole('button', { name: 'Calibrate scale' }).click()
  await drag(page, 100, 130, 150, 130)
  await page.getByLabel('Known distance (cm)').fill('100')
  await page.getByRole('button', { name: 'Apply scale' }).click()
  await page.getByRole('button', { name: 'Lock object', exact: true }).click()
  const reference = (await project(page)).layers.find(l => l.id === 'reference')!.objects[0]
  expect(reference.w).toBeCloseTo(440, 2)
  expect(reference.h).toBeCloseTo(220, 2)
  expect(reference.locked).toBe(true)
  expect(reference.src).toMatch(/^data:image\/webp;base64,/)
})

test('reloads the production app offline under the Pages project path', async ({ page, context }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (navigator.serviceWorker.controller) return
    await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Project menu' })).toContainText('Bathroom renovation')
  await page.getByLabel('Grid resolution').selectOption('20')
  await expect(page.getByLabel('Grid resolution')).toHaveValue('20')
})

test('reviews a proposal file and commits only an accepted batch', async ({ page }) => {
  const base = await project(page)
  const furniture = base.layers.find(layer => layer.id === 'furniture')!
  const [vanity, storage] = ['Vanity', 'Tall storage'].map(name => furniture.objects.find(object => object.name === name)!)
  const edit = ({ id: objectId, x, y, w, h, rotation }: typeof vanity, set: Record<string, number>) =>
    ({ objectId, expected: { x, y, w, h, rotation }, set })
  const proposal = JSON.stringify({
    format: 'floorplan-proposal', version: 1, edits: [
      edit(vanity, { x: 168.25, rotation: 15 }),
      edit(storage, { y: 172.5 }),
    ],
  })
  const open = async () => {
    await page.getByRole('button', { name: 'Project menu' }).click()
    await page.getByRole('button', { name: 'Preview proposed changes' }).click()
  }
  const input = page.getByRole('textbox', { name: 'Proposal JSON' })
  const preview = page.getByRole('button', { name: 'Preview changes', exact: true })
  const panel = page.getByRole('region', { name: 'Proposed changes' })

  await open()
  await input.fill(JSON.stringify(base))
  await preview.click()
  await expect(page.getByRole('alert')).toContainText('floorplan-proposal version 1')
  await page.getByLabel('Proposal file').setInputFiles({
    name: 'layout-option.json', mimeType: 'application/json', buffer: Buffer.from(proposal),
  })
  await expect(input).toHaveValue(proposal)
  await preview.click()
  await expect(panel).toContainText('Vanity')
  await expect(panel).toContainText('172.5 → 168.25 cm')
  await expect(page.locator('[data-proposal-outline="current"]')).toHaveCount(2)
  await expect(page.locator('[data-proposal-outline="proposed"]')).toHaveCount(2)
  await page.keyboard.press('Delete')
  expect(await project(page)).toEqual(base)

  await panel.getByRole('button', { name: 'Edit proposal' }).click()
  await expect(input).toHaveValue(proposal)
  await preview.click()
  await panel.getByRole('button', { name: 'Discard' }).click()
  await expect(panel).toHaveCount(0)
  expect(await project(page)).toEqual(base)

  await open()
  await input.fill(proposal)
  await preview.click()
  await panel.getByRole('button', { name: 'Apply 2 changes' }).click()
  const next = await project(page)
  const objects = next.layers.find(layer => layer.id === 'furniture')!.objects
  expect(objects.find(object => object.id === vanity.id)).toMatchObject({ x: 168.25, rotation: 15, w: 73.5 })
  expect(objects.find(object => object.id === storage.id)).toMatchObject({ y: 172.5 })
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  expect(await project(page)).toEqual(base)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  expect(await project(page)).toEqual(next)
})

test('sets a fractional snap increment independently of the display grid', async ({ page }) => {
  await blank(page)
  const setting = page.getByRole('button', { name: 'Set snap increment' })
  await setting.click()
  await page.getByLabel('Snap increment (cm)').fill('2.5')
  await page.getByRole('button', { name: 'Set increment', exact: true }).click()
  await expect(setting).toHaveText('2.5 cm')
  await expect(page.getByLabel('Grid resolution')).toHaveValue('10')
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click()
  await drag(page, 12.4, 17.4, 28, 32.35)
  const shapes = (await project(page)).layers.find(layer => layer.id === 'furniture')!.objects
  expect(shapes[0]).toMatchObject({ x: 12.5, y: 17.5, w: 15, h: 15 })
  await page.getByLabel('Grid resolution').selectOption('20')
  await expect(setting).toHaveText('2.5 cm')
  await page.reload()
  await expect(setting).toHaveText('2.5 cm')
  await expect(page.getByLabel('Grid resolution')).toHaveValue('20')
})

test('drags shape edge midpoints to resize one dimension at a time', async ({ page }) => {
  await blank(page)
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click()
  await drag(page, 40, 40, 120, 100)
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await clickAt(page, 80, 70)
  const objects = async () => (await project(page)).layers.find(layer => layer.id === 'furniture')!.objects
  await expect(page.locator('[data-handle="e"]')).toBeVisible()
  await expect(page.locator('[data-handle="nw"]')).toBeVisible()
  await drag(page, 120, 70, 140, 100)
  expect((await objects())[0]).toMatchObject({ x: 40, y: 40, w: 100, h: 60 })
  await drag(page, 90, 40, 120, 20)
  expect((await objects())[0]).toMatchObject({ x: 40, y: 20, w: 100, h: 80 })
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  expect((await objects())[0]).toMatchObject({ x: 40, y: 40, w: 100, h: 60 })
})

test('places an editable door and exports its exact resized swing', async ({ page }) => {
  await blank(page)
  await page.getByRole('button', { name: 'Construction', exact: true }).click()
  await page.getByRole('button', { name: 'Prefabs', exact: true }).click()
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await clickAt(page, 80, 120)
  const door = page.locator('[data-name="Door"]')
  const arc = door.locator('[data-door-swing]')
  await expect(arc).toHaveAttribute('d', 'M 80 0 A 80 80 0 0 1 0 80')
  await edit(page, 'Opening width', '73.5')
  await page.getByLabel('Hinge side').selectOption('right')
  await page.getByLabel('Swing direction').selectOption('above')
  await edit(page, 'Rotation', '90')
  await expect(arc).toHaveAttribute('d', 'M 73.5 0 A 73.5 73.5 0 0 1 0 73.5')
  await expect(door.locator('[data-door-leaf]')).toHaveAttribute('d', 'M 0 0 L 0 73.5')
  const model = (await project(page)).layers.find(layer => layer.id === 'construction')!.objects[0]
  expect(model).toMatchObject({ kind: 'prefab', x: 80, y: 115, w: 73.5, h: 10, rotation: 90,
    prefab: { type: 'door', hinge: 'right', swing: 'above', angle: 90 } })

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  expect((await project(page)).layers.find(layer => layer.id === 'construction')!.objects[0].rotation).toBe(0)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await page.reload()
  await expect(arc).toHaveAttribute('d', 'M 73.5 0 A 73.5 73.5 0 0 1 0 73.5')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Vector drawing SVG' }).click()
  expect(await readFile(await (await saved).path(), 'utf8')).toContain('M 73.5 0 A 73.5 73.5 0 0 1 0 73.5')
})

test('configures window panes, vanity basins, and shower fittings after placement', async ({ page }) => {
  await blank(page)
  const insert = async (name: string, x: number, y: number) => {
    await page.getByRole('button', { name: 'Prefabs', exact: true }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await clickAt(page, x, y)
  }
  await insert('Window', 60, 20)
  await page.getByLabel('Panes', { exact: true }).selectOption('4')
  await expect(page.locator('[data-name="Window"] [data-prefab-divider]')).toHaveCount(3)
  await insert('Vanity', 20, 60)
  await page.getByLabel('Basins', { exact: true }).selectOption('2')
  await expect(page.locator('[data-name="Vanity"] [data-prefab-basin]')).toHaveCount(2)
  await edit(page, 'Width', '85.5')
  await expect(page.locator('[data-name="Vanity"] [data-prefab-basin]')).toHaveCount(2)
  await insert('Shower', 130, 100)
  await page.getByLabel('Front screen').selectOption('open')
  await page.getByLabel('Drain position').selectOption('rear')
  await expect(page.locator('[data-name="Shower"] [data-prefab-screen]')).toHaveCount(0)
  const shapes = (await project(page)).layers.find(layer => layer.id === 'furniture')!.objects
  expect(shapes.map(shape => shape.prefab)).toEqual([
    { type: 'window', panes: 4 }, { type: 'vanity', basins: 2 }, { type: 'shower', screen: 'open', drain: 'rear' },
  ])
})

test('searches and filters all bathroom prefabs and places vector parts as one editable object', async ({ page }) => {
  await blank(page)
  await page.getByRole('button', { name: 'Prefabs', exact: true }).click()
  const library = page.getByRole('dialog', { name: 'Bathroom prefab library' })
  const search = library.getByRole('searchbox', { name: 'Search prefabs' })
  await expect(library.getByRole('button', { name: 'Shower', exact: true })).toBeVisible()
  await expect(library.locator('[aria-live]')).toHaveText('111 prefabs')
  await search.fill('glass box')
  await expect(library.getByRole('button', { name: 'Glass shower enclosure', exact: true })).toBeVisible()
  await search.fill('linear drains')
  await expect(library.locator('[aria-live]')).toHaveText('1 prefab')
  await library.getByRole('combobox', { name: 'Prefab category' }).selectOption('Laundry & utility')
  await expect(library.getByText('No prefabs match your search.')).toBeVisible()
  await search.fill('')
  await expect(library.getByRole('button', { name: 'Front-load washer', exact: true })).toBeVisible()
  await library.getByRole('combobox', { name: 'Prefab category' }).selectOption('all')
  await search.fill('freestanding bathtub')
  const tub = library.getByRole('button', { name: 'Freestanding bathtub', exact: true })
  await expect(tub.locator('ellipse')).toHaveCount(3)
  await tub.click()
  await clickAt(page, 40, 50)
  const drawing = page.locator('[data-name="Freestanding bathtub"]')
  await expect(drawing.locator('ellipse')).toHaveCount(3)
  await edit(page, 'Width', '175.5')
  await edit(page, 'Rotation', '15')
  await page.reload()
  await expect(drawing.locator('ellipse')).toHaveCount(3)
  const layer = (await project(page)).layers.find(item => item.id === 'furniture')!
  expect(layer.objects).toHaveLength(1)
  expect(layer.objects[0]).toMatchObject({ w: 175.5, h: 75, rotation: 15, prefab: { type: 'fixture', fixture: 'freestanding-tub' } })
})

test('draws a rectangular wall and edits thickness without using the stroke', async ({ page }) => {
  await blank(page)
  await page.getByRole('button', { name: 'Construction', exact: true }).click()
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await edit(page, 'Wall thickness', '15.5')
  await drag(page, 60, 60, 60, 180)
  await page.getByRole('button', { name: 'Select', exact: true }).click()
  await clickAt(page, 60, 110)
  const wall = page.locator('[data-name="Wall"]')
  await expect(wall.locator('rect')).toHaveAttribute('height', '15.5')
  await expect(wall.locator('rect')).toHaveAttribute('stroke-width', '0')
  await edit(page, 'Thickness', '22')
  await expect(wall.locator('rect')).toHaveAttribute('height', '22')
  expect((await project(page)).layers.find(item => item.id === 'construction')!.objects[0])
    .toMatchObject({ w: 120, h: 22, rotation: 90, strokeWidth: 0 })
})
