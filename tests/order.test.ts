import { describe, expect, it } from 'vitest'
import { CHECKLISTS, byId, itemText } from '../src/lib/checklists'
import { markArranged, markSpoken, markWritten, percent } from '../src/lib/match'
import { ORDER, orders, rangesFor } from '../src/lib/order'

describe('order data', () => {
  it('covers every checklist, inside its bounds, without overlaps', () => {
    expect(Object.keys(ORDER).sort()).toEqual(CHECKLISTS.map((c) => c.id).sort())
    for (const c of CHECKLISTS) c.sections.forEach((s, i) => {
      let end = -1
      for (const [from, to] of rangesFor(c, i, false)) {
        expect(from).toBeGreaterThan(end); expect(to).toBeGreaterThan(from); expect(to).toBeLessThan(s.items.length)
        end = to
      }
    })
  })
  it('every allowed order scores 100 in all three tests, and exact order does not', () => {
    for (const c of CHECKLISTS) c.sections.forEach((s, i) => {
      const r = rangesFor(c, i, false)
      orders(s.items, r).forEach((o, k) => {
        const text = o.map(itemText)
        expect([c.id, percent(markWritten(text, s.items, r))]).toEqual([c.id, 100])
        expect([c.id, percent(markArranged(o, s.items, r))]).toEqual([c.id, 100])
        expect([c.id, percent(markSpoken(text.join('. '), s.items, r))]).toEqual([c.id, 100])
        if (k) expect(percent(markArranged(o, s.items))).toBeLessThan(100)
      })
    })
  })
  it('any other swap of neighbours loses marks', () => {
    for (const c of CHECKLISTS) c.sections.forEach((s, i) => {
      const r = rangesFor(c, i, false)
      for (let j = 0; j + 1 < s.items.length; j++) {
        if (r.some(([a, b]) => j >= a && j + 1 <= b)) continue
        const o = [...s.items]; [o[j], o[j + 1]] = [o[j + 1], o[j]]
        expect([c.id, j, percent(markArranged(o, s.items, r)) < 100]).toEqual([c.id, j, true])
        expect([c.id, j, percent(markWritten(o.map(itemText), s.items, r)) < 100]).toEqual([c.id, j, true])
      }
    })
  })
})

describe('the screenshot', () => {
  const c = byId('ef-after-takeoff')!
  const items = c.sections[0].items
  const answers = ['fuel slector closed', 'speed 73 withkut flaps and 65 with flaps', 'flpas 40 recommend ', 'eng mast off', 'alt off', 'bat mast alt off']
  it('flexible', () => {
    const m = markWritten(answers, items, rangesFor(c, 0, false))
    expect(m.map((x) => x.score)).toEqual([0.5, 0.5, 1, 1, 1, 0.5])
    expect(m[5].note).toBe('Missing: emergency')
  })
  it('exact', () => expect(markWritten(answers, items).map((x) => x.score)).toEqual([0.5, 0.5, 0.5, 0.5, 1, 0.5]))
})
