#!/usr/bin/env node
// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver) which public pages changed.
// Usage: node scripts/indexnow.mjs [path ...]   (no paths = every URL in the live sitemap)
// The key file is served from frontend/public, because root-level files go to the web app.

const HOST = 'sneepcut.com'
const KEY = 'b55da6ef8a42e5eb676304082c639deb'
const ORIGIN = `https://${HOST}`

async function sitemapUrls() {
  const response = await fetch(`${ORIGIN}/sitemap.xml`)
  if (!response.ok) throw new Error(`sitemap: HTTP ${response.status}`)
  const xml = await response.text()
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
}

const paths = process.argv.slice(2)
const urlList = paths.length ? paths.map((path) => new URL(path, ORIGIN).href) : await sitemapUrls()

const keyResponse = await fetch(`${ORIGIN}/${KEY}.txt`)
const servedKey = keyResponse.ok ? (await keyResponse.text()).trim() : ''
if (servedKey !== KEY) throw new Error(`key file is not served at ${ORIGIN}/${KEY}.txt`)

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${ORIGIN}/${KEY}.txt`, urlList })
})
console.log(`IndexNow: HTTP ${response.status} for ${urlList.length} URLs`)
if (!response.ok && response.status !== 202) process.exitCode = 1
