import { describe, expect, it } from 'vitest'
import { CHECKLISTS, itemText } from '../src/lib/checklists'
import { markText } from '../src/lib/match'

const items = CHECKLISTS.flatMap((c) => c.sections.flatMap((s) => s.items))
const mark = (card: string, answer: string) => markText(answer, items.find((i) => itemText(i) === card)!).verdict

describe('other words for the same action', () => {
  it.each([
    ['Airspeed: Avoid overspeed', 'dont overspeed'], ['Airspeed: Avoid overspeed', "don't let it overspeed"], ['Airspeed: Avoid overspeed', 'no overspeed'],
    ['Airspeed: Below 100 KIAS', 'speed do not exceed 100'], ['Airspeed: Below 100 KIAS', 'speed not above 100'], ['Land as soon as practical', 'land asa prac'],
    ['Brakes: Apply', 'brakes hold'], ['Brakes: Apply', 'hold brakes'], ['Brakes: Apply', 'brakes full'], ['Flaps: Retract', 'raise flaps'],
    ['Flaps: Retract', 'flaps 0'], ['Thrust lever: Idle', 'throttle back'], ['Thrust lever: Full forward', 'power 100%'],
    ['Engine master: Off', 'engine master cut'], ['Engine master: Off', 'shut down engine master'], ['Fuel selector: Closed', 'fuel cut'], ['Power: Reduce', 'power back'], ['Power: Reduce', 'power down'],
    ['Airspeed: Increase', 'speed up'], ['Oil pressure: Check', 'monitor oil pressure'], ['Land as soon as possible', 'land immediately'],
    ['Lighting bus CB: Pull', 'lighting breaker out'], ['Electrical fuel pump: On', 'start fuel pump'], ['Flaps: As required', 'flaps as necessary'],
    ['Fire extinguisher: Activate', 'deploy extinguisher'], ['Field: Selected', 'find a field'], ['Fuel selector: Proper tank', 'change fuel tank'],
  ])('%s <= %s', (c, a) => expect(mark(c, a)).toBe('correct'))
})
describe('opposites still fail', () => {
  it.each([
    ['Airspeed: Avoid overspeed', 'airspeed overspeed'], ['Airspeed: Avoid overspeed', 'do not avoid overspeed'], ['Airspeed: Below 100 KIAS', 'speed not below 100'],
    ['Land as soon as practical', 'land asap'], ['Engine operation: Normal, land as soon as practical', 'eng ops normal land asap'],
    ['Fuel selector: Closed', 'fuel pump off'], ['Oil temperature: Check, green', 'check oil pressure'], ['Coolant temperature: Check', 'oil temperature check'],
    ['Brakes: Apply', 'brakes release'], ['Brakes: Apply', 'brakes off'], ['Brakes: Apply', 'do not hold brakes'], ['Brakes: Apply', 'check brakes'],
    ['Flaps: Retract', 'flaps down'], ['Flaps: Retract', 'flaps extend'], ['Thrust lever: Idle', 'throttle full'], ['Thrust lever: Full forward', 'throttle back'],
    ['Engine master: Off', 'engine master on'], ['Engine master: Off', 'start engine master'], ['Electrical fuel pump: Off', 'run the fuel pump'],
    ['Electrical fuel pump: On', 'fuel pump cut'], ['Fuel selector: Closed', 'fuel selector on'], ['Power: Reduce', 'power up'], ['Power: Reduce', 'power more'],
    ['Airspeed: Increase', 'slow down'], ['Airspeed: Increase', 'speed down'], ['Land as soon as practical', 'land immediately'],
    ['Lighting bus CB: Pull', 'lighting breaker reset'], ['Lighting bus CB: Pull', 'lighting breaker push in'], ['Vents: Open', 'vents shut'], ['Alternator: Off', 'alternator running'],
  ])('%s <= %s', (c, a) => expect(mark(c, a)).not.toBe('correct'))
})
