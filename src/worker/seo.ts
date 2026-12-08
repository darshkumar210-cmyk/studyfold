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
  Rewrite SEO tags in the HTML response so crawlers and link previews see
  page-specific metadata before the client-side app has rendered.
*/

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/* Match a complete tag across line breaks and update only its content value. */
function setMeta(html: string, attr: 'name' | 'property', key: string, content: string): string {
  const pattern = new RegExp('<meta\\b(?=[^>]*\\b' + attr + '=["\\']' + key + '["\\'])[^>]*>', 'i')
  return html.replace(pattern, (tag) => {
    const contentPattern = /content\\s*=\\s*("[^"]*"|'[^']*')/i
    if (contentPattern.test(tag)) {
      return tag.replace(contentPattern, 'content="' + escapeHtml(content) + '"')
    }
    return tag.replace(/>$/, ' content="' + escapeHtml(content) + '" />')
  })
}

function setLink(html: string, rel: string, href: string): string {
  const pattern = new RegExp('<link\\b(?=[^>]*\\brel=["\\']' + rel + '["\\'])[^>]*>', 'i')
  return html.replace(pattern, (tag) => {
    const hrefPattern = /href\\s*=\\s*("[^"]*"|'[^']*')/i
    if (hrefPattern.test(tag)) return tag.replace(hrefPattern, 'href="' + escapeHtml(href) + '"')
    return tag.replace(/>$/, ' href="' + escapeHtml(href) + '" />')
  })
}

export function injectSeo(html: string, pathname: string): string {
  const page = pageSeo(pathname)
  const url = absoluteUrl(page.path)
  const image = absoluteUrl(OG_IMAGE)
  const jsonLd = JSON.stringify(buildJsonLd(page.path)).replace(/</g, '\\u003c')

  let out = html
    .replace(/<title>[\\s\\S]*?<\\/title>/, () => '<title>' + escapeHtml(page.title) + '</title>')
    .replace(/<script type="application\\/ld\\+json" id="seo-json-ld">[\\s\\S]*?<\\/script>/, () => '<script type="application/ld+json" id="seo-json-ld">' + jsonLd + '</script>')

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
