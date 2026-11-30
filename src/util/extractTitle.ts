const separators = [
  '|',
  ' - ',
  ' — ',
  ' – ',
  ' · ',
  ' • ',
  ' / ',
  ' > ',
  ' » ',
  ' :: ',
  ' : ',
]
const sectionLength = 2

const normalise = (text: string) =>
  text.replace(/\s+/g, ' ').trim().toLowerCase()

export function extractTitle(title: string, heading?: string) {
  const normalisedHeading = heading ? normalise(heading) : ''

  for (const sep of separators) {
    if (!title.includes(sep)) {
      continue
    }

    const parts = title.split(sep).map((p) => p.trim())

    // prefer the section that matches the page heading, so short
    // titles are not mistaken for site branding
    const headingMatch =
      normalisedHeading && parts.find((p) => normalise(p) === normalisedHeading)
    if (headingMatch) {
      return headingMatch
    }

    // find the first substantial part (usually the page title)
    for (const part of parts) {
      if (part.split(/\s+/).length >= sectionLength) {
        return part
      }
    }

    // otherwise return the first non-empty part
    const firstPart = parts.find((p) => p.length > 0)
    if (firstPart) {
      return firstPart
    }
  }

  return title.trim()
}
