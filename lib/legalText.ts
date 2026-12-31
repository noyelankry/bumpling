// The legal texts are plain text: a blank line between sections, the heading on a section's first line.
export type LegalLine = { text: string; bullet: boolean }
export type LegalSection = { heading?: string; lines: LegalLine[] }

const BULLET = /^(\u200f?)• /

export function legalSections(body: string): LegalSection[] {
  return body.split('\n\n').map(section => {
    const lines = section.split('\n')
    const heading = lines.length > 1 && !BULLET.test(lines[0]) ? lines.shift() : undefined
    // The invisible right-to-left mark stays: it sets the direction of a line that starts in English.
    return { heading, lines: lines.map(line => ({ text: line.replace(BULLET, '$1'), bullet: BULLET.test(line) })) }
  })
}
