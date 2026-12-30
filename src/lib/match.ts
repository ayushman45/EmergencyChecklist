// Marks a typed or spoken answer on its major words, not the exact sentence.
import { CHECKLISTS, itemText, type Item } from './checklists'
import { orders, permutations, type Range } from './order'

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, tree: 3, four: 4, five: 5, fife: 5, six: 6, seven: 7,
  eight: 8, nine: 9, niner: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

// Abbreviations and word forms, folded to one spelling.
const CANON: Record<string, string> = {
  batt: 'battery', bat: 'battery', batteries: 'battery', emerg: 'emergency', emer: 'emergency',
  eng: 'engine', alt: 'alternator', alternater: 'alternator', chk: 'check', checked: 'check',
  temp: 'temperature', qty: 'quantity', param: 'parameter', fwd: 'forward', forwards: 'forward',
  reqd: 'require', req: 'require', required: 'require', needed: 'require',
  closed: 'close', shut: 'close', opened: 'open', selected: 'select', reduced: 'reduce', reducing: 'reduce',
  decrease: 'reduce', decreased: 'reduce', lower: 'reduce', increased: 'increase', applied: 'apply',
  activated: 'activate', retracted: 'retract', unlatched: 'unlatch', pulled: 'pull', practicable: 'practical',
  maximum: 'max', immediate: 'immediately', armed: 'arm', extinguish: 'extinguished', extinguised: 'extinguished',
  continued: 'continue', stabilise: 'stabilize', stabilised: 'stabilize', stabilized: 'stabilize',
  mast: 'master', prac: 'practical', pract: 'practical', practically: 'practical', ops: 'operation', mstr: 'master', amp: 'ammeter', cb: 'breaker', stby: 'standby', lite: 'light', lights: 'lighting', respond: 'respond', responding: 'respond',
  change: 'change', prop: 'propeller', prepared: 'prepare', land: 'land', tripped: 'trip', airspeed: 'speed',
  break: 'brake', firm: 'firmly', cool: 'cold', demister: 'defroster', defrost: 'defroster', defog: 'defroster',
  normally: 'normal', nor: 'normal', automatic: 'auto', sec: 'second', instrument: 'instrument', instmnt: 'instrument',
}

