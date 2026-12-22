# olivrank

A purely static site that collects and presents Olive Young's and Daiso's public official sales rankings every day.
It runs on HTML/CSS/JS alone with no external libraries, CDNs, or images, and can be deployed as-is to static hosting such as GitHub Pages.

## Folder structure

```
olivrank/
├── index.html          Home (Top 10 previews, source notes)
├── oliveyoung.html     Olive Young Today's Ranking Top 100
├── daiso.html          Daisomall sales ranking (daily/weekly)
├── travel.html         Korea travel recommendations from Instagram
├── insights.html       Today's ranking insights
├── guides.html         Guides index
├── guide-oliveyoung.html
├── guide-daiso.html
├── guide-travel-instagram.html
├── about.html          About the site
├── privacy.html        Privacy policy
├── contact.html        Contact
├── robots.txt          Allow all + sitemap
├── sitemap.xml         Main URLs under https://olivrank.com/
├── assets/
│   ├── style.css       Shared styles (mobile first)
│   ├── app.js          Reads JSON and renders tables/previews
│   └── favicon.svg     Site icon (simple shapes, made by hand)
└── data/
    ├── oliveyoung.json       Olive Young Today's Ranking Top 100
    ├── daiso.json            Daisomall daily ranking top 90
    ├── daiso-weekly.json     Daisomall weekly ranking top 60
    └── travel.json           Korea travel recommendation sample
```

## Updating the data

Replacing only the `items` array and `updated_at` in each JSON file updates the site immediately.

### `data/oliveyoung.json`

| Field | Description |
| --- | --- |
| `source`, `source_url` | Source name and URL |
| `collected_at` | Collection date (YYYY-MM-DD) |
| `updated_at` | Update time (ISO 8601, +09:00) |
| `items[].rank` | Rank (1–100) |
| `items[].brand` | Brand |
| `items[].name` | Product name |
| `items[].price` | Displayed sale price (KRW, number) |
| `items[].list_price` | List price (KRW). `null` if no separate list price is shown |
| `items[].url` | Product URL (`null` if it could not be confirmed) |
| `items[].flags` | Labels such as Sale, Coupon, Gift, Today Delivery, 1+1, 2+1 (stored in Korean) |
| `items[].price_range` | `true` when the price varies by option (`~` suffix) |

### `data/daiso.json`, `data/daiso-weekly.json`

| Field | Description |
| --- | --- |
| `ranking_type` | `일간` (daily) or `주간` (weekly) |
| `updated_at` | Update time (ISO 8601, +09:00) |
| `items[].rank` | Rank |
| `items[].name` | Product name |
| `items[].price` | Price (KRW, number) |
| `items[].url` | Product URL. `null` if it could not be confirmed |
| `items[].rating` | Rating (`null` if none) |
| `items[].reviews` | Review count display string (e.g. `"9,999+"`, `null` if none) |
| `items[].purchase` | Purchase count display string (e.g. `"구매 57만+"`, `null` if none) |
| `items[].viewers` | Watching-now display string (e.g. `"2.2천명 보는 중"`, `null` if none) |
| `items[].badges` | Badge list (2026 BEST, SNS 핫템, 2026 ROOKIE, 국민득템, 천원의 행복, 생활꿀템, UV 차단, 급상승, etc.) |
| `items[].rising` | Whether the product is marked rising |
| `items[].flags` | Delivery labels (택배배송 / 매장픽업 / 오늘배송) |

Product and brand names in the ranking JSON files remain in Korean exactly as published on the official store pages. `data/product-en.json` holds English display names (`brands`, `oliveyoung`, `daiso` maps) keyed by the original Korean strings, and the original Korean name is kept in each product link's hover `title`. `assets/app.js` uses that map plus label maps for flags, badges, shipping, and metadata; any missing key falls back to the original string. After a ranking refresh, run `python3 work/olivrank-tools/check_product_en.py` to list any new names or brands that need an English entry.

## Preview locally

The pages read JSON with `fetch`, so opening them via `file://` won't work. Start a simple HTTP server in the folder:

```bash
cd work/olivrank
python3 -m http.server 8000
# Open http://localhost:8000/ in a browser
```

## Notes

- Contact email: `so1kdj@gmail.com` (shown on `contact.html` and `privacy.html`)
- AdSense code: not included yet (pending approval)
- Domain `olivrank.com` is live; canonical, OG, and sitemap URLs use this domain
