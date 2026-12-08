# Sneep Cut: free growth kit

Search Console review of 8 December 2026 and what to do about each report.

## Search Console, report by report

| Report | Status on 8 Dec 2026 | Action |
| --- | --- | --- |
| Performance | 7 clicks, 538 impressions, average position 12.5 in 28 days | 18 guides answer the queries people already find us for; wave 4 added the platform-specific ones |
| Pages | All guides indexed or requested; blocked pages are login and dashboard, on purpose | Request indexing for the 24 wave 4 URLs, about 10 a day |
| Sitemaps | 126 URLs | Resubmit after each deploy |
| Core Web Vitals | Not enough real-user data yet | Lab test instead: PageSpeed mobile 100 performance, 100 accessibility, 100 best practices, 100 SEO, LCP 0.9 s |
| HTTPS | 0 problems | None |
| Breadcrumbs | 19 valid, 0 invalid | None |
| Manual actions | None | None |
| Links | 1 external link (florinbejera.com) | This is the weakest point: see the backlink list below |
| Achievements | 7 of 10 clicks for the next milestone | Follows from the rest |

## Done in code

- `llms.txt` at the site root lists the product, use-case, guide and comparison pages for AI search (ChatGPT, Perplexity, Gemini).
- IndexNow: key file at the root and `landing/scripts/indexnow.mjs`. Run `node scripts/indexnow.mjs` from `landing/` after a deploy to notify Bing, Yandex, Seznam and Naver. Bing results also feed ChatGPT search, Copilot and DuckDuckGo.
- Missing files such as `/foo.txt` or `/.well-known/...` now return 404 instead of the app page, so crawlers and AI agents do not index empty pages.

## Needs the account owner

These steps create accounts or sign in, so the owner does them, or approves them one by one.

### Bing Webmaster Tools

1. Open https://www.bing.com/webmasters and sign in with the Google account that owns Search Console.
2. Choose **Import from Google Search Console**. The site and sitemap are imported, with no DNS step.

### Directories that bring a backlink

Start with 5 to 8 relevant ones. Open each listing after it is published and check that the link is not `rel="nofollow"`.

| Directory | Why |
| --- | --- |
| There's An AI For That (theresanaiforthat.com) | Large AI directory, free submission |
| Futurepedia (futurepedia.io) | AI tool directory with many visitors |
| AlternativeTo (alternativeto.net) | Lists Sneep Cut as an alternative to OpusClip, Vizard and Klap |
| SaaSHub (saashub.com) | Alternatives pages for the same competitors |
| Product Hunt (producthunt.com) | A launch day brings visits and a profile link |
| Toolify (toolify.ai) | AI tool directory with category pages |
| Indie Hackers (indiehackers.com) | Product page and build-in-public posts |

### Own profiles

Put https://sneepcut.com in the bio or About section of the Sneep Cut accounts on Instagram, Facebook, TikTok and YouTube, and in the description of every published clip where links are allowed. When the profiles exist, send their URLs so they can be added to the site's Organization schema (`sameAs`).

## Listing texts

**Name:** Sneep Cut

**Tagline (60 characters):** Turn long videos into captioned clips and schedule them

**Short description (EN):** Sneep Cut turns long videos into vertical clips with captions. It finds the strongest moments, crops them to 9:16 and publishes or schedules them to Instagram, Facebook, TikTok and YouTube Shorts from one calendar. Free plan available. Interface in English, Romanian and Spanish.

**Descriere scurtă (RO):** Sneep Cut transformă videoclipurile lungi în clipuri verticale cu subtitrări. Găsește cele mai bune momente, le încadrează în 9:16 și le publică sau le programează pe Instagram, Facebook, TikTok și YouTube Shorts dintr-un singur calendar. Are plan gratuit. Interfață în română, engleză și spaniolă.

**Descripción corta (ES):** Sneep Cut convierte videos largos en clips verticales con subtítulos. Encuentra los mejores momentos, los encuadra en 9:16 y los publica o programa en Instagram, Facebook, TikTok y YouTube Shorts desde un solo calendario. Tiene plan gratuito. Interfaz en español, inglés y rumano.

**Categories:** AI video editor, video clipping, social media scheduling, captions

**Pricing:** Freemium (Free, Creator, Pro, Agency)

**Links:** https://sneepcut.com · https://sneepcut.com/pricing · https://sneepcut.com/guides

**Logo:** https://sneepcut.com/landing/brand/logo-512.png
