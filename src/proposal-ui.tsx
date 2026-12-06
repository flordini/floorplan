import { useEffect, useRef, useState } from 'react'
import { ClipboardCopy, Download, FileUp } from 'lucide-react'
import { assistantInstructions, geometryLabels, maxProposalBytes, type ProposalReview } from './proposal'

export function ProposalInput({ value, error, onChange, exportProject }: {
  value: string; error: string; onChange: (text: string) => void; exportProject: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [showInstructions, setShowInstructions] = useState(false)
  const [reading, setReading] = useState(false)

  async function loadFile(file: File) {
    if (file.size > maxProposalBytes) { setMessage('Choose a proposal file that is 128 KB or smaller.'); return }
    setReading(true)
    onChange('')
    setMessage('')
    try {
      onChange(await file.text())
    } catch {
      setMessage('This file could not be read. You can paste the proposal instead.')
    } finally {
      setReading(false)
    }
  }
  async function copyInstructions() {
    try {
      await navigator.clipboard.writeText(assistantInstructions)
      setMessage('Assistant instructions copied.')
    } catch {
      setShowInstructions(true)
      setMessage('Select and copy the instructions below.')
    }
  }

  return <div className="proposal-input">
    <p>Give your assistant the current project JSON and the instructions below. Paste or load the proposal it returns.</p>
    <div className="mini-actions">
      <button type="button" className="small-button" onClick={exportProject}><Download size={14} /> Download project JSON</button>
      <button type="button" className="small-button" onClick={() => void copyInstructions()}><ClipboardCopy size={14} /> Copy assistant instructions</button>
    </div>
    <details open={showInstructions} onToggle={event => setShowInstructions(event.currentTarget.open)}>
      <summary>Assistant instructions and JSON example</summary>
      <textarea aria-label="Assistant instructions" readOnly value={assistantInstructions} />
    </details>
    <label>Proposal JSON<textarea autoFocus spellCheck={false} required value={value} disabled={reading}
      aria-invalid={!!error} onChange={event => onChange(event.target.value)} /></label>
    <input ref={fileInput} type="file" accept=".json,application/json" aria-label="Proposal file" hidden
      onChange={event => {
        const file = event.currentTarget.files?.[0]
        if (file) void loadFile(file)
        event.currentTarget.value = ''
      }} />
    <button type="button" className="small-button" disabled={reading} onClick={() => fileInput.current?.click()}>
      <FileUp size={14} /> Load proposal file
    </button>
    {message && <p className="proposal-message" role="status">{message}</p>}
    {error && <p className="proposal-error" role="alert">{error}</p>}
  </div>
}

export function ProposalPanel({ review, stale, onApply, onBack, onCancel }: {
  review: ProposalReview; stale: boolean; onApply: () => void; onBack: () => void; onCancel: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return <section className="proposal-panel" aria-label="Proposed changes">
    <header className="panel-heading"><h2 tabIndex={-1} ref={heading}>Proposed changes</h2></header>
    <div className="proposal-details">
      <div className="proposal-legend"><span>Current</span><span>Proposed</span></div>
      {stale && <p className="proposal-error" role="alert">The project changed during review. Preview the proposal again.</p>}
      <ul className="proposal-changes">
        {review.changes.map(({ before, after, fields, layerName }) => <li key={before.id}>
          <strong>{before.name}</strong>
          <small>{layerName}</small>
          <dl>{fields.map(field => <div key={field}>
            <dt>{geometryLabels[field]}</dt>
            <dd>{before[field]} → {after[field]} {field === 'rotation' ? '°' : 'cm'}</dd>
          </div>)}</dl>
        </li>)}
      </ul>
    </div>
    <footer className="proposal-actions">
      <div className="mini-actions">
        <button type="button" className="small-button" onClick={onBack}>Edit proposal</button>
        <button type="button" className="small-button" onClick={onCancel}>Discard</button>
      </div>
      <button type="button" className="export-button" disabled={stale} onClick={onApply}>Apply {review.changes.length === 1 ? 'change' : `${review.changes.length} changes`}</button>
    </footer>
  </section>
}
