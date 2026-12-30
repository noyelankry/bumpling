// Android only; see androidWidget.android.tsx.
import type { WidgetView } from '../components/AndroidWidgetView'

export const androidWidgetSupported = false

export async function drawAndroidWidget(_view: WidgetView): Promise<void> {}
