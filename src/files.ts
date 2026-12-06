import { parseProject, type Project } from './project'

const storageKey = 'floorplan-studio.project.v1'
export function recover() {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(storageKey)
    return { project: raw ? parseProject(raw) : null, warning: '' }
  } catch {
    if (raw) {
      try { localStorage.setItem(storageKey + '.recovery', raw) } catch { /* Preserve the original if storage is full. */ }
    }
    return { project: null, warning: 'Local recovery could not be read. Automatic saving is paused until the project changes.' }
  }
}
export const persist = (project: Project) => localStorage.setItem(storageKey, JSON.stringify(project))
export const fileName = (name: string) => name.trim().replace(/[^\p{Letter}\p{Number}._-]+/gu, '-').replace(/^-|-$/g, '') || 'floorplan'
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export const saveJson = (project: Project) => download(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), fileName(project.name) + '.json')

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(Error('The image could not be decoded.'))
    image.src = url
  })
}
export async function importImage(file: File) {
  if (!/^(image\/(png|jpeg|webp|gif|bmp))$/.test(file.type)) throw Error('Choose a PNG, JPEG, WebP, GIF, or BMP image.')
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const scale = Math.min(1, 2200 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw Error('This browser cannot import images.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { src: canvas.toDataURL('image/webp', 0.9), aspect: canvas.width / canvas.height }
  } finally {
    URL.revokeObjectURL(url)
  }
}
export async function savePng(svg: string, name: string, width: number, height: number) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = await loadImage(url)
    const canvas = document.createElement('canvas')
    const scale = Math.min(3, 4096 / Math.max(width, height))
    canvas.width = Math.ceil(width * scale)
    canvas.height = Math.ceil(height * scale)
    const context = canvas.getContext('2d')
    if (!context) throw Error('PNG export is unavailable in this browser.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw Error('PNG export failed.')
    download(blob, fileName(name) + '.png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
