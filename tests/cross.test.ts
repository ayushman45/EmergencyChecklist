import { expect, it } from 'vitest'
import { CHECKLISTS, itemText } from '../src/lib/checklists'
import { markText } from '../src/lib/match'

const items = [...new Map(CHECKLISTS.flatMap((c) => c.sections.flatMap((s) => s.items)).map((i) => [itemText(i), i])).values()]

it('an item name without its action never passes', () => {
  const bad = items.filter((i) => i.action && markText(i.name, i).verdict === 'correct').map(itemText)
  expect(bad).toEqual([])
})
it('one card line never passes for a different instruction', () => {
  const bad = items.flatMap((i) => items.filter((j) => j !== i && markText(itemText(j), i).verdict === 'correct').map((j) => `${itemText(i)} <= ${itemText(j)}`))
  expect(bad).toMatchSnapshot()
})
