// @vitest-environment happy-dom
// The calendar dock (plandem): a Day grid beside list pages, folded per device, taking list drops.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_GRID_PREFS, GRID_PREFS_META_KEY } from '../lib/calendar'
import { db, setMeta } from '../lib/db'
import { getTask } from '../lib/liveData'
import { createTask, resetDeviceId } from '../lib/ops'
import { click, render, waitFor } from '../ui/test-utils'
import CalendarDock from './calendar/CalendarDock'
import { placeOnDock } from './calendar/dockDrop'
import { docksOn } from './calendar/dockRoutes'
import { dockOpen, dockShown } from './calendar/dockState'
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
  viewport(1440)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.matchMedia = originalMedia
  resetPanel()
})

describe('calendar dock', () => {
  it('stands beside list pages only', () => {
    expect(docksOn({ view: 'upcoming' })).toBe(true)
    expect(docksOn({ view: 'inbox' })).toBe(true)
    expect(docksOn({ view: 'day' })).toBe(false)
    expect(docksOn({ view: 'settings' } as never)).toBe(false)
  })

  it('draws the days the Day view keeps, with every project, and folds to a strip', async () => {
    await setMeta(GRID_PREFS_META_KEY, { ...DEFAULT_GRID_PREFS, dayCount: 2 })
    const a = await createTask({ title: 'Today at ten', due: { date: DATE, time: '10:00' }, estimate_minutes: 30 })
    const b = await createTask({ title: 'Tomorrow at ten', due: { date: '2026-10-15', time: '10:00' }, estimate_minutes: 30 })
    const r = await render(<CalendarDock route={{ view: 'upcoming' }} />)
    await waitFor(() => !!r.container.querySelector(`[data-cal-id="${a}"]`) && !!r.container.querySelector(`[data-cal-id="${b}"]`))
    const dock = r.container.querySelector('[data-calendar-dock="open"]')!
    expect(dock.getAttribute('data-task-drop')).toBe('calendar')
    expect(dock.querySelector('[data-calendar-dock-header]')).toBeTruthy()
    // Its scroller is not the page's: the list keeps its own scroll and pull.
    expect(dock.querySelector('[data-main-scroller]')).toBeNull()
    await waitFor(() => dockShown.get())
    await click(r.container.querySelector<HTMLElement>('[data-calendar-dock-close]')!)
    await waitFor(() => !!r.container.querySelector('[data-calendar-dock="folded"]'))
    expect(dockOpen.get()).toBe(false)
    expect(dockShown.get()).toBe(false)
    await click(r.container.querySelector<HTMLElement>('[data-calendar-dock="folded"] button')!)
    await waitFor(() => !!r.container.querySelector('[data-calendar-dock="open"]'))
  })

  it('is not drawn below 80 rem', async () => {
    viewport(1100)
    const r = await render(<CalendarDock route={{ view: 'upcoming' }} />)
    expect(r.container.querySelector('[data-calendar-dock]')).toBeNull()
  })

  it('places dropped tasks at the time under the release, or on the day without a time', async () => {
    const id = await createTask({ title: 'Plan me', due: { date: DATE } })
    const timed = await createTask({ title: 'Timed', due: { date: DATE, time: '09:00' } })
    await placeOnDock([id], { date: '2026-10-15', start: 10 * 60 + 15 })
    expect((await getTask(id))?.due).toEqual({ date: '2026-10-15', time: '10:15' })
    await placeOnDock([timed], { date: DATE })
    expect((await getTask(timed))?.due).toEqual({ date: DATE })
  })
})
