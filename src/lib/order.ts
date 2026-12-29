// Which steps may be done in a different order, worked out once and stored here, so nothing has to
// be guessed while marking.
//
// basis 'manual': the engine maker's flight manual supplement puts these steps in ONE step or sentence.
// basis 'judgement': an AI judgement that the lines do not depend on each other. Confirm with an instructor.
// Anything not listed stays in card order. The manual rarely says why an order matters, so the `fixed`
// notes are study explanations, not quotations.
//
// Manual: Supplement POH PA-28 (Centurion / CD engines), Technify Motors, section 3
// https://www.tmg-service.de/doc-download/manuals/POH%20PA-28%205-0_final.pdf
import type { Checklist, Item } from './checklists'

export type Swap = { section: number; from: number; to: number; basis: 'manual' | 'judgement'; why: string }
type Info = { swaps?: Swap[]; fixed: string; caution?: string }

/** Item positions are counted from 1, as printed on the card. */
const swap = (section: number, from: number, to: number, basis: Swap['basis'], why: string): Swap =>
  ({ section, from: from - 1, to: to - 1, basis, why })

const SWITCHES = 'The manual switches the alternator and batteries off in one step.'
const COOL = 'The manual says to increase airspeed and reduce power in one step.'
const READY = 'The manual gives these together as one instruction.'
const CHECK_ON = 'The manual checks both switches in one step.'

export const ORDER: Record<string, Info> = {
  'ef-takeoff': {
    swaps: [swap(0, 5, 6, 'manual', SWITCHES)],
    fixed: 'Stop the aircraft first (thrust, brakes, flaps), then shut the engine down, then the electrics.',
  },
  'ef-after-takeoff': {
    swaps: [
      swap(0, 3, 4, 'judgement', 'Flaps are a separate lever, set when the approach needs them.'),
      swap(0, 5, 6, 'manual', SWITCHES),
    ],
    fixed: 'Airspeed is always first: lower the nose before touching anything. Then fuel. Electrics are last.',
  },
  'power-loss': {
    swaps: [swap(1, 1, 3, 'manual', READY)],
    fixed: 'Try to get power back first (thrust, tank, pump), then settle at glide speed and read the engine.',
  },
  'ef-flight': { fixed: 'Restore fuel first, then see whether the engine recovers.' },
  'abnormal-engine': { fixed: 'Protect the propeller from overspeed before changing FADEC.' },
  restart: {
    swaps: [swap(0, 1, 2, 'judgement', 'Both are conditions to meet before the restart, not switches.')],
    fixed: 'Fuel must be flowing and the thrust lever at idle before the engine master is cycled.',
  },
  'landing-no-power': {
    swaps: [
      swap(0, 4, 5, 'judgement', 'Flaps are a separate lever, set when the approach needs them.'),
      swap(0, 7, 8, 'manual', SWITCHES),
    ],
    fixed: 'Field and glide speed first. 65 KIAS comes after the flaps because it is the flaps-down speed.',
  },
  'fire-ground': { fixed: 'With a fire, engine master comes before fuel selector. Without one, fuel comes first.' },
  'fire-flight': { fixed: 'With a fire, engine master comes before fuel selector. Without one, fuel comes first.' },
  'fire-electrical': { fixed: 'Remove the power feeding the fire before clearing smoke.' },
  'total-electrical': {
    swaps: [swap(0, 1, 2, 'judgement', 'Two switch checks that do not depend on each other.'), swap(0, 3, 5, 'manual', READY)],
    fixed: 'Check the switches before committing to a landing.',
  },
  'oil-pressure': {
    swaps: [swap(1, 1, 3, 'manual', READY)],
    fixed: 'Reduce power before studying the gauge.',
    caution: 'The engine maker’s manual says to check oil TEMPERATURE at step 2, and to land as soon as possible if that is high. This card prints oil pressure. Ask your instructor which is right.',
  },
  'oil-temp': {
    swaps: [swap(0, 1, 2, 'manual', COOL), swap(1, 1, 3, 'manual', READY)],
    fixed: 'Cool the engine first, then check pressure to decide which branch you are in.',
  },
  'coolant-temp': {
    swaps: [
      swap(0, 1, 2, 'manual', COOL),
      swap(0, 3, 4, 'manual', 'The manual sets heat to cold and shuts it off in one step.'),
      swap(2, 1, 3, 'manual', READY),
    ],
    fixed: 'The coolant check is last because it decides the branch.',
  },
  'water-level': {
    swaps: [
      swap(0, 1, 2, 'manual', COOL),
      swap(0, 3, 4, 'manual', 'The manual checks both temperatures in one step.'),
      swap(1, 1, 3, 'manual', READY),
    ],
    fixed: 'Cool the engine before reading the temperatures.',
  },
  'gearbox-temp': { fixed: 'Reduce power first, then plan the landing.' },
  alternator: {
    swaps: [swap(1, 3, 4, 'judgement', 'Two breakers that both shed load.')],
    fixed: 'The alternator goes off before the breaker is reset, and back on after it.',
  },
  'complete-electrical': { fixed: 'Secure the emergency battery and standby instruments before switching the main power off.' },
  ammeter: {
    swaps: [swap(0, 1, 2, 'manual', CHECK_ON), swap(0, 4, 6, 'manual', READY)],
    fixed: 'Check the switches, then shed load, then plan the landing.',
  },
  'fadec-one': {
    swaps: [swap(0, 2, 3, 'judgement', 'These are the two possible results of the test, not steps.')],
    fixed: 'The test comes first because everything else depends on its result.',
  },
  'fadec-both': {
    swaps: [
      swap(0, 2, 3, 'judgement', 'These are the two possible results of the test, not steps.'),
      swap(0, 5, 6, 'manual', READY),
    ],
    fixed: 'The test comes first. If a tank ran dry, restore fuel before anything else.',
  },
  'prop-high': { fixed: 'Reduce power, then speed, and only then set power again.' },
  'prop-fluctuation': { fixed: 'Try a steady setting first. Each branch is the next thing to try.' },
}

export type Range = [from: number, to: number]
export const swapsIn = (id: string, section: number) => (ORDER[id]?.swaps ?? []).filter((s) => s.section === section)
export const rangesFor = (list: Checklist, section: number, exact: boolean): Range[] =>
  exact ? [] : swapsIn(list.id, section).map((s) => [s.from, s.to])

export function permutations<T>(a: T[]): T[][] {
  return a.length < 2 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]))
}
/** Every allowed order of a section, the card's own order first. */
export function orders(items: Item[], ranges: Range[]): Item[][] {
  let all = [items]
  for (const [from, to] of ranges)
    all = all.flatMap((o) => permutations(o.slice(from, to + 1)).map((p) => [...o.slice(0, from), ...p, ...o.slice(to + 1)]))
  return all
}
