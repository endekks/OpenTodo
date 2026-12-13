// The calendar dock (plandem): a 1–7 day time grid docked at the end edge of a list
// page, beside the list and its task details (the "Open tasks: In a side panel"
// preference), so a list, the selected task and the next days' hours share one screen.
// It is the Day view (its "Days shown" choice included) under a calendar scope that
// keeps its navigation inside the dock, shows every project and leaves the page's keys
// and planning list alone. List rows dropped on it are placed at the time under the
// release (dockDrop). Open or folded per device; drawn from 80 rem (1280 px).
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { t } from '../../lib/i18n'
import { Icon, IconButton, Menu, Tooltip, useMediaQuery } from '../../ui'
import { CalendarView } from '../CalendarView'
import { navigate, type Route } from '../router'
import { docksOn } from './dockRoutes'
import { useToday } from '../useViews'
import { CALENDAR_DOCK_DROP } from './dockDrop'
import { dockHover, dockOpen, dockShown } from './dockState'
import { PX_PER_MIN } from './grid'
import { CalendarScopeProvider, type CalendarHeaderParts, type CalendarScope } from './scope'

/** Where the dock is drawn: windows of at least 80 rem, room for a list, the details and two days. */
export const DOCK_QUERY = '(min-width: 80rem)'


export default function CalendarDock({ route }: { route: Route }) {
  const wide = useMediaQuery(DOCK_QUERY)
  const open = dockOpen.use()
  if (!wide || !docksOn(route)) return <DockShown on={false} />
  if (!open) return <><DockShown on={false} /><DockStrip /></>
  return <><DockShown on /><DockColumn /></>
}

/** Keeps `dockShown` in step with what is drawn. */
function DockShown({ on }: { on: boolean }) {
  useEffect(() => {
    dockShown.set(on)
    // The docked task narrows beside it (`:root[data-calendar-dock]` in index.css).
    document.documentElement.toggleAttribute('data-calendar-dock', on)
    return () => {
      dockShown.set(false)
      document.documentElement.removeAttribute('data-calendar-dock')
    }
  }, [on])
  return null
}

function DockStrip() {
  return (
    <div className="hidden w-10 shrink-0 flex-col items-center border-s border-default bg-surface py-2 min-[80rem]:flex" data-calendar-dock="folded">
      <Tooltip label={t('Calendar')}>
        <button type="button" aria-expanded={false} aria-label={t('Calendar')} onClick={() => dockOpen.set(true)}
          className="flex flex-col items-center gap-2 rounded-card px-1 py-2 text-muted outline-none hover:bg-sunken focus-visible:ring-2 focus-visible:ring-focus dark:hover:bg-raised">
          <Icon name="calendar-days" />
          <span className="text-body font-semibold [writing-mode:vertical-rl]">{t('Calendar')}</span>
        </button>
      </Tooltip>
    </div>
  )
}

function DockColumn() {
  const today = useToday()
  const [date, setDate] = useState<string | undefined>(undefined)
  const ref = useRef<HTMLElement>(null)
  const scope = useMemo<CalendarScope>(() => ({
    projectId: null,
    projectIds: null,
    // Day stays in the dock; the other ranges open the Calendar page.
    go: (mode, d) => (mode === 'day' ? setDate(d && d !== today ? d : undefined) : navigate({ view: mode, date: d })),
    header: (parts) => <DockHeader parts={parts} />,
    dock: { within: () => ref.current },
  }), [today])
  return (
    <aside ref={ref} aria-label={t('Calendar')} data-calendar-dock="open" data-task-drop={CALENDAR_DOCK_DROP}
      className="relative hidden min-w-0 shrink-0 flex-col border-s border-default bg-surface min-[80rem]:flex w-(--dock-w)">
      <CalendarScopeProvider scope={scope}>
        <Suspense fallback={null}><CalendarView mode="day" date={date} /></Suspense>
      </CalendarScopeProvider>
      <DockHoverLine />
    </aside>
  )
}

function DockHeader({ parts }: { parts: CalendarHeaderParts }) {
  return (
    <div className="border-b border-default px-3 py-2" data-calendar-dock-header>
      <div className="flex items-center gap-1">
        <h2 className="min-w-0 flex-1 truncate text-h3 font-semibold text-strong">{parts.title}</h2>
        <Menu label={t('More actions')} trigger={<Icon name="ellipsis" />} kind="menu" triggerClassName="ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon">
          {parts.overflow}
        </Menu>
        <IconButton icon="x" label={t('Close')} onClick={() => dockOpen.set(false)} data-calendar-dock-close />
      </div>
      <div className="flex flex-wrap items-center gap-1 pt-1">{parts.actions}</div>
      {parts.meta && <div className="pt-1 text-meta text-muted">{parts.meta}</div>}
    </div>
  )
}

/** Where a dragged list row would land: a line at the quarter hour under the pointer, or a ring on the day's lane. */
function DockHoverLine() {
  const at = useSyncExternalStore(dockHover.subscribe, dockHover.get, () => null)
  if (!at) return null
  const sel = at.start === undefined ? `[data-drop-lane="${at.date}"]` : `[data-drop-day="${at.date}"]`
  const el = document.querySelector<HTMLElement>(`[data-task-drop="${CALENDAR_DOCK_DROP}"] ${sel}`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  // physical: a fixed overlay at the element's screen box.
  const style = at.start === undefined
    ? { left: r.left, top: r.top, width: r.width, height: r.height }
    : { left: r.left, top: r.top + at.start * PX_PER_MIN, width: r.width, height: 30 * PX_PER_MIN }
  return <div aria-hidden data-dock-hover className="pointer-events-none fixed z-overlay rounded-control border-2 border-accent bg-accent/10" style={style} />
}
