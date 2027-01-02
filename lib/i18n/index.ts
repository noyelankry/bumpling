import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'

import enCommon from './locales/en/common.json'
import enAuth from './locales/en/auth.json'
import enOnboarding from './locales/en/onboarding.json'
import enLmp from './locales/en/lmp.json'
import enCarePlan from './locales/en/carePlan.json'
import enCatchUp from './locales/en/catchUp.json'
import enCatchUpReview from './locales/en/catchUpReview.json'
import enBooked from './locales/en/booked.json'
import enHome from './locales/en/home.json'
import enPlan from './locales/en/plan.json'
import enReminders from './locales/en/reminders.json'
import enAlerts from './locales/en/alerts.json'
import enBabySize from './locales/en/babySize.json'
import enBag from './locales/en/bag.json'
import enBumpPhotos from './locales/en/bumpPhotos.json'
import enBrainDump from './locales/en/brainDump.json'
import enUpdates from './locales/en/updates.json'
import enWidget from './locales/en/widget.json'
import enFruit from './locales/en/fruit.json'
import enCravings from './locales/en/cravings.json'
import enBusiness from './locales/en/business.json'
import enAppointmentDetail from './locales/en/appointmentDetail.json'
import enAddItem from './locales/en/addItem.json'
import enAppointments from './locales/en/appointments.json'
import enEditBrainDump from './locales/en/editBrainDump.json'
import enProfile from './locales/en/profile.json'
import enTabs from './locales/en/tabs.json'
import enBirthPrefs from './locales/en/birthPrefs.json'
import enPrepareForBirth from './locales/en/prepareForBirth.json'
import enBirthPreferences from './locales/en/birthPreferences.json'
import enBirthPreferencesSummary from './locales/en/birthPreferencesSummary.json'
import enBirthPlanDocument from './locales/en/birthPlanDocument.json'
import enLegal from './locales/en/legal.json'
import enChangePassword from './locales/en/changePassword.json'
import enChangeLmp from './locales/en/changeLmp.json'
import enPartnerHome from './locales/en/partnerHome.json'
import enContractions from './locales/en/contractions.json'
import enSupport from './locales/en/support.json'
import enPregnancies from './locales/en/pregnancies.json'
import heCommon from './locales/he/common.json'
import heAuth from './locales/he/auth.json'
import heOnboarding from './locales/he/onboarding.json'
import heLmp from './locales/he/lmp.json'
import heCarePlan from './locales/he/carePlan.json'
import heCatchUp from './locales/he/catchUp.json'
import heCatchUpReview from './locales/he/catchUpReview.json'
import heBooked from './locales/he/booked.json'
import heHome from './locales/he/home.json'
import hePlan from './locales/he/plan.json'
import heReminders from './locales/he/reminders.json'
import heAlerts from './locales/he/alerts.json'
import heBabySize from './locales/he/babySize.json'
import heBag from './locales/he/bag.json'
import heBumpPhotos from './locales/he/bumpPhotos.json'
import heBrainDump from './locales/he/brainDump.json'
import heUpdates from './locales/he/updates.json'
import heWidget from './locales/he/widget.json'
import heFruit from './locales/he/fruit.json'
import heCravings from './locales/he/cravings.json'
import heBusiness from './locales/he/business.json'
import heAppointmentDetail from './locales/he/appointmentDetail.json'
import heAddItem from './locales/he/addItem.json'
import heAppointments from './locales/he/appointments.json'
import heEditBrainDump from './locales/he/editBrainDump.json'
import heProfile from './locales/he/profile.json'
import heTabs from './locales/he/tabs.json'
import heBirthPrefs from './locales/he/birthPrefs.json'
import hePrepareForBirth from './locales/he/prepareForBirth.json'
import heBirthPreferences from './locales/he/birthPreferences.json'
import heBirthPreferencesSummary from './locales/he/birthPreferencesSummary.json'
import heBirthPlanDocument from './locales/he/birthPlanDocument.json'
import heLegal from './locales/he/legal.json'
import heChangePassword from './locales/he/changePassword.json'
import heChangeLmp from './locales/he/changeLmp.json'
import hePartnerHome from './locales/he/partnerHome.json'
import heContractions from './locales/he/contractions.json'
import heSupport from './locales/he/support.json'
import hePregnancies from './locales/he/pregnancies.json'

export const defaultNS = 'common'

export const resources = {
  en: { common: enCommon, auth: enAuth, onboarding: enOnboarding, lmp: enLmp, carePlan: enCarePlan, catchUp: enCatchUp, catchUpReview: enCatchUpReview, booked: enBooked, home: enHome, plan: enPlan, reminders: enReminders, alerts: enAlerts, bag: enBag, babySize: enBabySize, bumpPhotos: enBumpPhotos, brainDump: enBrainDump, cravings: enCravings, fruit: enFruit, widget: enWidget, updates: enUpdates, business: enBusiness, appointmentDetail: enAppointmentDetail, addItem: enAddItem, appointments: enAppointments, editBrainDump: enEditBrainDump, profile: enProfile, tabs: enTabs, birthPrefs: enBirthPrefs, prepareForBirth: enPrepareForBirth, birthPreferences: enBirthPreferences, birthPreferencesSummary: enBirthPreferencesSummary, birthPlanDocument: enBirthPlanDocument, legal: enLegal, changePassword: enChangePassword, changeLmp: enChangeLmp, partnerHome: enPartnerHome, contractions: enContractions, support: enSupport, pregnancies: enPregnancies },
  he: { common: heCommon, auth: heAuth, onboarding: heOnboarding, lmp: heLmp, carePlan: heCarePlan, catchUp: heCatchUp, catchUpReview: heCatchUpReview, booked: heBooked, home: heHome, plan: hePlan, reminders: heReminders, alerts: heAlerts, bag: heBag, babySize: heBabySize, bumpPhotos: heBumpPhotos, brainDump: heBrainDump, cravings: heCravings, fruit: heFruit, widget: heWidget, updates: heUpdates, business: heBusiness, appointmentDetail: heAppointmentDetail, addItem: heAddItem, appointments: heAppointments, editBrainDump: heEditBrainDump, profile: heProfile, tabs: heTabs, birthPrefs: heBirthPrefs, prepareForBirth: hePrepareForBirth, birthPreferences: heBirthPreferences, birthPreferencesSummary: heBirthPreferencesSummary, birthPlanDocument: heBirthPlanDocument, legal: heLegal, changePassword: heChangePassword, changeLmp: heChangeLmp, partnerHome: hePartnerHome, contractions: heContractions, support: heSupport, pregnancies: hePregnancies },
} as const

i18next.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  defaultNS,
  ns: Object.keys(resources.en),
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false },
})

export default i18next
