// Android only; see androidWidget.android.tsx. Must also be .tsx, or Metro picks this one on Android.
import type { WidgetView } from '../components/AndroidWidgetView'

export const androidWidgetSupported = false

export async function drawAndroidWidget(_view: WidgetView): Promise<void> {}
