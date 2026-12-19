import { App as NativeApp } from '@capacitor/app'
import { useEffect, useRef } from 'react'
import { canRemind, scheduleReminders } from './reminders'
import { useReading } from './reading'
import { useSettings } from './settings'

/**
 * Keeps the scheduled reminders up to date: at launch, when the reminder
 * settings change, and each time the app goes to the background (so the
 * reminder names your latest place and knows whether you read today).
 */
export function useReminderSync() {
  const { settings } = useSettings()
  const { place, lastReadDay } = useReading()
  const latest = useRef({ settings, place, lastReadDay })
  useEffect(() => {
    latest.current = { settings, place, lastReadDay }
  })

  const { reminder, reminderTime, reminderDays, reminderSkipRead } = settings
  useEffect(() => {
    const { place, lastReadDay } = latest.current
    void scheduleReminders({ reminder, reminderTime, reminderDays, reminderSkipRead }, place, lastReadDay).catch(() => {})
  }, [reminder, reminderTime, reminderDays, reminderSkipRead])

  useEffect(() => {
    if (!canRemind()) return
    const listener = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) return
      const { settings, place, lastReadDay } = latest.current
      void scheduleReminders(settings, place, lastReadDay).catch(() => {})
    })
    return () => void listener.then((l) => l.remove())
  }, [])
}
