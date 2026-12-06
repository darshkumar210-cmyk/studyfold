import { useEffect } from 'react'

import { OG_IMAGE, OG_IMAGE_ALT, OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, SITE_LOCALE, SITE_NAME, absoluteUrl, buildJsonLd, pageSeo } from '../shared/seo'

/*
  The client half of the SEO tags. The Worker already writes them for the page a
  crawler first sees; this keeps them correct when the router moves between
  pages without a reload, and in `vite dev`.
*/

function meta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function link(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

export function useSeo(path: string) {
  useEffect(() => {
    const page = pageSeo(path)
    const url = absoluteUrl(page.path)
    const image = absoluteUrl(OG_IMAGE)

    document.title = page.title
    meta('name', 'description', page.description)
    meta('name', 'robots', page.robots)
    link('canonical', url)

    meta('property', 'og:type', 'website')
    meta('property', 'og:site_name', SITE_NAME)
    meta('property', 'og:locale', SITE_LOCALE)
    meta('property', 'og:title', page.title)
    meta('property', 'og:description', page.description)
    meta('property', 'og:url', url)
    meta('property', 'og:image', image)
    meta('property', 'og:image:alt', OG_IMAGE_ALT)
    meta('property', 'og:image:width', String(OG_IMAGE_WIDTH))
    meta('property', 'og:image:height', String(OG_IMAGE_HEIGHT))

    meta('name', 'twitter:card', 'summary_large_image')
    meta('name', 'twitter:title', page.title)
    meta('name', 'twitter:description', page.description)
    meta('name', 'twitter:image', image)

    const json = document.getElementById('seo-json-ld')
    if (json) json.textContent = JSON.stringify(buildJsonLd(page.path))
  }, [path])
}
