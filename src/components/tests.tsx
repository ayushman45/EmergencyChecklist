import { useEffect, useMemo, useRef, useState, type PointerEvent as Press } from 'react'
import { itemText, type Checklist, type Item } from '../lib/checklists'
import { markArranged, markSpoken, markWritten, type Placed, type Row } from '../lib/match'
import { rangesFor } from '../lib/order'
import { useStore } from '../lib/store'
import { reviewRows } from '../lib/meaning'
import { transcribe } from '../lib/stt'

type Props = { list: Checklist; onDone: (rows: Row[]) => void; last?: string }

export function shuffle<T>(a: readonly T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

const flat = (list: Checklist) =>
  list.sections.flatMap((s) => s.items.map((item) => ({ item, section: s.title })))

export function Line({ item }: { item: Item }) {
  return (
    <span className="line">
      <span>{item.name}</span>
      {item.action && <><i aria-hidden="true" /><b>{item.action}</b></>}
    </span>
  )
}

/** Tap the items in the order you would do them. Tap a placed one to send it back. */
export function Arrange({ list, onDone, last = 'Check my order' }: Props) {
  const rows = useMemo(() => flat(list), [list])
  const pool = useMemo(() => {
    const ids = rows.map((_, i) => i)
    let s = shuffle(ids)
    for (let n = 0; n < 9 && s.every((x, i) => x === i); n++) s = shuffle(ids)
    return s
  }, [rows])
  const { exactOrder } = useStore()
  const [slots, setSlots] = useState<(number | null)[]>(() => rows.map(() => null))
  const next = slots.indexOf(null)
  const nextRef = useRef<HTMLLIElement>(null)
  useEffect(() => { nextRef.current?.scrollIntoView({ block: 'nearest' }) }, [next])

  const put = (slot: number, v: number | null) => setSlots((s) => s.map((x, i) => (i === slot ? v : x)))
  const submit = () => {
    let from = 0
    onDone(list.sections.flatMap((s, si) => {
      const given = s.items.map((_, i) => rows[slots[from + i]!].item)
      from += s.items.length
      return rowsOf(s.title, s.items, markArranged(given, s.items, rangesFor(list, si, exactOrder)), given.map(itemText))
    }))
  }

  return (
    <div className="arrange">
      <ol className="slots">
        {rows.map(({ item, section }, i) => (
          <li key={i} ref={i === next ? nextRef : undefined}>
            {section && section !== rows[i - 1]?.section && <h3 className="branch">{section}</h3>}
            <div className={'slot' + (i === next ? ' next' : '')}>
              <span className="num">{item.label}</span>
              {slots[i] === null
                ? <span className="hole">{i === next ? 'Tap the next item below' : ''}</span>
                : <button onClick={() => put(i, null)} aria-label={`Remove ${itemText(rows[slots[i]!].item)}`}>
                    <Line item={rows[slots[i]!].item} />
                  </button>}
            </div>
          </li>
        ))}
      </ol>
      <div className="tray">
        {next < 0
          ? <button className="primary" onClick={submit}>{last}</button>
          : <div className="pool">
              {pool.filter((p) => !slots.includes(p)).map((p) => (
                <button key={p} onClick={() => put(next, p)}><Line item={rows[p].item} /></button>
              ))}
            </div>}
      </div>
    </div>
  )
}

/**
 * Hold a row to move it, or drag it by its handle. Rows stay put on screen and their contents move,
 * so the finger always stays on the row it started from.
 */
function useRowDrag(move: (section: number, from: number, to: number) => void) {
  const [held, setHeld] = useState<string | null>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const press = (e: Press<HTMLElement>, section: number, index: number, now: boolean) => {
    if (e.button || stop.current) return
    const field = e.target as HTMLInputElement
    // Holding text you are editing should still select it.
    if (!now && field === document.activeElement && field.value) return
    const rows = [...e.currentTarget.closest('fieldset')!.querySelectorAll<HTMLElement>('.slot')]
    const startX = e.clientX
    const startY = e.clientY
    let at = index
    let active = false
    const begin = () => {
      active = true
      setHeld(`${section}-${at}`)
      navigator.vibrate?.(15)
    }
    const timer = setTimeout(begin, now ? 0 : 380)
    const onMove = (m: PointerEvent) => {
      if (!active) {
        // A moving finger is scrolling, not holding.
        if (!now && Math.hypot(m.clientX - startX, m.clientY - startY) > 9) finish()
        return
      }
      const tray = innerHeight - 70
      if (m.clientY < 90) scrollBy(0, -10)
      else if (m.clientY > tray) scrollBy(0, 10)
      const to = rows.findIndex((r) => m.clientY < r.getBoundingClientRect().bottom)
      const target = to < 0 ? rows.length - 1 : to
      if (target !== at) {
        move(section, at, target)
        at = target
        setHeld(`${section}-${at}`)
      }
    }
    const noScroll = (t: TouchEvent) => { if (active && t.cancelable) t.preventDefault() }
    const noMenu = (c: Event) => c.preventDefault()
    const finish = () => {
      clearTimeout(timer)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', finish)
      removeEventListener('pointercancel', finish)
      removeEventListener('touchmove', noScroll)
      removeEventListener('touchend', noScroll)
      removeEventListener('contextmenu', noMenu)
      stop.current = null
      setHeld(null)
    }
    stop.current = finish
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', finish)
    addEventListener('pointercancel', finish)
    addEventListener('touchmove', noScroll, { passive: false })
    addEventListener('touchend', noScroll, { passive: false })
    addEventListener('contextmenu', noMenu)
  }
  return { held, press }
}

/** Type each item from memory. */
export function Write({ list, onDone, last = 'Check my answers' }: Props) {
  const [text, setText] = useState<string[][]>(() => list.sections.map((s) => s.items.map(() => '')))
  const form = useRef<HTMLFormElement>(null)
  const { exactOrder } = useStore()
  const move = (section: number, from: number, to: number) =>
    setText((t) => t.map((r, a) => {
      if (a !== section || to < 0 || to >= r.length) return r
      const n = [...r]
      n.splice(to, 0, ...n.splice(from, 1))
      return n
    }))
  const { held, press } = useRowDrag(move)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (busy) return
    setBusy(true)
    onDone(await reviewRows(list.sections.flatMap((s, si) => rowsOf(s.title, s.items, markWritten(text[si], s.items, rangesFor(list, si, exactOrder)), text[si]))))
  }
  return (
    <form
      ref={form} className="write"
      onSubmit={(e) => {
        e.preventDefault()
        // The keyboard's Next key moves on; only the last line submits.
        const inputs = [...form.current!.querySelectorAll('input')]
        const i = inputs.indexOf(document.activeElement as HTMLInputElement)
        if (i >= 0 && i < inputs.length - 1) inputs[i + 1].focus()
        else submit()
      }}
    >
      <p className="hint">Key words are enough, like “fuel selector closed”. Spelling slips are fine.</p>
      <p className="hint">Forgot a step? Hold an empty row and drag it up to make space.</p>
      {list.sections.map((s, si) => (
        <fieldset key={si}>
          {s.title && <legend className="branch">{s.title}</legend>}
          {s.items.map((item, i) => (
            <div key={i} className={'slot' + (held === `${si}-${i}` ? ' held' : '')} onPointerDown={(e) => press(e, si, i, false)}>
              <span className="num">{item.label}</span>
              <input
                value={text[si][i]} aria-label={`${s.title} item ${item.label}`}
                onChange={(e) => setText((t) => t.map((r, a) => (a === si ? r.map((x, b) => (b === i ? e.target.value : x)) : r)))}
                autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="next"
              />
              {s.items.length > 1 && (
                <button
                  type="button" className="grip" aria-label={`Move item ${item.label}. Use the up and down arrow keys.`}
                  onPointerDown={(e) => { e.stopPropagation(); press(e, si, i, true) }}
                  onKeyDown={(e) => {
                    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
                    if (!by) return
                    e.preventDefault()
                    move(si, i, i + by)
                    form.current!.querySelectorAll('fieldset')[si].querySelectorAll<HTMLElement>('.grip')[i + by]?.focus()
                  }}
                ><i /><i /><i /></button>
              )}
            </div>
          ))}
        </fieldset>
      ))}
      <button type="button" className="primary" disabled={busy} onClick={submit}>{busy ? 'Checking…' : last}</button>
    </form>
  )
}

