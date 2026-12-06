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
  expect(walls.map(s => [s.w, s.h])).toEqual([[250, 0], [0, 260], [250, 0], [0, 260]])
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
