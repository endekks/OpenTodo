// The list pages the calendar dock stands beside (plandem); the Calendar's own views and other pages never show it.
import type { Route } from '../router'

const DOCK_VIEWS: ReadonlySet<Route['view']> = new Set(['inbox', 'today', 'upcoming', 'anytime', 'someday', 'project', 'label', 'view', 'assigned', 'waiting'])

export const docksOn = (route: Route): boolean => DOCK_VIEWS.has(route.view)
