// The calendar dock's shared state (plandem), apart from the dock itself so the list's
// drag and the `s` key read it without loading the calendar.
import { createStoredValue } from '../../lib/deviceStorage'
import { createStore } from '../../lib/store'
import type { DockDrop } from './dockDrop'

/** Open (default) or folded to a strip, on this device. */
export const dockOpen = createStoredValue<boolean>('plandem.calendarDock.open', {
  parse: (raw) => raw !== '0',
  serialize: (open) => (open ? null : '0'),
}, { crossTab: true })

/** Whether a dock is on screen and open now (`s` on a list row places there instead of opening the Day view). */
export const dockShown = createStore<boolean>('calendarDockShown', false)

/** A list row dragged over the dock: the drop it would make, previewed on the grid. */
export const dockHover = createStore<DockDrop | null>('calendarDockHover', null)
