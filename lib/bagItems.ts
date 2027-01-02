// What the hospital bag list suggests, merged with what they changed. No device or network access.
export const SUGGESTED = {
  mom: ['papers', 'preferences', 'clothes', 'goingHome', 'underwear', 'pads', 'bra', 'nursing', 'flipFlops', 'slippers', 'toiletries', 'energy', 'tens', 'oil', 'hair'],
  baby: ['carSeat', 'babyClothes', 'hat', 'blanket', 'diapers', 'cream', 'cloths'],
  partner: ['partnerClothes', 'partnerToiletries', 'snacks', 'battery', 'pillow', 'parking'],
  last: ['wallet', 'phone', 'medicines', 'glasses', 'brush', 'water', 'keys'],
} as const

export type BagSection = keyof typeof SUGGESTED
export type SuggestedId = (typeof SUGGESTED)[BagSection][number]
export const BAG_SECTIONS = Object.keys(SUGGESTED) as BagSection[]

/** `hidden` is a suggestion they said isn't needed. */
export type BagStatus = 'todo' | 'packed' | 'hidden'
/** `title` is only there for what they added themselves. */
export type BagItem = { id: string; section: BagSection; title: string | null; status: BagStatus }

const isSection = (section: string): section is BagSection => section in SUGGESTED

/** Suggestions first, in order, then their own, oldest first. */
export function bagItems(saved: { id: string; section: string; title: string | null; status: BagStatus }[]): BagItem[] {
  const status = new Map(saved.map(row => [row.id, row.status]))
  const own = saved.filter(row => row.title !== null).sort((a, b) => a.id.localeCompare(b.id))
  return BAG_SECTIONS.flatMap(section => [
    ...SUGGESTED[section].map(id => ({ id, section, title: null, status: status.get(id) ?? 'todo' as const })),
    ...own.flatMap(row => ((isSection(row.section) ? row.section : 'mom') === section ? [{ id: row.id, section, title: row.title, status: row.status }] : [])),
  ])
}

/** Done when something is packed and nothing is left. */
export function isPacked(items: BagItem[]): boolean {
  return items.some(item => item.status === 'packed') && !items.some(item => item.status === 'todo')
}

/** How many could already be packed. Last-minute things wait for the day itself. */
export function leftToPack(items: BagItem[]): number {
  return items.filter(item => item.section !== 'last' && item.status === 'todo').length
}
