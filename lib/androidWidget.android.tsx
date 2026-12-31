import { requestWidgetUpdate } from 'react-native-android-widget'
import { AndroidWidgetView, type WidgetView } from '../components/AndroidWidgetView'

export const androidWidgetSupported = true

/** Redraws every Tiny Fist Bump widget on the home screen; does nothing if there are none. */
export async function drawAndroidWidget(view: WidgetView): Promise<void> {
  await requestWidgetUpdate({
    widgetName: 'TinyFistBump',
    renderWidget: ({ width, height }) => <AndroidWidgetView view={view} width={width} height={height} />,
  })
}
