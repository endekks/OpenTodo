// @vitest-environment happy-dom
// Days shown (plandem): the Day view's time grid draws 1–7 days side by side, a device choice in GridPrefs.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_GRID_PREFS, GRID_PREFS_META_KEY, normalizeGridPrefs } from '../lib/calendar'
import { db, getMeta, setMeta } from '../lib/db'
import { createTask, resetDeviceId } from '../lib/ops'
import { click, render, waitFor } from '../ui/test-utils'
import { CalendarView } from './CalendarView'
import { resetPanel } from './panel'
import { resetTaskPage } from './taskPage.testkit'

const DATE = '2026-10-14'
const originalMedia = window.matchMedia

function viewport(width: number) {
  window.matchMedia = ((media: string) => ({
    matches: [...media.matchAll(/(min|max)-width:\s*([\d.]+)(px|rem)/g)].every((m) => {
      const px = Number(m[2]) * (m[3] === 'rem' ? 16 : 1)
      return m[1] === 'min' ? width >= px : width <= px
    }),
    media, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => true,
  })) as typeof window.matchMedia
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 14, 12))
  await db.delete()
  await db.open()
  resetDeviceId()
  resetPanel()
  resetTaskPage()
  localStorage.clear()
  viewport(1280)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.matchMedia = originalMedia
  resetPanel()
})

const headers = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-day-header]')]
  .map((e) => e.dataset.dayHeader).filter(Boolean)
const block = (root: ParentNode, id: string) => root.querySelector(`[data-cal-id="${id}"]`)

describe('Day view: days shown', () => {
  it('shows one day by default', async () => {
    const today = await createTask({ title: 'Today', due: { date: DATE, time: '10:00' }, estimate_minutes: 30 })
    const tomorrow = await createTask({ title: 'Tomorrow', due: { date: '2026-10-15', time: '10:00' }, estimate_minutes: 30 })
    const r = await render(<CalendarView mode="day" date={DATE} />)
    await waitFor(() => !!block(r.container, today))
    expect(headers(r.container)).toEqual([DATE])
    expect(block(r.container, tomorrow)).toBeNull()
  })

  it('draws two days side by side, with their tasks and day names, when the device keeps 2', async () => {
    await setMeta(GRID_PREFS_META_KEY, { ...DEFAULT_GRID_PREFS, dayCount: 2 })
    const today = await createTask({ title: 'Today', due: { date: DATE, time: '10:00' }, estimate_minutes: 30 })
    const tomorrow = await createTask({ title: 'Tomorrow', due: { date: '2026-10-15', time: '10:00' }, estimate_minutes: 30 })
    const later = await createTask({ title: 'Later', due: { date: '2026-10-16', time: '10:00' }, estimate_minutes: 30 })
    const r = await render(<CalendarView mode="day" date={DATE} />)
    await waitFor(() => !!block(r.container, today) && !!block(r.container, tomorrow))
    expect(headers(r.container)).toEqual([DATE, '2026-10-15'])
    expect(block(r.container, later)).toBeNull()
    expect(r.container.querySelectorAll('[data-day-name]').length).toBe(2)
    expect(r.container.querySelector('[aria-label="Next 2 days"]')).toBeTruthy()
    expect(r.container.querySelector('[aria-label="Previous 2 days"]')).toBeTruthy()
  })

  it('keeps the choice from the menu on this device', async () => {
    const r = await render(<CalendarView mode="day" date={DATE} />)
    await click(r.container.querySelector('[aria-label="More actions"]')!)
    await waitFor(() => !!document.querySelector('[data-day-count="3"]'))
    await click(document.querySelector<HTMLElement>('[data-day-count="3"]')!)
    await waitFor(() => headers(r.container).length === 3)
    expect(normalizeGridPrefs(await getMeta(GRID_PREFS_META_KEY, null)).dayCount).toBe(3)
  })

  it('leaves the Week view at seven days', async () => {
    await setMeta(GRID_PREFS_META_KEY, { ...DEFAULT_GRID_PREFS, dayCount: 2 })
    const r = await render(<CalendarView mode="week" date={DATE} />)
    await waitFor(() => headers(r.container).length === 7)
    expect(document.querySelector('[data-day-count]')).toBeNull()
  })
})
