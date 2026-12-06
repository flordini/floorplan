import { useLayoutEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { DrawingObject } from './drawing'
import { fixtureCategories, fixtureIds, fixtures, type FixtureCategory } from './fixture-catalog'
import { bounds, corners } from './geometry'
import { doorSwingPoints, prefabTypes, type PrefabKey, type PrefabType } from './prefab-model'
import { newPrefab } from './project'
import { IconButton } from './ui'

const core: Record<PrefabType, { category: FixtureCategory; search: string }> = {
  door: { category: 'Openings & partitions', search: 'hinged swing porta' },
  window: { category: 'Openings & partitions', search: 'glazing panes janela vidro' },
  vanity: { category: 'Toilets & basins', search: 'sink cabinet basin gabinete lavatorio' },
  shower: { category: 'Baths & showers', search: 'complete shower enclosure box chuveiro ralo' },
}
const catalog = [...prefabTypes.map(key => ({ key, ...core[key] })), ...fixtureIds.map(key => ({
  key, category: fixtures[key].category, search: fixtures[key].search,
}))].map(entry => {
  const shape = newPrefab(entry.key, { x: 0, y: 0 })
  const box = shape.prefab?.type === 'door'
    ? bounds([...corners(shape), ...doorSwingPoints(shape, shape.prefab)])
    : shape
  const padding = Math.max(box.w, box.h) * 0.1
  return { ...entry, shape, viewBox: [box.x - padding, box.y - padding, box.w + 2 * padding, box.h + 2 * padding].join(' ') }
})
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

export function PrefabLibrary({ onChoose, onClose }: {
  onChoose: (key: PrefabKey) => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  const visible = catalog.filter(entry => {
    if (category !== 'all' && entry.category !== category) return false
    const index = normalize(`${entry.shape.name} ${entry.category} ${entry.search}`)
    return words.every(word => index.includes(word) ||
      (word.length > 3 && word.endsWith('s') && index.includes(word.slice(0, -1))))
  })
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = 0 }, [query, category])
  return <dialog className="prefab-library" aria-label="Bathroom prefab library" ref={dialog}
    onCancel={event => { event.preventDefault(); onClose() }}>
    <header><h2>Bathroom prefabs</h2><IconButton label="Close prefab library" onClick={onClose}><X size={18} /></IconButton></header>
    <div className="catalog-controls">
      <label className="catalog-search"><Search size={15} aria-hidden="true" />
        <input type="search" aria-label="Search prefabs" placeholder="Search bathtubs, drains, showerheads…" autoFocus
          value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter' && visible.length === 1) onChoose(visible[0].key)
          }} />
      </label>
      <select aria-label="Prefab category" value={category} onChange={event => setCategory(event.target.value)}>
        <option value="all">All categories</option>
        {fixtureCategories.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </div>
    <div className="catalog-results" ref={scroll}>
      {fixtureCategories.map(group => {
        const entries = visible.filter(entry => entry.category === group)
        if (!entries.length) return null
        return <section key={group} className="catalog-section">
          <h3>{group}</h3>
          <div className="catalog-grid">{entries.map(({ key, shape, viewBox }) =>
            <button type="button" className="catalog-card" key={key} aria-label={shape.name} onClick={() => onChoose(key)}>
              <svg viewBox={viewBox} aria-hidden="true"><DrawingObject shape={shape} /></svg>
              <span>{shape.name}</span><small>{shape.w} × {shape.h} cm</small>
            </button>)}</div>
        </section>
      })}
      {!visible.length && <p className="catalog-empty">No prefabs match your search.</p>}
    </div>
    <footer><span aria-live="polite">{visible.length} {visible.length === 1 ? 'prefab' : 'prefabs'}</span></footer>
  </dialog>
}
