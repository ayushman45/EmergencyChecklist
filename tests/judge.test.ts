import { describe, expect, it } from 'vitest'
import { CHECKLISTS, itemText } from '../src/lib/checklists'
import { guard } from '../src/lib/judge'
import { markText } from '../src/lib/match'

const items = CHECKLISTS.flatMap((c) => c.sections.flatMap((s) => s.items))
const find = (t: string) => items.find((i) => itemText(i) === t)!

describe('the model may never forgive', () => {
  it.each([
    ['Fuel selector: Closed', 'leave the fuel selector open'], ['Vents: Open', 'seal the vents'],
    ['Engine master: Off', 'engine master stays running'], ['Airspeed: Increase', 'slow down the aircraft'],
    ['Airspeed: Below 100 KIAS', 'accelerate to 100'], ['Airspeed (glide): 73 KIAS', 'glide at 65'],
    ['Land as soon as possible', 'land when convenient'], ['Land as soon as possible', 'land at destination'],
    ['Oil pressure: Check', 'increase oil pressure'], ['Avionics: Off', 'reset the avionics'],
    ['Force switch: Select Force B', 'force switch to a'], ['Brakes: Apply', 'do not use brakes'],
    ['Brakes: Apply', 'check brakes'], ['Airspeed: Avoid overspeed', 'fly at maximum speed'],
  ])('%s <= %s', (card, answer) => expect(guard(answer, find(card))).toBe(false))
  it('an item name with no action', () => {
    for (const i of items) if (i.action) expect([i.name, guard(`the ${i.name} switch`, i)]).toEqual([i.name, false])
  })
})
describe('the model may consider', () => {
  it.each([
    ['Fuel selector: Closed', 'cut the fuel'], ['Electrical load: Reduce', 'shed unnecessary electrics'],
    ['Alternator: Off', 'generator off'], ['Vents: Open', 'let fresh air in'], ['Airspeed: Increase', 'fly faster'],
    ['Land as soon as possible', 'land right now'],
  ])('%s <= %s', (card, answer) => expect(guard(answer, find(card))).toBe(true))
})
it('key words respect direction', () => {
  expect(markText('speed above 100', find('Airspeed: Below 100 KIAS')).verdict).toBe('wrong')
  expect(markText('minimum speed 100', find('Airspeed: Below 100 KIAS')).verdict).toBe('wrong')
  expect(markText('power increase 55-75', find('Power: Reduce 55-75%')).verdict).toBe('wrong')
  expect(markText('do not use fire extinguisher', find('Fire extinguisher: Activate')).verdict).toBe('wrong')
})
