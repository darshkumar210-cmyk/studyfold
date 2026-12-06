import {
  OG_IMAGE,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  SITE_LOCALE,
  SITE_NAME,
  absoluteUrl,
  buildJsonLd,
  pageSeo,
} from '../shared/seo'

/*
  A single-page app answers every path with the same index.html, so a crawler or
  a chat-app link preview would otherwise read the home page's canonical URL on
  /app/quiz. The assets handler's HTML is rewritten here, before it is sent, so
  the title, description, robots, canonical, social tags and structured data
  match the path that was asked for.
*/

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function setMeta(html: string, attr: 'name' | 'property', key: string, content: string): string {
  const pattern = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`)
  return html.replace(pattern, () => `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`)
}

function setLink(html: string, rel: string, href: string): string {
  const pattern = new RegExp(`<link rel="${rel}" href="[^"]*"\\s*/?>`)
  return html.replace(pattern, () => `<link rel="${rel}" href="${escapeHtml(href)}" />`)
}

export function injectSeo(html: string, pathname: string): string {
  const page = pageSeo(pathname)
  const url = absoluteUrl(page.path)
  const image = absoluteUrl(OG_IMAGE)
  // `</script>` inside the JSON would end the tag early.
  const jsonLd = JSON.stringify(buildJsonLd(page.path)).replace(/</g, '\\u003c')

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`)
    .replace(/<script type="application\/ld\+json" id="seo-json-ld">[\s\S]*?<\/script>/, () => `<script type="application/ld+json" id="seo-json-ld">${jsonLd}</script>`)

  out = setLink(out, 'canonical', url)
  out = setMeta(out, 'name', 'description', page.description)
  out = setMeta(out, 'name', 'robots', page.robots)
  out = setMeta(out, 'property', 'og:site_name', SITE_NAME)
  out = setMeta(out, 'property', 'og:locale', SITE_LOCALE)
  out = setMeta(out, 'property', 'og:title', page.title)
  out = setMeta(out, 'property', 'og:description', page.description)
  out = setMeta(out, 'property', 'og:url', url)
  out = setMeta(out, 'property', 'og:image', image)
  out = setMeta(out, 'property', 'og:image:alt', OG_IMAGE_ALT)
  out = setMeta(out, 'property', 'og:image:width', String(OG_IMAGE_WIDTH))
  out = setMeta(out, 'property', 'og:image:height', String(OG_IMAGE_HEIGHT))
  out = setMeta(out, 'name', 'twitter:title', page.title)
  out = setMeta(out, 'name', 'twitter:description', page.description)
  out = setMeta(out, 'name', 'twitter:image', image)

  return out
}
