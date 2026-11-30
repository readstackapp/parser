import metascraper from 'metascraper'
import description from 'metascraper-description'
import image from 'metascraper-image'
import title from 'metascraper-title'

export type OgMeta = {
  title?: string
  image?: string
  description?: string
}

export async function extractOgMeta(
  html: string,
  url: string,
): Promise<OgMeta> {
  const metascraperInstance = metascraper([title(), image(), description()])
  return metascraperInstance({
    html,
    url,
  })
}
