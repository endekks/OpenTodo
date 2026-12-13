// A list row dropped on the calendar dock (plandem): the dock carries
// `data-task-drop="calendar"`, so the list's drag (lib/dnd `taskDrops`) reports
// `drop:calendar`; the point of the release picks the day column and the quarter
// hour under it, or a day's unscheduled lane. Every placement has Undo.
import { getTask } from '../../lib/liveData'
import { dropStart, formatTime } from '../../lib/calendar'
import { dueFromView, viewedTask } from '../../lib/dates'
import { setDueWithUndo } from '../undoable'
import { PX_PER_MIN } from './grid'

/** The `data-task-drop` value of the calendar dock. */
export const CALENDAR_DOCK_DROP = 'calendar'

/** Where a release at (x, y) lands in the dock: a day and a start in minutes, or a day's lane (no start). */
export interface DockDrop { date: string; start?: number }

/**
 * The day column or lane under a point, read from the grid's own drop attributes
 * (`data-drop-day`, `data-drop-lane`, as the calendar's drag reads them); null elsewhere.
 */
export function dockDropAt(x: number, y: number, doc: Document = document): DockDrop | null {
  const el = doc.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-lane],[data-drop-day]')
  if (!el || !el.closest(`[data-task-drop="${CALENDAR_DOCK_DROP}"]`)) return null
  if (el.dataset.dropLane) return { date: el.dataset.dropLane }
  const day = el.closest<HTMLElement>('[data-drop-day]')
  if (!day?.dataset.dropDay) return null
  return { date: day.dataset.dropDay, start: dropStart(y - day.getBoundingClientRect().top, 0, PX_PER_MIN) }
}

/**
 * Place dropped tasks as the calendar's own drops do: on a time, that date and time;
 * on a lane, the day without a time. Kept in each task's own zone, each with Undo.
 */
export async function placeOnDock(ids: readonly string[], at: DockDrop): Promise<void> {
  const time = at.start === undefined ? undefined : formatTime(at.start)
  for (const id of ids) {
    const task = await getTask(id)
    if (!task || task.deleted_at || task.completed_at) continue
    const viewed = viewedTask(task)
    if (viewed.due?.date === at.date && viewed.due.time === time) continue
    await setDueWithUndo(id, dueFromView(task.due, time ? { date: at.date, time } : { date: at.date }))
  }
}
