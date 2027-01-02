// Clears what this phone keeps of an account in memory, in the widget and for offline use. Deletes nothing on the server.
import { clearBag } from './bag'
import { forgetSeenAlerts } from './seenAlerts'
import { clearBirthPrefsData } from './birthPrefs'
import { clearBrainDumpData } from './brainDump'
import { clearCarePlanData } from './carePlan'
import { clearCravingPartner } from './cravings'
import { clearMomContactData } from './momContact'
import { clearPartnerData } from './partner'
import { forgetPartnerCheck } from './partnerInvite'
import { clearPrevious } from './previousPregnancies'
import { clearProfileCache } from './profileData'
import { forgetLastUser } from './session'
import { clearWidget } from './widget'

export async function clearAccount(): Promise<void> {
  clearBag()
  clearCravingPartner()
  clearPrevious()
  forgetSeenAlerts()
  clearProfileCache()
  forgetPartnerCheck()
  await Promise.all([forgetLastUser(), clearBrainDumpData(), clearCarePlanData(), clearPartnerData(), clearBirthPrefsData(), clearMomContactData()])
  await clearWidget()
}
