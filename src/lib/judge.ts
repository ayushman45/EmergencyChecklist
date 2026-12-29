// Second opinion from a small on-device language model, for answers the key words do not recognise.
//
// The model understands wording ("cut the fuel") but cannot be trusted with opposites or numbers:
// it scores "vents closed" as nearly identical to "vents open". So it may only turn a missed answer
// into a pass, never when guard() finds an opposite, a negation or a wrong number, and only when the
// expected item beats every other item on the card and the expected item's own opposites.
import { CHECKLISTS, itemText, type Item } from './checklists'
import { tokenize } from './match'

const NEGATION = new Set(['not', 'dont', 'don', 'never', 'no', 'avoid', 'without', 'except', 'instead', 'keep', 'leave'])
const ACTIONS: [string[], string[]][] = [
  [['on', 'start', 'enable', 'engage', 'run', 'running', 'activate'], ['off', 'kill', 'stop', 'disable', 'disengage', 'cut', 'deactivate', 'shutdown']],
  [['open', 'unlatch', 'unlock'], ['close', 'latch', 'lock', 'cut', 'block', 'secure', 'seal', 'cover', 'plug']],
  [['increase', 'add', 'raise', 'more', 'faster', 'gain', 'accelerate'], ['reduce', 'less', 'slow', 'slower', 'cut', 'decelerate', 'lose', 'drop']],
  [['max', 'full', 'forward', 'advance', 'firewall', 'push'], ['idle', 'reduce', 'back', 'retard', 'close', 'cut', 'pull', 'minimum', 'min']],
  [['retract', 'up', 'raise'], ['extend', 'down', 'lower', 'deploy']],
  [['possible', 'asap', 'immediately', 'now', 'straightaway', 'quickly'], ['practical', 'convenient', 'suitable', 'able', 'later', 'destination', 'whenever', 'eventually']],
  [['cold', 'cool'], ['hot', 'warm']], [['arm'], ['disarm']], [['apply', 'press'], ['release']],
  [['steady'], ['extinguished', 'out']], [['stable', 'steady'], ['unstable', 'fluctuate']],
  [['below', 'under', 'descend'], ['above', 'over', 'climb', 'exceed', 'minimum', 'least']],
  [['pull'], ['push', 'reset']], [['select'], ['deselect']], [['normal'], ['abnormal']],
]
// Words that add nothing: an answer made only of these and the item's name has no action in it.
const FILLER = new Set(tokenize('the a an and to of in is it its my your our as soon with for switch lever master main system button knob please then if only just thing electrical'))
const INSTRUCTIONS = new Set(tokenize('on off open close increase reduce reset check select pull push arm retract extend restart'))
const has = (list: string[], words: Set<string>) => list.some((w) => words.has(tokenize(w)[0] ?? w))

/** False when the answer holds something the model must not be allowed to forgive. */
export function guard(answer: string, item: Item): boolean {
  const said = tokenize(answer)
  if (said.length < 2) return false
  const card = tokenize(itemText(item))
  const saidSet = new Set(said)
  const cardSet = new Set(card)
  // "Force B" and "FADEC auto" are exact settings, not wording.
  if (/force b|fadec/i.test(itemText(item))) return false
  if (cardSet.has('overspeed') && has(['max', 'high', 'full', 'fast', 'increase', 'exceed'], saidSet)) return false
  const named = new Set(tokenize(item.name))
  if (item.action && !said.some((w) => !named.has(w) && !FILLER.has(w))) return false
  // Numbers are right or wrong; there is no wording to judge.
  if ([...card, ...said].some((w) => /^\d+$/.test(w))) return false
  // A different instruction ("reset", "check", "increase") is never a way of phrasing this one.
  const allowed = new Set([...card, ...ACTIONS.flat().filter((g) => has(g, cardSet)).flat().map((w) => tokenize(w)[0])])
  if (said.some((w) => INSTRUCTIONS.has(w) && !allowed.has(w))) return false
  if (said.some((w) => NEGATION.has(w) && !cardSet.has(w))) return false
  for (const [a, b] of ACTIONS) {
    if (has(a, cardSet) && !has(b, cardSet) && has(b, saidSet) && !has(a, saidSet)) return false
    if (has(b, cardSet) && !has(a, cardSet) && has(a, saidSet) && !has(b, saidSet)) return false
  }
  // Two instructions at once ("off then on") is not something to guess about.
  if (saidSet.has('on') && saidSet.has('off') && !(cardSet.has('on') && cardSet.has('off'))) return false
  return true
}

const FLIP: Record<string, string> = {
  on: 'off', off: 'on', open: 'closed', closed: 'open', increase: 'reduce', reduce: 'increase', idle: 'full forward',
  retract: 'extend', apply: 'release', cold: 'hot', max: 'idle', pull: 'push', possible: 'practical', practical: 'possible',
  activate: 'do not use', unlatch: 'latch', check: 'ignore', forward: 'idle', normal: 'abnormal',
}
export const phrase = (i: Item) => itemText(i).toLowerCase().replace(/[:&]/g, ' ').replace(/\s+/g, ' ').trim()
export const flip = (s: string) => {
  const f = s.split(' ').map((w) => FLIP[w] ?? w).join(' ')
  return f === s ? null : f
}
const EXTRA = [
  'land at destination', 'land when able', 'continue to destination', 'return to normal flight', 'land normally',
  'prepare for takeoff', 'prepare for normal landing', 'restart the engine', 'engine is normal', 'go around',
  'maintain airspeed', 'maintain power', 'hold altitude', 'climb', 'call for help', 'declare emergency', 'do nothing',
]
/** Everything the card says, the opposite of each line, "check X" for lines that need more than a check, and common wrong calls. */
export const BANK: string[] = [...new Set(
  CHECKLISTS.flatMap((c) => c.sections.flatMap((s) => s.items.flatMap((i) => [
    phrase(i), flip(phrase(i)),
    i.action && !/check|verify/i.test(i.action) ? `check ${i.name.toLowerCase()}` : null,
  ]))).concat(EXTRA)
    .filter((x): x is string => !!x),
)]

export const MIN = 0.45
export const MARGIN = 0.03

export type Vec = ArrayLike<number>
export const dot = (a: Vec, b: Vec) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }

// Same control under another name, so these do not count as rivals.
const alike = (s: string) => s.replace(/thrust lever|engine power|thrust|throttle/g, 'power').replace(/\(glide\) /g, '')

export function decide(answer: Vec, item: Item, bank: Vec[], min = MIN, margin = MARGIN) {
  const want = alike(phrase(item))
  let own = -1
  let rival = -1
  BANK.forEach((text, i) => {
    const s = dot(answer, bank[i])
    if (alike(text) === want) own = Math.max(own, s)
    else rival = Math.max(rival, s)
  })
  return { ok: own >= min && own - rival >= margin, own, rival }
}
