import type { RefObject } from 'react'
import type { View } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import * as Sharing from 'expo-sharing'
import { captureRef } from 'react-native-view-shot'

/** Opens the share sheet with a picture of a view. */
export async function shareView(view: RefObject<View | null>, fileName: string): Promise<void> {
  const picture = await captureRef(view, { format: 'png', result: 'base64' })
  // The share sheet shows the file's name.
  const named = `${FileSystem.cacheDirectory}${fileName}.png`
  await FileSystem.writeAsStringAsync(named, picture, { encoding: FileSystem.EncodingType.Base64 })
  await Sharing.shareAsync(named, { mimeType: 'image/png', UTI: 'public.png' })
}
