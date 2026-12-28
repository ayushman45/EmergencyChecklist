import { describe, expect, it } from 'vitest'
import { CHECKLISTS, byId, itemText } from '../src/lib/checklists'
import { markSpoken, markText, markWritten, percent, tokenize } from '../src/lib/match'

const at = (id: string, s: number, i: number) => byId(id)!.sections[s].items[i]
const v = (t: string, id: string, s: number, i: number) => markText(t, at(id, s, i)).verdict

describe('every item on the card', () => {
  for (const c of CHECKLISTS) for (const s of c.sections) {
    it(`${c.id} ${s.title || 'main'}`, () => {
      for (const i of s.items) expect([itemText(i), markText(itemText(i), i).verdict]).toEqual([itemText(i), 'correct'])
      expect(percent(markWritten(s.items.map(itemText), s.items))).toBe(100)
      const spoken = markSpoken(s.items.map(itemText).join('. '), s.items)
      expect(spoken.map((m) => m.verdict)).toEqual(s.items.map(() => 'correct'))
    })
  }
  it('has unique ids and 23 checklists', () => expect(new Set(CHECKLISTS.map((c) => c.id)).size).toBe(23))
})

describe('accepts the major words', () => {
  it.each([
    ['power idle', 'ef-takeoff', 0, 0], ['power lever idle', 'restart', 0, 4], ['throttle closed', 'ef-takeoff', 0, 0],
    ['power full forward', 'power-loss', 0, 0], ['throttle reduce', 'oil-temp', 0, 1], ['thrust max', 'prop-fluctuation', 1, 0],
    ['brakes on', 'ef-takeoff', 0, 1], ['throttle idle', 'ef-takeoff', 0, 0], ['breaks apply', 'ef-takeoff', 0, 1], ['1. thrust idle', 'ef-takeoff', 0, 0],
    ['battery and emergency battery off', 'ef-takeoff', 0, 5], ['altenator off', 'ef-takeoff', 0, 4],
    ['speed 73 no flaps 65 with flaps', 'ef-after-takeoff', 0, 0],
    ['airspeed without flaps 73 with flaps 65', 'ef-after-takeoff', 0, 0],
    ['glide 65 with flaps 73 without', 'ef-after-takeoff', 0, 0], ['glide 73/65', 'ef-after-takeoff', 0, 0],
    ['land asap', 'power-loss', 1, 0], ['fuel qty temp check', 'power-loss', 0, 2],
    ['glide below thirteen thousand', 'restart', 0, 1], ['glide below 13,000', 'restart', 0, 1],
    ['speed 65 to 85 max one hundred', 'restart', 0, 0], ['engine master off then on', 'restart', 0, 5],
    ['non essential bus pull', 'alternator', 1, 2], ['lights bus cb pull', 'alternator', 1, 3],
    ['expect failure squawk seven seven zero zero', 'water-level', 1, 2],
    ['fadec test two seconds', 'fadec-one', 0, 0], ['power 55 75', 'gearbox-temp', 0, 0],
  ] as const)('%s', (t, id, s, i) => expect(v(t, id, s, i)).toBe('correct'))
})

describe('never passes a dangerous mix-up', () => {
  it.each([
    ['power full', 'ef-takeoff', 0, 0], ['power idle', 'power-loss', 0, 0], ['fuel selector open', 'ef-after-takeoff', 0, 1], ['engine master on', 'ef-takeoff', 0, 3],
    ['airspeed decrease', 'oil-temp', 0, 0], ['power increase', 'oil-temp', 0, 1],
    ['land as soon as practical', 'power-loss', 1, 0], ['land as soon as possible', 'ef-flight', 0, 4],
    ['airspeed 65 without flaps 73 with flaps', 'ef-after-takeoff', 0, 0],
    ['airspeed 65', 'landing-no-power', 0, 1], ['engine master on then off', 'restart', 0, 5],
    ['airspeed below 110', 'prop-high', 0, 1], ['vents closed', 'fire-electrical', 0, 2],
    ['fuel pump off', 'power-loss', 0, 3], ['', 'power-loss', 0, 3],
  ] as const)('%s', (t, id, s, i) => expect(v(t, id, s, i)).not.toBe('correct'))
})

describe('order and speech', () => {
  const items = byId('ef-takeoff')!.sections[0].items
  it('half marks for the right item on the wrong line', () => {
    const m = markWritten(['brakes apply', 'thrust idle', 'flaps retract', 'engine master off', 'alternator off', 'battery and emergency battery off'], items)
    expect(m.map((x) => x.score)).toEqual([0.5, 0.5, 1, 1, 1, 1])
  })
  it('mishearings and filler', () => {
    const m = markSpoken('Okay, thrust lever idol. Um, breaks apply, flabs retract, engine master off, alternator off, battery master and emergency battery off.', items)
    expect(percent(m)).toBe(100)
  })
  it('a skipped item is only that item', () => {
    const m = markSpoken('thrust lever idle, flaps retract, engine master off, alternator off, battery master and emergency battery off', items)
    expect(m.map((x) => x.verdict)).toEqual(['correct', 'wrong', 'correct', 'correct', 'correct', 'correct'])
  })
  it('a wrong action is not rescued by the next item', () => {
    const m = markSpoken('thrust lever idle, brakes apply, flaps retract, engine master on, alternator off, battery master and emergency battery off', items)
    expect(m[3].verdict).not.toBe('correct')
    expect(m[4].verdict).toBe('correct')
  })
  it('numbers', () => {
    expect(tokenize('one three thousand')).toEqual(['13000'])
    expect(tokenize('seven three knots, sixty-five')).toEqual(['73', 'knot', '65'])
  })
})
