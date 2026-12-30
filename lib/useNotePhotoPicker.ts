import { Alert } from 'react-native'
import { useTranslation } from 'react-i18next'
import { showAlert } from './alert'
import type { PhotoSource } from './bumpPhotos'
import { notePhotoBackupOn, pickNotePhoto } from './notePhotos'

/** Asks camera or gallery, then hands over the chosen photo. */
export function useNotePhotoPicker(onPick: (photo: PhotoSource) => void): () => void {
  const { t } = useTranslation('brainDump')
  const pick = async (from: 'camera' | 'library') => {
    try {
      const photo = await pickNotePhoto(from)
      if (photo === 'denied') showAlert(t('cameraDeniedTitle'), t('cameraDeniedBody'))
      else if (photo) onPick(photo)
    } catch {
      showAlert(t('photoError'))
    }
  }
  return async () => Alert.alert(t('addPhoto'), t((await notePhotoBackupOn()) ? 'photoPrivacyBackup' : 'photoPrivacy'), [
    { text: t('takePhoto'), onPress: () => pick('camera') },
    { text: t('choosePhoto'), onPress: () => pick('library') },
    { text: t('cancel'), style: 'cancel' },
  ])
}
