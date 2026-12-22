# olivrank

올리브영·다이소의 공개된 공식 판매 랭킹을 매일 모아 보여 주는 순수 정적 사이트입니다.
외부 라이브러리·CDN·이미지 없이 HTML/CSS/JS만으로 동작하며, GitHub Pages 같은 정적 호스팅에 그대로 올릴 수 있습니다.

## 폴더 구조

```
olivrank/
├── index.html          홈 (TOP 10 미리보기, 출처 안내)
├── oliveyoung.html     올리브영 오늘의 랭킹 TOP 100
├── daiso.html          다이소몰 판매 랭킹 (일간/주간)
├── about.html          사이트 소개
├── privacy.html        개인정보처리방침 (애드센스 대비)
├── contact.html        문의 (이메일 미정, TODO 주석 있음)
├── robots.txt          전체 허용 + sitemap
├── sitemap.xml         https://olivrank.com/ 기준 주요 URL
├── assets/
│   ├── style.css       공통 스타일 (모바일 우선)
│   ├── app.js          JSON을 읽어 표·미리보기 렌더링
│   └── favicon.svg     사이트 아이콘 (직접 만든 단순 도형)
└── data/
    ├── oliveyoung.json       올리브영 오늘의 랭킹 TOP 100
    ├── daiso.json            다이소몰 일간 랭킹 상위 90
    └── daiso-weekly.json     다이소몰 주간 랭킹 상위 60
```

## 데이터 갱신 방법

각 JSON 파일의 `items` 배열과 `updated_at`만 새 값으로 바꾸면 사이트가 바로 갱신됩니다.

### `data/oliveyoung.json`

| 필드 | 설명 |
| --- | --- |
| `source`, `source_url` | 출처 이름과 주소 |
| `collected_at` | 수집 날짜 (YYYY-MM-DD) |
| `updated_at` | 갱신 시각 (ISO 8601, +09:00) |
| `items[].rank` | 순위 (1~100) |
| `items[].brand` | 브랜드 |
| `items[].name` | 상품명 |
| `items[].price` | 표시 판매가 (원, 숫자) |
| `items[].list_price` | 정가 (원). 별도 정가 표시가 없으면 `null` |
| `items[].url` | 상품 URL (확인 못 하면 `null`) |
| `items[].flags` | 세일·쿠폰·증정·오늘드림·1+1·2+1 등 표시 |
| `items[].price_range` | 옵션 등으로 가격대가 있으면 `true` ('~' 표시) |

### `data/daiso.json`, `data/daiso-weekly.json`

| 필드 | 설명 |
| --- | --- |
| `ranking_type` | `일간` 또는 `주간` |
| `updated_at` | 갱신 시각 (ISO 8601, +09:00) |
| `items[].rank` | 순위 |
| `items[].name` | 상품명 |
| `items[].price` | 가격 (원, 숫자) |
| `items[].url` | 상품 URL. 확인 못 하면 `null` |
| `items[].rating` | 평점 (없으면 `null`) |
| `items[].reviews` | 리뷰 수 표시 문자열 (예: `"9,999+"`, 없으면 `null`) |
| `items[].purchase` | 구매 표시 (예: `"구매 57만+"`, 없으면 `null`) |
| `items[].viewers` | 보는 중 표시 (예: `"2.2천명 보는 중"`, 없으면 `null`) |
| `items[].badges` | 배지 목록 (2026 BEST, SNS 핫템, 2026 ROOKIE, 국민득템, 천원의 행복, 생활꿀템, UV 차단, 급상승 등) |
| `items[].rising` | 급상승 표시 여부 |
| `items[].flags` | 배송 표시 (택배배송/매장픽업/오늘배송) |

## 로컬에서 미리 보기

`fetch`로 JSON을 읽으므로 `file://`로 열면 동작하지 않습니다. 폴더에서 간단한 HTTP 서버를 띄워 확인하세요.

```bash
cd work/olivrank
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/ 열기
```

## 아직 정하지 않은 것

- 문의 이메일: `contact.html`, `privacy.html`에 "문의 이메일 준비 중"으로 표시되어 있고 TODO 주석이 있습니다.
- 애드센스 코드: 승인 전이므로 넣지 않았습니다.
- 도메인 `olivrank.com`: 아직 구매 전이며, canonical·OG·sitemap URL은 이 도메인 기준으로 작성했습니다.
