// Daily reading reminders, as local notifications scheduled on the phone.
// Nothing is sent anywhere: Android shows them from alarms the app sets.
//
// Rather than one repeating alarm, the app schedules the next few weeks of
// reminders one by one, and redoes this every time it goes to the background.
// That lets each reminder name your current reading place and lets it skip a
// day you've already read.

import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { formatVerse, refName } from './refs'
import { localDay } from './reading'
import type { Settings } from './settings'

/** How many days ahead to schedule. Reopening the app tops it up. */
const DAYS_AHEAD = 28
/** Reminder ids are FIRST_ID + days from today. */
const FIRST_ID = 1000
const CHANNEL = 'reminders'

export type ReminderSettings = Pick<Settings, 'reminder' | 'reminderTime' | 'reminderDays' | 'reminderSkipRead'>

export const canRemind = () => Capacitor.isNativePlatform()

/** "JHN.3.16" as "John 3:16", "JHN.3" as "John 3", "JHN" as "John". */
export function placeLabel(key: string): string {
  const [book, c, v] = key.split('.')
  if (v) return formatVerse(book, Number(c), Number(v))
  if (c) return `${refName(book)} ${c}`
  return refName(book)
}

/** The times the next reminders will go off, soonest first. */
export function reminderTimes(s: ReminderSettings, lastReadDay: string | undefined, now = new Date()): Date[] {
  if (!s.reminder || s.reminderDays.length === 0) return []
  const [hour, minute] = s.reminderTime.split(':').map(Number)
  const times: Date[] = []
  for (let d = 0; d < DAYS_AHEAD; d++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, hour, minute)
    if (at <= now) continue
    if (!s.reminderDays.includes(at.getDay())) continue
    if (s.reminderSkipRead && lastReadDay === localDay(at)) continue
    times.push(at)
  }
  return times
}

/** Ask Android for permission to show notifications. Returns whether it was given. */
export async function askPermission(): Promise<boolean> {
  if (!canRemind()) return true
  const status = await LocalNotifications.checkPermissions()
  if (status.display === 'granted') return true
  return (await LocalNotifications.requestPermissions()).display === 'granted'
}

let channelMade = false

/** Replace any scheduled reminders with ones for the current settings and place. */
export async function scheduleReminders(s: ReminderSettings, place: string, lastReadDay: string | undefined) {
  if (!canRemind()) return
  const pending = (await LocalNotifications.getPending()).notifications
  const ours = pending.filter((n) => n.id >= FIRST_ID && n.id < FIRST_ID + DAYS_AHEAD + 1)
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) })

  const times = reminderTimes(s, lastReadDay)
  if (times.length === 0) return
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return

  if (!channelMade) {
    await LocalNotifications.createChannel({
      id: CHANNEL,
      name: 'Daily reminder',
      description: 'A daily nudge to keep reading',
      importance: 3,
    })
    channelMade = true
  }

  const today = new Date(new Date().toDateString()).getTime()
  const body = `Pick up at ${placeLabel(place)}.`
  await LocalNotifications.schedule({
    notifications: times.map((at) => ({
      id: FIRST_ID + Math.round((new Date(at.toDateString()).getTime() - today) / 86_400_000),
      title: 'Time to read',
      body,
      channelId: CHANNEL,
      smallIcon: 'ic_stat_cross',
      iconColor: '#d9b77e',
      schedule: { at, allowWhileIdle: true },
      // A reminder can be a few minutes late. Exact timing would need the
      // "Alarms & reminders" permission, which a reading nudge doesn't need.
      isExactNotification: false,
    })),
  })
}

/** "Tomorrow at 7:00 AM", "Today at 9:30 PM", "Friday at 7:00 AM". */
export function describeTime(at: Date, now = new Date()): string {
  const time = at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const days = Math.round((new Date(at.toDateString()).getTime() - new Date(now.toDateString()).getTime()) / 86_400_000)
  if (days === 0) return `Today at ${time}`
  if (days === 1) return `Tomorrow at ${time}`
  if (days < 7) return `${at.toLocaleDateString(undefined, { weekday: 'long' })} at ${time}`
  return `${at.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} at ${time}`
}
