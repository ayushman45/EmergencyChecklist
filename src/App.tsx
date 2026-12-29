import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CHECKLISTS, byId, itemCount, type Checklist } from './lib/checklists'
import { percent, type Row } from './lib/match'
import { PASS, isDone, markLearned, saveMock, saveScore, setExactOrder, useStore, type Kind } from './lib/store'
import { MODELS, installedModel, loadModel, removeModel } from './lib/stt'
import { decline, installMeaning, removeMeaning, useMeaning, wasDeclined } from './lib/meaning'
import { ORDER, swapsIn } from './lib/order'
import { Line, Review, TESTS, shuffle } from './components/tests'

const read = () => location.hash.replace(/^#\/?/, '').split('/')
function useRoute() {
  const [r, set] = useState(read)
  useEffect(() => {
    const f = () => { set(read()); scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return r
}
const go = (path: string) => { location.hash = '/' + path }
const NAMES: Record<Kind, string> = { arrange: 'Arrange', write: 'Write', speak: 'Voice' }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function Page({ title, back, right, children }: { title: string; back?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header>
        {back !== undefined && <a href={'#/' + back} aria-label="Back">‹</a>}
        <h1>{title}</h1>
        {right}
      </header>
      <main>{children}</main>
    </>
  )
}

function Home() {
  const s = useStore()
  const done = CHECKLISTS.filter((c) => isDone(s, c.id)).length
  const next = CHECKLISTS.find((c) => !isDone(s, c.id))
  const groups = [...new Set(CHECKLISTS.map((c) => c.group))]
  return (
    <Page title="Archer Drill" right={<span className="mono">{done}/{CHECKLISTS.length}</span>}>
      <InstallHint />
      <SmartOffer />
      {next && (
        <a className="up-next" href={'#/learn/' + next.id}>
          <span>{done ? 'Next checklist' : 'Start here'}</span>
          <strong>{next.title}</strong>
        </a>
      )}
      <section>
        <h2>Full mocks</h2>
        <nav className="mocks">
          <a href="#/mock/arrange">Arrange</a>
          <a href="#/mock/write">Written</a>
          <a href="#/mock/speak">Voice <small>beta</small></a>
        </nav>
      </section>
      {groups.map((g) => (
        <section key={g}>
          <h2>{g}</h2>
          <ul className="card lists">
            {CHECKLISTS.filter((c) => c.group === g).map((c) => {
              const b = s.best[c.id] ?? {}
              return (
                <li key={c.id}>
                  <h3><a href={'#/learn/' + c.id}>{c.title}</a></h3>
                  <nav className="jump" aria-label={c.title}>
                    <a href={'#/learn/' + c.id} className={s.learned.includes(c.id) ? 'ok' : ''}>Learn{s.learned.includes(c.id) && ' ✓'}</a>
                    <a href={'#/test/arrange/' + c.id} className={(b.arrange ?? 0) >= PASS ? 'ok' : ''}>Arrange{b.arrange !== undefined && ` ${b.arrange}%`}</a>
                    <a href={'#/test/write/' + c.id} className={(b.write ?? 0) >= PASS ? 'ok' : ''}>Write{b.write !== undefined && ` ${b.write}%`}</a>
                    <a href={'#/test/speak/' + c.id} className={(b.speak ?? 0) >= PASS ? 'ok' : ''}>Speak{b.speak !== undefined && ` ${b.speak}%`}</a>
                  </nav>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <Settings />
      <p className="legal">
        Study aid only. PA-28-181 Archer III card, Issue 01 Rev 00, 01 June 2024. In the aircraft, use your current approved checklist.
      </p>
    </Page>
  )
}

/** Asked once on the home screen. After "Not now" it lives in Settings. */
function SmartOffer() {
  const m = useMeaning()
  if (m.state === 'ready' || wasDeclined()) return null
  if (m.state === 'loading') return <p className="hint" role="status">{loadingText(m.mb)}</p>
  return (
    <section className="offer">
      <h2>Mark written answers better?</h2>
      <p>Install a small AI model on this phone (up to 37 MB, once). It understands answers in your own words and works offline. Without it, answers are marked strictly on key words.</p>
      {m.error && <p className="error" role="alert">{m.error}</p>}
      <div className="row">
        <button className="primary" onClick={installMeaning}>Install</button>
        <button className="secondary" onClick={decline}>Not now</button>
      </div>
    </section>
  )
}
const loadingText = (mb: number) => `Setting up the AI model${mb ? `: ${Math.round(mb)} of 23 MB` : ''}. You can keep studying.`

function Settings() {
  const { exactOrder } = useStore()
  const m = useMeaning()
  return (
    <section className="settings">
      <h2>Settings</h2>
      <fieldset className="pick">
        <legend>Step order in tests</legend>
        <label><input type="radio" name="order" checked={!exactOrder} onChange={() => setExactOrder(false)} /><span>Flexible<small>Some steps can swap</small></span></label>
        <label><input type="radio" name="order" checked={exactOrder} onChange={() => setExactOrder(true)} /><span>Exact<small>As printed on the card</small></span></label>
      </fieldset>
      <div className="ai">
        <h3>AI marking</h3>
        {m.state === 'ready' && <><p>On. Works offline.</p><button className="link" onClick={removeMeaning}>Remove from phone</button></>}
        {m.state === 'loading' && <p role="status">{loadingText(m.mb)}</p>}
        {m.state === 'off' && <>
          <p>Off. Written answers are marked strictly on key words.</p>
          {m.error && <p className="error">{m.error}</p>}
          <button className="link" onClick={installMeaning}>Install (up to 37 MB)</button>
        </>}
      </div>
      <p className="hint">App version: {new Date(__BUILT__).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
    </section>
  )
}

function InstallHint() {
  const [ask, setAsk] = useState<any>(null)
  const [hidden, hide] = useState(() => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone)
  useEffect(() => {
    const f = (e: Event) => { e.preventDefault(); setAsk(e) }
    const installed = () => hide(true)
    addEventListener('beforeinstallprompt', f)
    addEventListener('appinstalled', installed)
    return () => { removeEventListener('beforeinstallprompt', f); removeEventListener('appinstalled', installed) }
  }, [])
  const ios = /iPhone|iPad/.test(navigator.userAgent)
  if (hidden || (!ask && !ios)) return null
  return ask
    ? <button className="secondary" onClick={() => ask.prompt()}>Install on this phone</button>
    : <p className="hint">To install: tap Share, then Add to Home Screen.</p>
}

/** One item at a time: recall the action, then reveal it. Then the whole card. */
function Learn({ list }: { list: Checklist }) {
  const items = useMemo(() => list.sections.flatMap((s) => s.items.map((item) => ({ item, section: s.title }))), [list])
  const [n, setN] = useState(0)
  const [shown, setShown] = useState(false)
  const s = useStore()
  const best = s.best[list.id] ?? {}
  const finished = n >= items.length
  useEffect(() => { if (finished) markLearned(list.id) }, [finished, list.id])
  const cur = items[n]
  const advance = () => { setShown(false); setN(n + 1) }
  return (
    <Page title={list.title} back="" right={!finished && <span className="mono">{n + 1}/{items.length}</span>}>
      {!finished ? (
        <div className="flash">
          <div className="face">
            <h3 className="branch">{cur.section || 'Main items'}</h3>
            <span className="big-num">{cur.item.label}</span>
            <p className="challenge">{cur.item.name}</p>
            {cur.item.action && (shown
              ? <p className="response">{cur.item.action}</p>
              : <p className="response cover">Say the action, then check</p>)}
          </div>
          <button className="primary" onClick={() => (cur.item.action && !shown ? setShown(true) : advance())}>
            {cur.item.action && !shown ? 'Show action' : n === items.length - 1 ? 'See the full checklist' : 'Next item'}
          </button>
          <div className="row">
            <button className="link" disabled={!n} onClick={() => { setShown(false); setN(n - 1) }}>Previous</button>
            <button className="link" onClick={() => setN(items.length)}>Full checklist</button>
          </div>
          <nav className="skip" aria-label="Skip to a test">
            <h2>Skip to a test</h2>
            <a className="secondary" href={`#/test/arrange/${list.id}`}>Arrange{best.arrange !== undefined && <small>Best {best.arrange}%</small>}</a>
            <a className="secondary" href={`#/test/write/${list.id}`}>Write{best.write !== undefined && <small>Best {best.write}%</small>}</a>
            <a className="secondary" href={`#/test/speak/${list.id}`}>Speak<small>{best.speak !== undefined ? `Best ${best.speak}%` : 'Beta'}</small></a>
          </nav>
        </div>
      ) : (
        <>
          <Card list={list} />
          <a className="primary" href={`#/test/arrange/${list.id}`}>Test 1: arrange{best.arrange !== undefined && ` (best ${best.arrange}%)`}</a>
          <a className="primary" href={`#/test/write/${list.id}`}>Test 2: write{best.write !== undefined && ` (best ${best.write}%)`}</a>
          <a className="secondary" href={`#/test/speak/${list.id}`}>Speak it, beta{best.speak !== undefined && ` (best ${best.speak}%)`}</a>
          <button className="link" onClick={() => setN(0)}>Go through it again</button>
        </>
      )}
    </Page>
  )
}

/** The full card, with the steps that may swap bracketed together. */
function Card({ list }: { list: Checklist }) {
  const info = ORDER[list.id]
  return (
    <>
      <div className="card read">
        {list.sections.map((s, i) => {
          const swaps = swapsIn(list.id, i)
          return (
            <div key={i}>
              {s.title && <h3 className="branch">{s.title}</h3>}
              <ol>
                {s.items.map((item, j) => {
                  const g = swaps.find((x) => j >= x.from && j <= x.to)
                  return (
                    <li key={j} className={g ? (g.to === j ? 'any end' : 'any') : ''}>
                      <span className="num">{item.label}</span>
                      <div>
                        <Line item={item} />
                        {g?.to === j && <p>{s.items[g.from].label} to {item.label} can go in any order. {g.why}{g.basis === 'judgement' && ' This one is an AI judgement, so ask your instructor.'}</p>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          )
        })}
      </div>
      {info?.caution && <p className="caution"><b>Check this card.</b> {info.caution}</p>}
      {info && <p className="hint"><b>Order to remember.</b> {info.fixed}</p>}
    </>
  )
}

const Score = ({ pct, note }: { pct: number; note: string }) => (
  <div className={'score ' + (pct >= PASS ? 'pass' : 'fail')} role="status"><strong>{pct}%</strong><span>{note}</span></div>
)

const STEP: Record<Kind, string> = { arrange: 'Test 1', write: 'Test 2', speak: 'Voice beta' }

function Test({ list, kind }: { list: Checklist; kind: Kind }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [run, setRun] = useState(0)
  const [voice, setVoice] = useState(false)
  const T = TESTS[kind]
  // Voice needs its model first; the test starts by itself once that is ready.
  if (kind === 'speak' && !voice)
    return (
      <Page title={list.title} back={'learn/' + list.id} right={<span>{STEP[kind]}</span>}>
        <p>Say this checklist from memory. Your phone turns speech into text by itself.</p>
        <VoiceSetup onReady={setVoice} />
      </Page>
    )
  if (!rows)
    return (
      <Page title={list.title} back={'learn/' + list.id} right={<span>{STEP[kind]}</span>}>
        <T key={run} list={list} onDone={(r) => { saveScore(list.id, kind, percent(r)); setRows(r); scrollTo(0, 0) }} />
      </Page>
    )
  const pct = percent(rows)
  const after = CHECKLISTS[CHECKLISTS.indexOf(list) + 1]
  return (
    <Page title={list.title} back="">
      <Score pct={pct} note={pct === 100 ? 'All correct' : pct >= PASS ? 'Passed. Look over the misses.' : `Not yet. ${PASS}% passes.`} />
      <div className="card"><Review rows={rows} /></div>
      {kind === 'write' && pct < 100 && <AiNote rows={rows} />}
      {pct >= PASS && (kind === 'arrange'
        ? <button className="primary" onClick={() => go('test/write/' + list.id)}>Test 2: write</button>
        : after && <button className="primary" onClick={() => go('learn/' + after.id)}>Next: {after.title}</button>)}
      <button className={pct >= PASS ? 'secondary' : 'primary'} onClick={() => { setRows(null); setRun(run + 1); scrollTo(0, 0) }}>Try again</button>
      {pct < PASS && <button className="secondary" onClick={() => go('learn/' + list.id)}>Study it again</button>}
    </Page>
  )
}

/** Says plainly whether the AI had a part in this result. */
function AiNote({ rows }: { rows: Row[] }) {
  const m = useMeaning()
  const helped = rows.filter((r) => r.byMeaning).length
  if (m.state === 'ready') return <p className="hint">AI marking is on. {helped ? `It accepted ${helped} of these, marked ≈.` : 'It did not accept any of the misses.'}</p>
  return <p className="hint">AI marking is off, so this used the stored words only. You can install it in Settings on the home screen.</p>
}

const ABOUT: Record<Kind, string> = {
  arrange: 'Random emergencies. Put every item in order. No marks until the end.',
  write: 'Random emergencies. Write every item from memory. No marks until the end.',
  speak: 'Random emergencies. Say every item aloud. Your phone turns speech into text by itself.',
}

function Mock({ kind }: { kind: Kind }) {
  const { mocks } = useStore()
  const [count, setCount] = useState(5)
  const [lists, setLists] = useState<Checklist[] | null>(null)
  const [at, setAt] = useState(0)
  const [results, setResults] = useState<Row[][]>([])
  const [start, setStart] = useState(0)
  const [now, setNow] = useState(0)
  const [voice, setVoice] = useState(false)
  const running = !!lists && at < lists.length
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [running])
  const secs = Math.max(0, Math.round((now - start) / 1000))
  const title = `${kind === 'write' ? 'Written' : NAMES[kind]} mock`

  if (!lists) {
    const past = mocks.filter((m) => m.kind === kind).slice(0, 5)
    return (
      <Page title={title} back="">
        <p>{ABOUT[kind]}</p>
        {kind === 'speak' && <VoiceSetup onReady={setVoice} />}
        <fieldset className="pick">
          <legend>How many emergencies?</legend>
          {[3, 5, 10, CHECKLISTS.length].map((n) => (
            <label key={n}><input type="radio" name="count" checked={count === n} onChange={() => setCount(n)} /><span>{n === CHECKLISTS.length ? 'All' : n}</span></label>
          ))}
        </fieldset>
        <button className="primary" disabled={kind === 'speak' && !voice} onClick={() => {
          setLists(shuffle(CHECKLISTS).slice(0, count)); setAt(0); setResults([]); setStart(Date.now()); setNow(Date.now()); scrollTo(0, 0)
        }}>Start mock</button>
        {past.length > 0 && <>
          <h2>Recent</h2>
          <ul className="card past">
            {past.map((m) => <li key={m.at}><span>{new Date(m.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, {m.count} emergencies</span><span className="mono">{clock(m.seconds)}  {m.pct}%</span></li>)}
          </ul>
        </>}
      </Page>
    )
  }
  if (running) {
    const T = TESTS[kind]
    const list = lists[at]
    return (
      <Page title={list.title} right={<span className="mono">{at + 1}/{lists.length}  {clock(secs)}</span>}>
        <T key={at} list={list} last={at === lists.length - 1 ? 'Finish mock' : 'Next emergency'} onDone={(r) => {
          const all = [...results, r]
          setResults(all)
          setAt(at + 1)
          scrollTo(0, 0)
          if (all.length === lists.length)
            saveMock({ kind, pct: percent(all.flat()), count: all.length, seconds: secs, at: Date.now() })
        }} />
        <button className="link quit" onClick={() => { if (confirm('Quit this mock? It will not be saved.')) setLists(null) }}>Quit mock</button>
      </Page>
    )
  }
  const pct = percent(results.flat())
  return (
    <Page title={title} back="">
      <Score pct={pct} note={`${lists.length} emergencies in ${clock(secs)}`} />
      {lists.map((l, i) => {
        const p = percent(results[i])
        return (
          <details key={l.id} className="card" open={p < 100 && lists.length <= 5}>
            <summary><span>{l.title}</span><span className={'mono ' + (p >= PASS ? 'good' : 'bad')}>{p}%</span></summary>
            <Review rows={results[i]} />
            {p < 100 && <a className="link" href={'#/learn/' + l.id}>Study this checklist</a>}
          </details>
        )
      })}
      <button className="primary" onClick={() => setLists(null)}>New mock</button>
    </Page>
  )
}

function VoiceSetup({ onReady }: { onReady: (ok: boolean) => void }) {
  const [installed, setInstalled] = useState(installedModel)
  const [pick, setPick] = useState<string>(MODELS[0].id)
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [mb, setMb] = useState(0)
  const [err, setErr] = useState('')
  const load = async (id: string) => {
    setState('loading'); setMb(0); setErr('')
    try {
      await loadModel(id, setMb)
      setInstalled(id); setState('ready'); onReady(true)
    } catch (e) {
      setErr(navigator.onLine ? `Voice could not be set up. ${e instanceof Error ? e.message : ''}` : 'You are offline. Connect once to download the voice model.')
      setState('error')
    }
  }
  useEffect(() => { if (installed) void load(installed) }, [])
  const model = MODELS.find((m) => m.id === (installed ?? pick))!
  if (state === 'ready')
    return (
      <div className="voice">
        <p className="good">{model.name} voice model ready. Works offline.</p>
        <button className="link" onClick={async () => { await removeModel(); setInstalled(null); setState('idle'); onReady(false) }}>Remove from phone</button>
      </div>
    )
  if (state === 'loading')
    return (
      <div className="voice" role="status">
        <p>{installed ? 'Loading voice model…' : mb >= model.size * 0.97 ? 'Preparing…' : `Downloading ${Math.round(mb)} of about ${model.size} MB…`}</p>
        <progress max={model.size} value={installed ? undefined : mb} />
      </div>
    )
  return (
    <div className="voice">
      <p>Install a voice model once (plus a 14 MB engine). After that it works offline and your recordings stay on this phone.</p>
      <fieldset className="pick models">
        <legend>Voice model</legend>
        {MODELS.map((m) => (
          <label key={m.id}><input type="radio" name="model" checked={pick === m.id} onChange={() => setPick(m.id)} /><span>{m.name}, {m.size} MB<small>{m.hint}</small></span></label>
        ))}
      </fieldset>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="secondary" onClick={() => load(pick)}>{err ? 'Try again' : 'Install voice model'}</button>
    </div>
  )
}

export default function App() {
  const [view, a, b] = useRoute()
  const list = byId(view === 'learn' ? a : b)
  if (view === 'learn' && list) return <Learn key={a} list={list} />
  if (view === 'test' && list && a in TESTS) return <Test key={a + b} list={list} kind={a as Kind} />
  if (view === 'mock' && a in TESTS) return <Mock key={a} kind={a as Kind} />
  return <Home />
}
