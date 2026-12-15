import { findPlaceById, CAMPUS_META } from './xmuMapData'
import { recentTravelPosition, travelAdvice } from './travelAdvice'
import { showLocalReminder } from './reminders'
import { switchAppTab } from './navigation'

export async function notifySchedule(reminder) {
  const { item } = reminder
  const place = item.freePoint ? { ...item.freePoint, name: '自选位置' } : findPlaceById(item.placeId)
  if (!place) return showLocalReminder(reminder)
  const until = Math.ceil((reminder.startAt - Date.now()) / 60000)
  const advice = await travelAdvice(recentTravelPosition(), place, CAMPUS_META[place.campus], until)
  const detail = advice
    ? ' · 步行约 ' + advice.minutes + ' 分钟' + (advice.urgent ? '，建议现在出发' : '')
    : ''
  const navigate = () => {
    const pages = getCurrentPages()
    if (pages[pages.length - 1]?.route === 'pages/map/index') uni.$emit('campus-route', place)
    else switchAppTab('map', { action: 'route', place })
  }
  showLocalReminder({ ...reminder, body: reminder.body + detail }, navigate)
}