// How speech recognition tends to mishear these words.
const HEARD: [RegExp, string][] = [
  [/\b(fade ?(deck|ec|eck|x)|fay ?deck|f\.?a\.?d\.?e\.?c\.?|fadek|fedex|faded)\b/g, 'fadec'],
  [/\b(idol|idyll|idled|i'll)\b/g, 'idle'], [/\bbreaks?\b/g, 'brakes'], [/\b(flabs?|flats|claps)\b/g, 'flaps'],
  [/\b(feel|fuels|few'll|full) (selector|pump|quantity)\b/g, 'fuel $2'], [/\b(vence|vance|vets|events)\b/g, 'vents'],
  [/\bbuzz\b/g, 'bus'], [/\bp\.? ?f\.? ?d\.?\b/g, 'pfd'], [/\bover speed(ing)?\b/g, 'overspeed'],
  [/\bstand by\b/g, 'standby'], [/\bun ?latched?\b/g, 'unlatch'], [/\bforce (be|bee)\b/g, 'force b'],
]

const PLURAL = /(?<=[a-z]{3})(?<![su])s$/

function word(w: string): string {
  if (CANON[w]) return CANON[w]
  const single = w.replace(PLURAL, '')
  return CANON[single] ?? single
}

/** "seven three" -> 73, "thirteen thousand" -> 13000, "one three thousand" -> 13000 */
function numbers(tokens: string[]): string[] {
  const out: string[] = []
  let i = 0
  while (i < tokens.length) {
    let digits = ''
    let j = i
    while (j < tokens.length) {
      const t = tokens[j]
      if (t in TENS) {
        const next = SMALL[tokens[j + 1]]
        const unit = next >= 1 && next <= 9 ? next : 0
        digits += TENS[t] + unit
        j += unit ? 2 : 1
        break
      }
      if (t in SMALL) { digits += SMALL[t]; j++; if (SMALL[t] > 9) break; continue }
      if (/^\d$/.test(t)) { digits += t; j++; continue }
      if (/^\d+$/.test(t) && !digits) { digits = t; j++; break }
      break
    }
    if (digits) {
      let value = Number(digits)
      while (tokens[j] === 'hundred' || tokens[j] === 'thousand') value *= tokens[j++] === 'hundred' ? 100 : 1000
      out.push(String(value))
      i = j
    } else out.push(tokens[i++])
  }
  return out
}

export function tokenize(raw: string, spoken = false): string[] {
  let t = raw.toLowerCase().replace(/[’`]/g, "'")
  if (spoken) for (const [re, to] of HEARD) t = t.replace(re, to)
  t = t
    .replace(/\bshut[\s-]+(it )?down\b/g, 'shutdown')
    // Saying what not to do can be the right answer: "don't overspeed", "do not exceed 100".
    .replace(/\b(do not|don'?t|never|not|no|without|prevent)\s+(?!avoid)((let|allow|go|get|the|it|any|an?|to|into|propeller|prop|engine|aircraft)\s+)*over[\s-]?speed(ing)?\b/g, 'avoid overspeed')
    .replace(/\b(do not|don'?t|never|not)\s+((go|fly|be|get)\s+)?(exceed|above|over|more than|faster than)\b/g, 'below')
    .replace(/^\s*(\d{1,2}|[a-h])\s*[.)]\s+/, '') // "1. thrust lever"
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/(\d+)\s*k\b/g, '$1000')
    .replace(/\bnon[\s-]*ess(ential)?\b/g, 'nonessential')
    .replace(/\bover[\s-]speed/g, 'overspeed').replace(/\bair[\s-]speed/g, 'airspeed')
    .replace(/\bstand[\s-]by\b/g, 'standby').replace(/\bun[\s-]latch/g, 'unlatch')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  return t ? numbers(t.split(' ')).map(word) : []
}

type Groups = string[][]
const parse = (keys: string): Groups =>
  keys.split('&').map((g) => g.split('|').map((k) => tokenize(k)[0]))

type Compiled = { name: Groups; action: Groups; own: Set<string>; orderedOffOn: boolean; flapSpeeds: boolean }
const cache = new WeakMap<Item, Compiled>()
function compile(item: Item): Compiled {
  let c = cache.get(item)
  if (!c) {
    const name = parse(item.nameKeys)
    const action = parse(item.actionKeys)
    c = {
      name, action,
      own: new Set([...tokenize(`${item.name} ${item.action}`), ...name.flat(), ...action.flat()]),
      orderedOffOn: item.action === 'Off then on',
      flapSpeeds: /without flaps/.test(item.action),
    }
    cache.set(item, c)
  }
  return c
}

// Saying one of these when the card says the other is a wrong action, not a slip.
const OPPOSITE: Record<string, string[]> = {
  on: ['off'], off: ['on', 'open'], open: ['close', 'off'], close: ['open', 'on'],
  increase: ['reduce'], reduce: ['increase'], possible: ['practical'], practical: ['possible'],
  asap: ['practical'], idle: ['full', 'max', 'forward'], forward: ['idle', 'reduce'], full: ['idle', 'reduce'],
  max: ['idle', 'reduce'], retract: ['extend', 'down'], cold: ['hot'], unlatch: ['latch', 'close'],
  arm: ['disarm', 'off'], steady: ['extinguished'], extinguished: ['steady'], apply: ['release'], stable: ['unstable'],
  pull: ['push', 'reset'], hold: ['release'], below: ['above', 'over', 'exceed', 'minimum'], activate: ['deactivate'], check: ['ignore'], normal: ['abnormal'],
}
const REFUSAL = new Set(['not', 'dont', 'don', 'never', 'ignore'])

// Real words are never treated as typos of each other (increase/decrease, on/off).
const VOCAB = new Set<string>([...Object.keys(OPPOSITE), ...Object.values(OPPOSITE).flat(), ...Object.values(CANON)])
for (const c of CHECKLISTS) for (const s of c.sections) for (const i of s.items) compile(i).own.forEach((w) => VOCAB.add(w))

/** Edits between two words; swapping neighbours ("flpas") counts as one. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}
const letters = (w: string) => [...w].sort().join('')

const memo = new Map<string, boolean>()
function same(typed: string, key: string): boolean {
  if (typed === key) return true
  if (key.length === 4 && !VOCAB.has(typed) && letters(typed) === letters(key)) return distance(typed, key) === 1
  if (key.length < 5 || typed.length < 4 || /\d/.test(typed + key) || VOCAB.has(typed)) return false
  const k = typed + '>' + key
  let r = memo.get(k)
  if (r === undefined) memo.set(k, (r = distance(typed, key) <= (key.length >= 8 ? 2 : 1)))
  return r
}

const hits = (tokens: string[], groups: Groups) =>
  groups.filter((g) => g.some((k) => tokens.some((t) => same(t, k)))).length

export type Verdict = 'correct' | 'partial' | 'wrong'
export type Mark = { verdict: Verdict; score: number; note: string }
const mark = (verdict: Verdict, note = ''): Mark => ({
  verdict, note, score: verdict === 'correct' ? 1 : verdict === 'partial' ? 0.5 : 0,
})

/** 73 goes with flaps up, 65 with flaps down, whichever way round it is written. */
function speedsSwapped(tokens: string[]): boolean {
  const isFlap = (t: string) => t === 'without' || t === 'with' || t === 'no' || t === 'clean'
  const seq = tokens.filter((t) => isFlap(t) || t === '73' || t === '65')
  const labelFirst = isFlap(seq[0] ?? '')
  return seq.some((t, i) => {
    if (isFlap(t)) return false
    const label = seq[labelFirst ? i - 1 : i + 1]
    if (!label || !isFlap(label)) return false
    return (label === 'with') !== (t === '65')
  })
}

// Matter even when the marked key word is a number, as in "below 100" or "reduce 55-75%".
const DIRECTION = ['below', 'reduce', 'increase']

// Naming one of these when the card does not means a different control or gauge.
const COMPONENTS = ['pump', 'pressure', 'coolant', 'oil', 'fuel', 'standby', 'prepare']

export function markTokens(tokens: string[], item: Item): Mark {
  if (!tokens.length) return mark('wrong', 'No answer')
  const c = compile(item)
  const nameHits = hits(tokens, c.name)
  const actionHits = hits(tokens, c.action)
  const nameOk = nameHits === c.name.length
  let actionOk = actionHits === c.action.length

  const wanted = [...c.action.flat(), ...DIRECTION.filter((d) => c.own.has(d))]
  const clash = tokens.some((t) => REFUSAL.has(t)) || wanted.some((k) => (OPPOSITE[k] ?? []).some((o) => !c.own.has(o) && tokens.includes(o)))
  if (c.orderedOffOn && tokens.indexOf('off') > tokens.lastIndexOf('on')) actionOk = false
  if (c.flapSpeeds && speedsSwapped(tokens)) return mark('wrong', 'Flap speeds swapped')

  // "Engine parameters" covers any gauge, so naming one there is only extra detail.
  const other = !c.own.has('parameter') && COMPONENTS.some((w) => tokens.includes(w) && !c.own.has(w))
  if (nameOk && other) return mark('wrong', 'Different item')
  const urgency = (w: string[]) => w.some((x) => tokens.includes(x))
  if (nameOk && c.own.has('practical') && urgency(['asap', 'possible', 'immediately', 'now']))
    return mark('partial', '“Possible” (ASAP) is more urgent than the card’s “practical”')
  if (nameOk && c.own.has('possible') && urgency(['practical', 'convenient', 'suitable']))
    return mark('partial', '“Practical” is less urgent than the card’s “possible”')
  if (nameOk && clash) return mark('wrong', 'Wrong action')
  if (nameOk && actionOk) return mark('correct')
  if (nameOk) return mark('partial', actionHits ? 'Action incomplete' : 'Action missing or different')
  if (nameHits && actionOk && !clash) {
    const missing = c.name.filter((g) => !hits(tokens, [g])).map((g) => g[0])
    return mark('partial', `Missing: ${missing.join(', ')}`)
  }
  return mark('wrong', 'Does not match')
}

export const markText = (text: string, item: Item) => markTokens(tokenize(text), item)

export type Row = Mark & { byMeaning?: boolean; aiAsked?: boolean; swapped?: boolean } & { section: string; label: string; expected: Item; given: string }

/** A mark plus the item it was given for, which can differ from the card's order where steps may swap. */
export type Placed = Mark & { item: Item; swapped: boolean }

/** Written answers: one line per item. A right item on the wrong line gets half, unless those steps may swap. */
export function markWritten(answers: string[], items: Item[], ranges: Range[] = []): Placed[] {
  const placed = [...items]
  for (const [from, to] of ranges) {
    const lines = answers.slice(from, to + 1)
    let best = -1
    // The card's order comes first, so it wins ties.
    for (const p of permutations(items.slice(from, to + 1))) {
      const total = p.reduce((n, item, i) => n + markText(lines[i], item).score, 0)
      if (total > best) { best = total; placed.splice(from, p.length, ...p) }
    }
  }
  return answers.map((text, i) => {
    const item = placed[i]
    const at = { item, swapped: item !== items[i] }
    const m = markText(text, item)
    if (m.verdict === 'correct' || m.note.startsWith('Missing')) return { ...m, ...at }
    const tokens = tokenize(text)
    const elsewhere = items.find((other) => other !== item && markTokens(tokens, other).verdict === 'correct')
    return { ...(elsewhere ? mark('partial', `Right item, wrong place (belongs at ${elsewhere.label})`) : m), ...at }
  })
}

/** Arranged tiles: each slot holds an item. */
export function markArranged(given: Item[], items: Item[], ranges: Range[] = []): Placed[] {
  const placed = [...items]
  for (const [from, to] of ranges) {
    // Keep each tile that belongs in this stretch where it was put; fill the rest in card order.
    const left = items.slice(from, to + 1)
    const take = (g: Item) => {
      const k = left.findIndex((x) => itemText(x) === itemText(g))
      return k < 0 ? null : left.splice(k, 1)[0]
    }
    const kept = given.slice(from, to + 1).map(take)
    kept.forEach((x, i) => { placed[from + i] = x ?? left.shift()! })
  }
  return placed.map((item, i) => ({
    ...(itemText(given[i]) === itemText(item) ? mark('correct') : mark('wrong', 'Wrong place')),
    item, swapped: itemText(item) !== itemText(items[i]),
  }))
}

/** Spoken answers: one run of words, split across the items in order for the best fit. */
export function markSpoken(transcript: string, items: Item[], ranges: Range[] = []): (Placed & { given: string })[] {
  let best: (Placed & { given: string })[] = []
  let top = -1
  for (const order of orders(items, ranges)) {
    const marks = alignSpoken(transcript, order)
    const total = marks.reduce((n, m) => n + m.score, 0)
    if (total > top) {
      top = total
      best = marks.map((m, i) => ({ ...m, item: order[i], swapped: order[i] !== items[i] }))
    }
  }
  return best
}

function alignSpoken(transcript: string, items: Item[]): (Mark & { given: string })[] {
  const tokens = tokenize(transcript, true)
  const T = tokens.length
  const N = items.length
  const MAX = 26
  type Cell = { score: number; from: number; mark: Mark | null; start: number }
  // best[i][t]: best score using items 0..i-1 and words 0..t-1
  const best: Cell[][] = Array.from({ length: N + 1 }, () =>
    Array.from({ length: T + 1 }, () => ({ score: 0, from: 0, mark: null, start: 0 })))
  for (let i = 1; i <= N; i++) {
    for (let t = 0; t <= T; t++) {
      let cell: Cell = { score: best[i - 1][t].score, from: t, mark: null, start: t }
      if (t > 0 && best[i][t - 1].score > cell.score) cell = best[i][t - 1]
      for (let s = Math.max(0, t - MAX); s < t; s++) {
        const m = markTokens(tokens.slice(s, t), items[i - 1])
        // Extra words cost a little, so each item takes the tightest stretch.
        const score = best[i - 1][s].score + m.score - (m.score ? (t - s) * 0.002 : 0)
        if (m.score && score > cell.score) cell = { score, from: s, mark: m, start: s }
      }
      best[i][t] = cell
    }
  }
  const out: (Mark & { given: string })[] = []
  let t = T
  for (let i = N; i >= 1; i--) {
    // A cell may be inherited from fewer words; find where it really ends.
    let end = t
    while (end > 0 && best[i][end - 1] === best[i][end]) end--
    const cell = best[i][end]
    if (cell.mark) {
      out.unshift({ ...cell.mark, given: tokens.slice(cell.start, end).join(' ') })
      t = cell.start
    } else {
      let said = false
      for (let s = 0; s < T && !said; s++)
        for (let e = s + 1; e <= Math.min(T, s + 8) && !said; e++)
          said = markTokens(tokens.slice(s, e), items[i - 1]).verdict === 'correct'
      out.unshift({ ...mark('wrong', said ? 'Said out of order' : 'Not heard, or wrong action'), given: '' })
      t = cell.from
    }
  }
  return out
}

export const percent = (rows: { score: number }[]) =>
  rows.length ? Math.round((rows.reduce((n, r) => n + r.score, 0) / rows.length) * 100) : 0
