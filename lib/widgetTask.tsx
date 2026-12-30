// Runs when Android adds, resizes or refreshes the widget (about every 30 minutes), usually with the app closed.
import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { AndroidWidgetView } from '../components/AndroidWidgetView'
import i18n from './i18n'
import { resolveLanguage } from './i18n/languageStorage'
import { syncRemindersNow } from './reminders'
import { androidView, refreshWidgetData } from './widget'

const GIVE_UP_MS = 15_000

export async function widgetTask({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return
  await i18n.changeLanguage(await resolveLanguage())
  const draw = async () => renderWidget(<AndroidWidgetView view={await androidView()} width={widgetInfo.width} height={widgetInfo.height} />)
  // What the phone already knows first, then the server's answer if it comes in time.
  await draw()
  const refreshed = await Promise.race([
    refreshWidgetData().catch(() => false),
    new Promise<boolean>(resolve => setTimeout(() => resolve(false), GIVE_UP_MS)),
  ])
  if (!refreshed) return
  await draw()
  // Also the way a partner's reminders learn of changes without opening the app.
  await syncRemindersNow()
}