const rowsOf = (section: string, items: Item[], marks: Placed[], given: string[]): Row[] =>
  marks.map(({ item, ...m }, i) => ({ ...m, section, label: items[i].label, expected: item, given: given[i] }))

/** Say each part of the checklist aloud. One recording per part. */
export function Speak({ list, onDone, last = 'Check my answers' }: Props) {
  const { exactOrder } = useStore()
  const [part, setPart] = useState(0)
  const [heard, setHeard] = useState<string[]>([])
  const [phase, setPhase] = useState<'ready' | 'recording' | 'working' | 'heard'>('ready')
  const [error, setError] = useState('')
  const [secs, setSecs] = useState(0)
  const rec = useRef<MediaRecorder | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      rec.current?.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])
  useEffect(() => {
    if (phase !== 'recording') return
    const from = Date.now()
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - from) / 1000)
      setSecs(s)
      if (s >= 90) rec.current?.stop()
    }, 250)
    return () => clearInterval(t)
  }, [phase])

  const start = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true } })
      if (!alive.current) return stream.getTracks().forEach((t) => t.stop())
      const chunks: Blob[] = []
      const r = new MediaRecorder(stream)
      r.ondataavailable = (e) => chunks.push(e.data)
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        if (!alive.current) return
        setPhase('working')
        try {
          const text = await transcribe(new Blob(chunks, { type: r.mimeType }))
          if (!alive.current) return
          setHeard((h) => list.sections.map((_, i) => (i === part ? text : h[i] ?? '')))
          setPhase('heard')
        } catch (e) {
          if (!alive.current) return
          setError(`Could not read that recording. ${e instanceof Error ? e.message : ''}`)
          setPhase('ready')
        }
      }
      rec.current = r
      setSecs(0)
      r.start()
      setPhase('recording')
    } catch {
      setError('The microphone is blocked. Allow it for this app in your browser or phone settings, then try again.')
    }
  }
  const s = list.sections[part]
  const isLast = part === list.sections.length - 1
  const go = () => {
    if (!isLast) { setPart(part + 1); setPhase('ready'); return }
    onDone(list.sections.flatMap((x, i) => {
      const marks = markSpoken(heard[i] ?? '', x.items, rangesFor(list, i, exactOrder))
      return rowsOf(x.title, x.items, marks, marks.map((m) => m.given))
    }))
  }
  return (
    <div className="speak">
      <h3 className="branch">{s.title || 'Main items'}</h3>
      <p className="hint">Say {s.items.length === 1 ? 'the item' : `all ${s.items.length} items in order`}, for example “fuel selector closed”.</p>
      {phase === 'working' && <p className="status" role="status">Listening back on your phone…</p>}
      {phase === 'heard' && (
        <label className="heard">
          <span>What I heard. Fix any misheard words.</span>
          <textarea
            rows={4} value={heard[part]} placeholder="Nothing. Try again, closer to the phone." spellCheck={false}
            onChange={(e) => setHeard((h) => h.map((x, i) => (i === part ? e.target.value : x)))}
          />
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {phase === 'recording'
        ? <button className="mic on" onClick={() => rec.current?.stop()}>Stop <span className="mono">{secs}s</span></button>
        : phase !== 'working' && <button className={phase === 'heard' ? 'secondary' : 'mic'} onClick={start}>{phase === 'heard' ? 'Record again' : 'Record'}</button>}
      {phase === 'heard' && <button className="primary" onClick={go}>{isLast ? last : `Next: ${list.sections[part + 1].title}`}</button>}
      {phase === 'ready' && <button className="link" onClick={go}>Skip this part</button>}
    </div>
  )
}

export const TESTS = { arrange: Arrange, write: Write, speak: Speak }

export function Review({ rows }: { rows: Row[] }) {
  return (
    <ol className="review">
      {rows.map((r, i) => (
        <li key={i}>
          {r.section && r.section !== rows[i - 1]?.section && <h3 className="branch">{r.section}</h3>}
          <div className={'mark ' + (r.byMeaning ? 'meaning' : r.verdict)}>
            <span className="num" aria-label={r.verdict}>{r.byMeaning ? '≈' : r.verdict === 'correct' ? '✓' : r.verdict === 'partial' ? '½' : '✕'}</span>
            <div>
              <Line item={r.expected} />
              {r.swapped && r.verdict === 'correct' && <p>Not the card’s order, but these steps can swap.</p>}
              {(r.verdict !== 'correct' || r.byMeaning) && <p>{r.note}{r.given && <>. You gave: <q>{r.given}</q></>}</p>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
