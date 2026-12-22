/* olivrank — 데이터 로딩 및 표 렌더링 (외부 라이브러리 없음) */
(function () {
  "use strict";

  var FILES = {
    oliveyoung: "data/oliveyoung.json",
    daiso: "data/daiso.json",
    daisoWeekly: "data/daiso-weekly.json",
    travel: "data/travel.json"
  };

  var state = {
    page: document.body.getAttribute("data-page") || ""
  };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function won(value) {
    if (typeof value !== "number" || isNaN(value)) return "";
    return value.toLocaleString("ko-KR") + "원";
  }

  function formatUpdated(iso) {
    if (!iso) return "업데이트 시각 확인 중";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      var parts = new Intl.DateTimeFormat("ko-KR", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(d);
      return parts + " (KST)";
    } catch (e) {
      return String(iso);
    }
  }

  function getJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  function setUpdated(scope, iso) {
    var nodes = document.querySelectorAll('[data-updated="' + scope + '"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = formatUpdated(iso);
      if (iso) nodes[i].setAttribute("datetime", iso);
    }
  }

  function errorBox(message) {
    return '<p class="state-msg">' + esc(message || "랭킹 데이터를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.") + "</p>";
  }

  function errorRow(colspan, message) {
    return '<tr><td class="state-cell" colspan="' + colspan + '">' +
      esc(message || "랭킹 데이터를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.") + "</td></tr>";
  }

  /* ---------- 홈: TOP 10 미리보기 ---------- */

  function renderPreview(container, items, source) {
    if (!container) return;
    if (!items || !items.length) {
      container.innerHTML = errorBox("표시할 랭킹 데이터가 없습니다.");
      return;
    }
    var top = items.slice(0, 10);
    var html = '<ol class="preview-list">';
    for (var i = 0; i < top.length; i++) {
      var it = top[i];
      var nameText = source === "oliveyoung"
        ? '<span class="brand">' + esc(it.brand) + "</span> " + esc(it.name)
        : esc(it.name);
      var nameHtml = it.url
        ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + nameText + "</a>"
        : nameText;
      var price = won(it.price) + (it.price_range ? "~" : "");
      var thumbHtml = it.image
        ? '<span class="preview-thumb"><img src="' + esc(it.image) + '" alt="" loading="lazy" width="40" height="40"></span>'
        : "";
      html += '<li class="preview-item' + (thumbHtml ? " has-thumb" : "") + '">' +
        '<span class="preview-rank">' + esc(it.rank) + "</span>" +
        thumbHtml +
        '<span class="preview-name">' + nameHtml + "</span>" +
        '<span class="preview-price">' + esc(price) + "</span>" +
        "</li>";
    }
    html += "</ol>";
    container.innerHTML = html;
  }

  function initHome() {
    var oyBox = document.getElementById("oy-top10");
    var dsBox = document.getElementById("ds-top10");

    var oyReq = getJSON(FILES.oliveyoung).catch(function () { return null; });
    var dsReq = getJSON(FILES.daiso).catch(function () { return null; });

    Promise.all([oyReq, dsReq]).then(function (results) {
      var oy = results[0];
      var ds = results[1];

      if (oy) renderPreview(oyBox, oy.items, "oliveyoung");
      else if (oyBox) oyBox.innerHTML = errorBox();

      if (ds) renderPreview(dsBox, ds.items, "daiso");
      else if (dsBox) dsBox.innerHTML = errorBox();

      var dates = [];
      if (oy && oy.updated_at) dates.push(oy.updated_at);
      if (ds && ds.updated_at) dates.push(ds.updated_at);
      if (dates.length) {
        dates.sort(function (a, b) { return new Date(b).getTime() - new Date(a).getTime(); });
        setUpdated("home", dates[0]);
      }
    });
  }

  /* ---------- 올리브영 표 ---------- */

  function thumbCell(it) {
    if (!it.image) return '<td class="col-thumb"><span class="thumb-empty" aria-hidden="true"></span></td>';
    var img = '<img src="' + esc(it.image) + '" alt="" loading="lazy" width="52" height="52">';
    var inner = it.url
      ? '<a class="thumb-link" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">' + img + "</a>"
      : '<span class="thumb-link">' + img + "</span>";
    return '<td class="col-thumb">' + inner + "</td>";
  }

  function oyRow(it) {
    var tags = "";
    if (it.flags && it.flags.length) {
      tags = '<div class="tags">';
      for (var i = 0; i < it.flags.length; i++) {
        var f = it.flags[i];
        tags += '<span class="tag' + (f === "세일" ? " tag-sale" : "") + '">' + esc(f) + "</span>";
      }
      tags += "</div>";
    }
    var nameHtml = it.url
      ? '<a class="product-link" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.name) + "</a>"
      : esc(it.name);
    var price = '<span class="price-now">' + esc(won(it.price) + (it.price_range ? "~" : "")) + "</span>" +
      (it.list_price ? '<span class="price-list">' + esc(won(it.list_price)) + "</span>" : "");

    return "<tr>" +
      '<td class="col-rank"><span class="rank-badge' + (it.rank <= 3 ? " is-top" : "") + '">' + esc(it.rank) + "</span></td>" +
      thumbCell(it) +
      '<td class="col-brand">' + esc(it.brand) + "</td>" +
      '<td class="col-name"><span class="brand-inline">' + esc(it.brand) + "</span>" + nameHtml + tags + "</td>" +
      '<td class="col-price"><div class="price">' + price + "</div></td>" +
      "</tr>";
  }

  function initOliveYoung() {
    var body = document.getElementById("oy-body");
    if (!body) return;
    getJSON(FILES.oliveyoung).then(function (data) {
      var items = data.items || [];
      if (!items.length) {
        body.innerHTML = errorRow(5, "표시할 랭킹 데이터가 없습니다.");
        return;
      }
      var html = "";
      for (var i = 0; i < items.length; i++) html += oyRow(items[i]);
      body.innerHTML = html;
      setUpdated("oliveyoung", data.updated_at);
    }).catch(function () {
      body.innerHTML = errorRow(5);
    });
  }

  /* ---------- 다이소 표 ---------- */

  function dsRow(it) {
    var badges = "";
    if (it.badges && it.badges.length) {
      badges = '<div class="tags">';
      for (var i = 0; i < it.badges.length; i++) {
        var b = it.badges[i];
        badges += '<span class="tag' + (b === "급상승" ? " tag-rising" : "") + '">' + esc(b) + "</span>";
      }
      badges += "</div>";
    }

    var metaParts = [];
    if (typeof it.rating === "number") metaParts.push("평점 " + it.rating.toFixed(1));
    if (it.reviews) metaParts.push("리뷰 " + it.reviews + "건");
    if (it.purchase) metaParts.push(it.purchase);
    if (it.viewers) metaParts.push(it.viewers);
    var meta = metaParts.length ? '<div class="meta">' + esc(metaParts.join(" · ")) + "</div>" : "";

    var nameHtml = it.url
      ? '<a class="product-link" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.name) + "</a>"
      : esc(it.name);

    return "<tr>" +
      '<td class="col-rank"><span class="rank-badge' + (it.rank <= 3 ? " is-top" : "") + '">' + esc(it.rank) + "</span></td>" +
      thumbCell(it) +
      '<td class="col-name">' + nameHtml + badges + meta + "</td>" +
      '<td class="col-price"><div class="price"><span class="price-now">' + esc(won(it.price)) + "</span></div></td>" +
      "</tr>";
  }

  function initDaiso() {
    var body = document.getElementById("ds-body");
    if (!body) return;
    var tabButtons = document.querySelectorAll("[data-daiso-tab]");
    var note = document.getElementById("ds-tab-note");
    var cache = {};

    function render(kind) {
      var data = cache[kind];
      if (!data) {
        body.innerHTML = errorRow(4);
        return;
      }
      var items = data.items || [];
      if (!items.length) {
        body.innerHTML = errorRow(4, "표시할 랭킹 데이터가 없습니다.");
        return;
      }
      var html = "";
      for (var i = 0; i < items.length; i++) html += dsRow(items[i]);
      body.innerHTML = html;
      setUpdated("daiso", data.updated_at);
      if (note) {
        note.textContent = (kind === "weekly" ? "주간" : "일간") + " 랭킹 " + items.length + "개 상품";
      }
      for (var j = 0; j < tabButtons.length; j++) {
        var btn = tabButtons[j];
        btn.setAttribute("aria-pressed", btn.getAttribute("data-daiso-tab") === kind ? "true" : "false");
      }
    }

    function select(kind) {
      if (kind === "weekly" && !cache.weekly) {
        // 주간 데이터가 아직 없으면 일간으로 되돌린다.
        kind = "daily";
      }
      render(kind);
      if (window.history && window.history.replaceState) {
        var hash = kind === "weekly" ? "#weekly" : "#daily";
        if (window.location.hash !== hash) {
          window.history.replaceState(null, "", hash);
        }
      }
    }

    for (var i = 0; i < tabButtons.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          select(btn.getAttribute("data-daiso-tab"));
        });
      })(tabButtons[i]);
    }

    var dailyReq = getJSON(FILES.daiso).then(function (data) {
      cache.daily = data;
      return data;
    }).catch(function () {
      cache.daily = null;
      return null;
    });

    var weeklyReq = getJSON(FILES.daisoWeekly).then(function (data) {
      cache.weekly = data;
      return data;
    }).catch(function () {
      cache.weekly = null;
      return null;
    });

    Promise.all([dailyReq, weeklyReq]).then(function () {
      var weeklyBtn = document.querySelector('[data-daiso-tab="weekly"]');
      if (!cache.weekly && weeklyBtn) weeklyBtn.hidden = true;
      var initial = window.location.hash === "#weekly" && cache.weekly ? "weekly" : "daily";
      select(initial);
      if (initial === "daily" && window.location.hash === "#weekly") {
        // 주간 데이터가 없는데 #weekly로 들어온 경우 정리
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#daily");
        }
      }
    });
  }

  /* ---------- 한국여행 ---------- */

  var travelState = { foreign: [], korean: [], pos: null };

  function haversine(lat1, lng1, lat2, lng2) {
    var toRad = Math.PI / 180;
    var R = 6371000;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function fmtDist(m) {
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + "m";
    return (m / 1000).toFixed(1) + "km";
  }

  function travelDistance(it) {
    if (!travelState.pos || typeof it.lat !== "number" || typeof it.lng !== "number") return null;
    return haversine(travelState.pos.latitude, travelState.pos.longitude, it.lat, it.lng);
  }

  function fmtCount(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function travelSources(it) {
    var src = it.sources || [];
    var parts = [];
    for (var i = 0; i < src.length && i < 3; i++) {
      if (src[i].url) {
        parts.push('<a href="' + esc(src[i].url) + '" target="_blank" rel="noopener noreferrer">' +
          (src[i].date ? esc(src[i].date) : "인스타 게시물") + "</a>");
      }
    }
    return parts.length ? " · 원문 " + parts.join(", ") : "";
  }

  function travelLikes(it) {
    if (typeof it.likes !== "number") return "";
    return " · 좋아요 " + fmtCount(it.likes) + (it.likes_partial ? "+" : "");
  }

  function travelCard(it) {
    var dist = travelDistance(it);
    var chip = it.category ? '<span class="travel-chip">' + esc(it.category) + "</span>" : "";
    var distHtml = dist == null ? "" : '<span class="travel-distance">' + esc(fmtDist(dist)) + "</span>";
    return '<article class="travel-item">' +
      '<div class="travel-rank" aria-hidden="true">' + esc(it.rank) + "</div>" +
      '<div class="travel-main">' +
        '<div class="travel-top"><h3 class="travel-name">' + esc(it.name) + "</h3>" + chip + distHtml + "</div>" +
        '<p class="travel-region">' + esc(it.region) + "</p>" +
        '<p class="travel-summary">' + esc(it.summary) + "</p>" +
        '<p class="travel-meta">인스타 언급 ' + esc(it.mentions) + "회" + travelLikes(it) + travelSources(it) + "</p>" +
      "</div>" +
      "</article>";
  }

  function renderTravel() {
    var secs = ["foreign", "korean"];
    for (var s = 0; s < secs.length; s++) {
      var box = document.getElementById("travel-" + secs[s]);
      if (!box) continue;
      var items = travelState[secs[s]].slice();
      if (!items.length) {
        box.innerHTML = errorBox("여행지 데이터가 없습니다.");
        continue;
      }
      if (travelState.pos) {
        items.sort(function (a, b) {
          var da = travelDistance(a), db = travelDistance(b);
          return (da == null ? Infinity : da) - (db == null ? Infinity : db);
        });
      }
      var html = "";
      for (var i = 0; i < items.length; i++) html += travelCard(items[i]);
      box.innerHTML = html;
    }
  }

  function initTravel() {
    var btn = document.getElementById("geo-btn");
    var msg = document.getElementById("geo-msg");

    function say(text) { if (msg) msg.textContent = text; }

    function denyText() {
      return "위치 권한이 꺼져 있어요. 기기와 브라우저 설정에서 GPS(위치)를 켜고 허용하면 가까운 추천 장소가 보여요.";
    }

    function onSuccess(pos) {
      travelState.pos = pos.coords;
      renderTravel();
      say("가까운 순으로 정렬했어요. 카드의 숫자는 인스타 인기 순위이고, 거리는 직선거리예요.");
      if (btn) btn.hidden = true;
    }

    function onError(err) {
      var text = "위치를 확인할 수 없어요. GPS를 켜고 다시 시도해 주세요.";
      if (err && err.code === 1) text = denyText();
      else if (err && err.code === 3) text = "위치 확인이 오래 걸려요. GPS를 켜고 다시 시도해 주세요.";
      say(text);
    }

    function requestGeo() {
      if (!navigator.geolocation) { say("이 브라우저에서는 위치 기능을 사용할 수 없어요."); return; }
      say("위치를 확인하는 중이에요…");
      navigator.geolocation.getCurrentPosition(onSuccess, onError, {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000
      });
    }

    if (btn) btn.addEventListener("click", requestGeo);

    getJSON(FILES.travel).then(function (data) {
      var sec = data.sections || {};
      travelState.foreign = (sec.foreign && sec.foreign.items) || [];
      travelState.korean = (sec.korean && sec.korean.items) || [];
      setUpdated("travel", data.updated_at);
      renderTravel();

      if (!navigator.geolocation) {
        if (btn) btn.hidden = true;
        say("이 브라우저에서는 위치 기능을 사용할 수 없어요.");
        return;
      }
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: "geolocation" }).then(function (status) {
          if (status.state === "granted") requestGeo();
          else if (status.state === "denied") say(denyText());
          status.onchange = function () { if (status.state === "granted") requestGeo(); };
        }).catch(function () {});
      }
    }).catch(function () {
      var f = document.getElementById("travel-foreign");
      var k = document.getElementById("travel-korean");
      if (f) f.innerHTML = errorBox();
      if (k) k.innerHTML = errorBox();
    });
  }

  /* ---------- 랭킹 분석 (insights) ---------- */

  function mean(nums) {
    if (!nums || !nums.length) return NaN;
    var sum = 0;
    for (var i = 0; i < nums.length; i++) sum += nums[i];
    return sum / nums.length;
  }

  function median(nums) {
    if (!nums || !nums.length) return NaN;
    var a = nums.slice().sort(function (x, y) { return x - y; });
    var mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  }

  function pct(part, total) {
    if (!total) return NaN;
    return (part / total) * 100;
  }

  function fmtPct(value) {
    if (typeof value !== "number" || !isFinite(value)) return "";
    var rounded = Math.round(value * 10) / 10;
    return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)) + "%";
  }

  function roundedWon(value) {
    if (typeof value !== "number" || !isFinite(value)) return "";
    return won(Math.round(value));
  }

  function isNum(value) {
    return typeof value === "number" && isFinite(value);
  }

  function statTile(label, value, sub) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + "</div>" +
      '<div class="stat-value">' + esc(value) + "</div>" +
      (sub ? '<div class="stat-sub">' + esc(sub) + "</div>" : "") +
      "</div>";
  }

  function barList(rows, tone) {
    if (!rows || !rows.length) return "";
    var max = 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].value > max) max = rows[i].value;
    }
    var html = '<ul class="bar-list">';
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      var width = max > 0 ? (r.value / max) * 100 : 0;
      html += '<li class="bar-row">' +
        '<span class="bar-label" title="' + esc(r.label) + '">' + esc(r.label) + "</span>" +
        '<span class="bar-track"><span class="bar-fill' + (tone ? " " + tone : "") + '" style="width:' + width.toFixed(1) + '%"></span></span>' +
        '<span class="bar-value">' + esc(r.text) + "</span>" +
        "</li>";
    }
    return html + "</ul>";
  }

  function sortedBars(map, total, unit) {
    var rows = Object.keys(map).map(function (key) {
      return { label: key, value: map[key], text: fmtCount(map[key]) + unit + " · " + fmtPct(pct(map[key], total)) };
    });
    rows.sort(function (a, b) {
      if (b.value !== a.value) return b.value - a.value;
      return a.label.localeCompare(b.label);
    });
    return rows;
  }

  function itemLink(name, url) {
    if (!url) return esc(name);
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(name) + "</a>";
  }

  function latestIso(list) {
    var dates = [];
    for (var i = 0; i < list.length; i++) if (list[i]) dates.push(list[i]);
    if (!dates.length) return null;
    dates.sort(function (a, b) { return new Date(b).getTime() - new Date(a).getTime(); });
    return dates[0];
  }

  function renderInsightsSummary(oy, ds, weekly, travel) {
    var box = document.getElementById("insight-summary");
    if (!box) return;
    var tiles = [];
    if (oy && oy.items && oy.items.length) {
      tiles.push(statTile("올리브영 오늘의 랭킹", fmtCount(oy.items.length) + "개", "전체 카테고리 공개 순위"));
    }
    if (ds && ds.items && ds.items.length) {
      tiles.push(statTile("다이소 일간 판매순위", fmtCount(ds.items.length) + "개", "판매 랭킹 일간 목록"));
    }
    if (weekly && weekly.items && weekly.items.length) {
      tiles.push(statTile("다이소 주간 판매순위", fmtCount(weekly.items.length) + "개", "판매 랭킹 주간 목록"));
    }
    var sec = (travel && travel.sections) || {};
    var foreign = (sec.foreign && sec.foreign.items) || [];
    var korean = (sec.korean && sec.korean.items) || [];
    if (foreign.length || korean.length) {
      tiles.push(statTile("한국여행 추천 장소", fmtCount(foreign.length + korean.length) + "곳",
        "외국인 " + foreign.length + "곳 · 한국인 " + korean.length + "곳"));
    }
    if (!tiles.length) {
      box.innerHTML = errorBox("분석할 데이터를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.");
      return;
    }
    box.innerHTML = '<div class="stat-grid">' + tiles.join("") + "</div>" +
      '<p class="insight-note">이 숫자는 페이지를 열 때 브라우저가 각 데이터 파일을 직접 계산한 값이라, 데이터가 갱신되면 함께 바뀝니다.</p>';
  }

  function renderInsightsOy(data) {
    var box = document.getElementById("insight-oy");
    var items = (data && data.items) || [];
    if (!box || !items.length) return false;

    var prices = [];
    var minItem = null, maxItem = null;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!isNum(it.price)) continue;
      prices.push(it.price);
      if (!minItem || it.price < minItem.price) minItem = it;
      if (!maxItem || it.price > maxItem.price) maxItem = it;
    }
    if (!prices.length) return false;

    var listedCount = 0;
    var discounts = [];
    for (var j = 0; j < items.length; j++) {
      var o = items[j];
      if (isNum(o.list_price) && o.list_price > 0 && isNum(o.price)) {
        listedCount++;
        discounts.push((1 - o.price / o.list_price) * 100);
      }
    }

    var brandMap = {};
    for (var k = 0; k < items.length; k++) {
      var b = items[k].brand || "브랜드 미표시";
      if (!brandMap[b]) brandMap[b] = { brand: b, count: 0, best: Infinity };
      brandMap[b].count++;
      if (isNum(items[k].rank) && items[k].rank < brandMap[b].best) brandMap[b].best = items[k].rank;
    }
    var brands = Object.keys(brandMap).map(function (key) { return brandMap[key]; });
    brands.sort(function (a, b2) {
      if (b2.count !== a.count) return b2.count - a.count;
      if (a.best !== b2.best) return a.best - b2.best;
      return a.brand.localeCompare(b2.brand);
    });
    var brandTop = brands.slice(0, 5);
    var brandRows = brandTop.map(function (row) {
      return { label: row.brand, value: row.count, text: fmtCount(row.count) + "개 · " + fmtPct(pct(row.count, items.length)) };
    });

    var flagMap = {};
    for (var f = 0; f < items.length; f++) {
      var fl = items[f].flags || [];
      for (var g = 0; g < fl.length; g++) flagMap[fl[g]] = (flagMap[fl[g]] || 0) + 1;
    }
    var flagRows = sortedBars(flagMap, items.length, "개");

    var html = '<div class="stat-grid">' +
      statTile("판매가 평균", roundedWon(mean(prices)), "판매가가 표시된 " + prices.length + "개 기준") +
      statTile("판매가 중간값", roundedWon(median(prices)), "순서대로 줄 세웠을 때 가운데 값");
    if (listedCount) {
      html += statTile("평균 할인율", fmtPct(mean(discounts)), "정가가 함께 표시된 " + listedCount + "개 기준 · 정가 대비");
    }
    html += "</div>";

    if (minItem && maxItem) {
      html += '<h3 class="insight-sub">최고가·최저가 상품</h3>' +
        '<table class="insight-table"><caption class="sr-only">올리브영 TOP 100 최고가·최저가 상품</caption>' +
        '<thead><tr><th>구분</th><th class="rank-num">순위</th><th>브랜드·상품명</th><th class="num">판매가</th></tr></thead><tbody>' +
        '<tr><td>최고가</td><td class="rank-num">' + esc(maxItem.rank) + '위</td><td><strong>' + esc(maxItem.brand) + "</strong> " + itemLink(maxItem.name, maxItem.url) + '</td><td class="num">' + esc(won(maxItem.price)) + "</td></tr>" +
        '<tr><td>최저가</td><td class="rank-num">' + esc(minItem.rank) + '위</td><td><strong>' + esc(minItem.brand) + "</strong> " + itemLink(minItem.name, minItem.url) + '</td><td class="num">' + esc(won(minItem.price)) + "</td></tr>" +
        "</tbody></table>";
    }

    html += '<div class="insight-cols two">';
    html += '<div class="insight-col"><h3 class="insight-sub">TOP 100 브랜드 점유 상위 5개</h3>' + barList(brandRows) +
      '<p class="insight-note">상품 수 기준이며, 개수가 같으면 TOP 100 안에서 가장 높은 순위가 앞선 브랜드를 먼저 적었습니다.</p></div>';
    if (flagRows.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">상품 표시(플래그) 비율</h3>' + barList(flagRows) +
        '<p class="insight-note">한 상품에 여러 표시가 함께 붙을 수 있어 비율의 합은 100%를 넘을 수 있습니다.</p></div>';
    }
    html += "</div>";

    var text = "판매가 평균과 중간값을 나란히 보면 비싼 상품 몇 개가 평균을 얼마나 끌어올리는지 가늠할 수 있고, 평균 할인율은 정가가 함께 표시된 상품에서 정가 대비 어느 정도 깎아 주는지 보여 줍니다. " +
      "브랜드 점유는 TOP 100 안에 같은 브랜드 상품이 몇 개나 들어왔는지를 센 것으로, 개수가 같으면 최고 순위가 높은 브랜드를 앞에 두었습니다. ";
    if (flagRows.length) {
      text += "상품 표시는 한 상품에 여러 개가 붙을 수 있어, 가장 많이 붙은 표시('" + flagRows[0].label + "', " + fmtPct(pct(flagRows[0].value, items.length)) + ")처럼 비율이 높은 표시만으로는 살 만한 상품을 가려내기 어렵습니다. ";
    }
    text += "실제 구매 전에는 순위와 함께 판매가·정가·쿠폰 조건을 올리브영 공식 페이지에서 확인하세요.";
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="oliveyoung.html">올리브영 오늘의 랭킹 TOP 100 표 보기</a> · <a href="guide-oliveyoung.html">랭킹 읽는 법 가이드</a></p>';

    box.innerHTML = html;
    setUpdated("insights-oy", data.updated_at);
    return true;
  }

  function renderInsightsDs(data) {
    var box = document.getElementById("insight-ds");
    var items = (data && data.items) || [];
    if (!box || !items.length) return false;

    var ratings = [];
    var capCount = 0;
    var badgeMap = {};
    var flagMap = {};
    var rising = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (isNum(it.rating)) ratings.push(it.rating);
      if (/9,999\+/.test(String(it.reviews == null ? "" : it.reviews).replace(/\s+/g, ""))) capCount++;
      var badges = it.badges || [];
      for (var b = 0; b < badges.length; b++) badgeMap[badges[b]] = (badgeMap[badges[b]] || 0) + 1;
      var flags = it.flags || [];
      for (var f = 0; f < flags.length; f++) flagMap[flags[f]] = (flagMap[flags[f]] || 0) + 1;
      if (it.rising === true || badges.indexOf("급상승") >= 0) rising.push(it);
    }
    rising.sort(function (a, c) { return (a.rank || 0) - (c.rank || 0); });
    var badgeRows = sortedBars(badgeMap, items.length, "개");
    var flagRows = sortedBars(flagMap, items.length, "개");

    var html = '<div class="stat-grid">';
    if (ratings.length) {
      html += statTile("평점 평균", mean(ratings).toFixed(2), "평점이 표시된 " + ratings.length + "개 기준 · 5점 만점");
    }
    html += statTile("리뷰 9,999+ 상품", fmtCount(capCount) + "개", "전체 " + items.length + "개 중 " + fmtPct(pct(capCount, items.length)));
    html += statTile("급상승 표시 상품", fmtCount(rising.length) + "개", "전체 " + items.length + "개 중 " + fmtPct(pct(rising.length, items.length)));
    html += "</div>";

    html += '<div class="insight-cols two">';
    if (badgeRows.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">배지 상위(배지별 상품 수)</h3>' + barList(badgeRows, "ds") +
        '<p class="insight-note">상품 이미지에 붙은 배지를 그대로 센 값입니다. 배지의 정확한 선정 기준은 다이소몰 공식 페이지를 확인하세요.</p></div>';
    }
    if (flagRows.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">배송 표시 비율</h3>' + barList(flagRows, "ds") +
        '<p class="insight-note">한 상품에 여러 배송 방식이 함께 표시될 수 있습니다. 실제 배송 가능 여부는 지역과 매장 재고에 따라 달라집니다.</p></div>';
    }
    html += "</div>";

    html += '<h3 class="insight-sub">급상승 상품 목록 (' + fmtCount(rising.length) + "개)</h3>";
    if (rising.length) {
      html += '<div class="rising-box" tabindex="0" role="region" aria-label="급상승 상품 목록"><ol class="rising-list">';
      for (var r = 0; r < rising.length; r++) {
        var ri = rising[r];
        html += '<li><span class="rising-rank">' + esc(ri.rank) + '위</span><span>' + itemLink(ri.name, ri.url) + '</span><span class="rising-price">' + esc(won(ri.price)) + "</span></li>";
      }
      html += "</ol></div>";
      html += '<p class="insight-note">순위 순으로 실었고, 목록 안에서 스크롤해 전체를 볼 수 있습니다.</p>';
    } else {
      html += '<p class="insight-note">이 데이터에는 급상승 표시 상품이 없습니다.</p>';
    }

    var text = "다이소 일간 순위의 평점은 높은 점수대에 몰려 있어 평균만으로는 상품 간 차이를 가리기 어렵고, 리뷰 '9,999+'는 페이지가 표시하는 상한값이라 실제 리뷰 수로 더하거나 평균을 낼 수 없습니다. ";
    if (badgeRows.length) {
      text += "배지와 배송 표시는 목록에 붙은 표시를 그대로 센 것으로, 이 데이터에서 가장 많은 배지는 '" + badgeRows[0].label + "'(" + fmtCount(badgeRows[0].value) + "개)입니다. ";
    }
    text += "급상승 표시는 " + fmtCount(items.length) + "개 중 " + fmtCount(rising.length) + "개 상품에 붙어 있어 표시만으로 '오늘 많이 오른 상품'을 가려내기 어려우니, 순위·평점·리뷰를 함께 보고 판단하세요. ";
    text += "배송 표시 비율은 오늘 어떤 방식으로 받을 수 있는지 보는 참고값이며, 실제 배송 가능 여부는 지역과 매장 재고에 따라 달라집니다.";
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="daiso.html">다이소 판매순위 일간·주간 표 보기</a> · <a href="guide-daiso.html">다이소 랭킹 읽는 법 가이드</a></p>';

    box.innerHTML = html;
    setUpdated("insights-ds", data.updated_at);
    return true;
  }

  function renderInsightsWeekly(weekly, daily) {
    var box = document.getElementById("insight-weekly");
    var wItems = (weekly && weekly.items) || [];
    if (!box || !wItems.length) return false;
    var dItems = (daily && daily.items) || [];

    function normName(name) {
      return String(name == null ? "" : name).replace(/\s+/g, " ").trim().toLowerCase();
    }

    var dailyMap = {};
    for (var i = 0; i < dItems.length; i++) dailyMap[normName(dItems[i].name)] = dItems[i];
    var common = [];
    for (var j = 0; j < wItems.length; j++) {
      if (dItems.length && Object.prototype.hasOwnProperty.call(dailyMap, normName(wItems[j].name))) {
        common.push(wItems[j]);
      }
    }

    var html = "";
    if (dItems.length) {
      html += '<div class="stat-grid">' +
        statTile("두 목록에 모두 있는 상품", fmtCount(common.length) + "개", "상품명이 같은 것끼리 비교") +
        statTile("주간 목록 내 비중", fmtPct(pct(common.length, wItems.length)), "주간 " + wItems.length + "개 중 " + common.length + "개") +
        statTile("일간 목록 내 비중", fmtPct(pct(common.length, dItems.length)), "일간 " + dItems.length + "개 중 " + common.length + "개") +
        "</div>";
    }

    var topWeekly = wItems.slice().sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); }).slice(0, 5);
    html += '<h3 class="insight-sub">주간 판매순위 상위 5개</h3>';
    html += '<table class="insight-table"><caption class="sr-only">다이소 주간 판매순위 상위 5개</caption><thead><tr><th class="rank-num">주간</th><th>상품명</th><th class="num">가격</th>' +
      (dItems.length ? '<th class="num">일간 순위</th>' : "") + "</tr></thead><tbody>";
    for (var t = 0; t < topWeekly.length; t++) {
      var w = topWeekly[t];
      var d = dItems.length ? dailyMap[normName(w.name)] : null;
      html += '<tr><td class="rank-num">' + esc(w.rank) + '위</td><td>' + itemLink(w.name, w.url) + '</td><td class="num">' + esc(won(w.price)) + "</td>";
      if (dItems.length) html += '<td class="num">' + (d ? esc(d.rank) + "위" : "—") + "</td>";
      html += "</tr>";
    }
    html += "</tbody></table>";
    if (dItems.length) {
      html += '<p class="insight-note">일간 순위는 일간 목록 상위 ' + fmtCount(dItems.length) + '개 안에서의 순위입니다. 일간 목록에 없으면 "—"로 표시했습니다.</p>';
    }

    var text;
    if (dItems.length) {
      text = "두 목록을 상품명으로 맞춰 보면 주간 " + wItems.length + "개 중 " + common.length + "개(" + fmtPct(pct(common.length, wItems.length)) + ")가 일간 목록에도 있어, 짧은 기간의 인기와 일주일 인기가 상당 부분 겹칩니다. " +
        "겹치는 상품은 꾸준히 팔리는 품목, 일간에만 보이는 상품은 하루·행사 영향이 큰 단기 수요로 나눠 읽을 수 있습니다. " +
        "상품명이 조금만 달라도 다른 상품으로 세므로 실제로 같은 상품이 공통 수에서 빠질 수 있습니다. " +
        "주간 상위 5개처럼 티슈·화장지 같은 저가 생활용품은 일주일 내내 순위가 유지되는 경우가 많아, 일간 목록만 보고는 놓치기 쉬운 꾸준한 수요를 보여 줍니다.";
    } else {
      text = "일간 데이터를 불러오지 못해 두 목록의 공통 상품 비교는 생략하고 주간 목록만 보여 드립니다. " +
        "주간 판매순위는 일주일 동안 반복해서 팔린 상품이 상위에 오르는 경향이 있어, 하루 단위 순위와 나눠 보면 꾸준한 수요를 가늠하기 좋습니다. " +
        "가격과 배송 가능 여부는 구매 전 다이소몰 공식 페이지에서 확인하세요.";
    }
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="daiso.html#weekly">다이소 주간 랭킹 표 보기</a> · <a href="guide-daiso.html">다이소 랭킹 읽는 법 가이드</a></p>';

    box.innerHTML = html;
    setUpdated("insights-weekly", weekly.updated_at);
    return true;
  }

  function renderInsightsTravel(data) {
    var box = document.getElementById("insight-travel");
    var sec = (data && data.sections) || {};
    var foreignSec = sec.foreign || {};
    var koreanSec = sec.korean || {};
    var foreign = (foreignSec.items || []).slice().sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); });
    var korean = (koreanSec.items || []).slice().sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); });
    if (!box || (!foreign.length && !korean.length)) return false;

    var sf = foreignSec.sample_posts, sk = koreanSec.sample_posts;
    var hasBothSamples = isNum(sf) && isNum(sk);
    var onceCount = 0;
    for (var i = 0; i < korean.length; i++) if (korean[i].mentions === 1) onceCount++;

    var html = '<div class="stat-grid">';
    if (hasBothSamples) {
      html += statTile("표본 게시물", fmtCount(sf + sk) + "개", "영어권 " + fmtCount(sf) + "개 · 한국어 " + fmtCount(sk) + "개");
    } else if (isNum(sf) || isNum(sk)) {
      html += statTile("표본 게시물", fmtCount(isNum(sf) ? sf : sk) + "개", isNum(sf) ? "영어권 게시물" : "한국어 게시물");
    }
    if (foreign.length || korean.length) {
      html += statTile("정리한 장소", fmtCount(foreign.length + korean.length) + "곳", "외국인 " + foreign.length + "곳 · 한국인 " + korean.length + "곳");
    }
    if (korean.length) {
      html += statTile("한국인 목록 1회 언급", fmtCount(onceCount) + "곳", "한국인 " + korean.length + "곳 중 " + fmtPct(pct(onceCount, korean.length)));
    }
    html += "</div>";

    function travelMeta(it) {
      var meta = "인스타 언급 " + it.mentions + "회";
      if (isNum(it.likes)) meta += " · 좋아요 " + fmtCount(it.likes) + (it.likes_partial ? "+" : "");
      return meta;
    }

    function rankList(items) {
      var out = '<ol class="insight-list">';
      for (var r = 0; r < items.length; r++) {
        var it = items[r];
        out += '<li><span class="list-rank">' + esc(it.rank) + '위</span><span><span class="list-name">' + esc(it.name) + '</span> <span class="list-meta">' + esc(travelMeta(it)) + "</span></span></li>";
      }
      return out + "</ol>";
    }

    html += '<div class="insight-cols two">';
    if (foreign.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">외국인 추천 상위 3곳</h3>' + rankList(foreign.slice(0, 3)) + "</div>";
    }
    if (korean.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">한국인 추천 상위 3곳</h3>' + rankList(korean.slice(0, 3)) + "</div>";
    }
    html += "</div>";

    var liked = korean.filter(function (it) { return isNum(it.likes); }).sort(function (a, b) { return b.likes - a.likes; });
    if (liked.length) {
      var topLiked = liked.slice(0, 5);
      html += '<h3 class="insight-sub">한국인 목록 좋아요 합 상위 5곳</h3>';
      html += '<table class="insight-table"><caption class="sr-only">한국인 추천 목록 좋아요 합 상위 5곳</caption><thead><tr><th class="rank-num">좋아요</th><th>장소</th><th class="num">좋아요 합</th><th class="num">언급</th><th class="num">여행 코너 순위</th></tr></thead><tbody>';
      for (var l = 0; l < topLiked.length; l++) {
        var li = topLiked[l];
        html += '<tr><td class="rank-num">' + esc(l + 1) + '위</td><td>' + esc(li.name) + '</td><td class="num">' + esc(fmtCount(li.likes) + (li.likes_partial ? "+" : "")) + '</td><td class="num">' + esc(li.mentions) + '회</td><td class="num">' + esc(li.rank) + "위</td></tr>";
      }
      html += "</tbody></table>";
      html += '<p class="insight-note">좋아요 합은 출처 게시물 좋아요의 단순 합이며, 좋아요 수가 없는 게시물은 합에서 빠집니다. "+"는 일부 게시물의 좋아요가 빠진 부분 집계입니다.</p>';
    }

    var text = "";
    if (hasBothSamples) {
      text += "표본 게시물은 영어권 " + fmtCount(sf) + "개, 한국어 " + fmtCount(sk) + "개로 작아서 게시물 한두 개만 더해져도 순위가 크게 흔들릴 수 있습니다. ";
    } else {
      text += "표본 게시물 수가 작아서 게시물 한두 개만 더해져도 순위가 크게 흔들릴 수 있습니다. ";
    }
    text += "언급 수는 여러 게시물에서 이름이 반복해 나온 정도를, 좋아요 합은 한 게시물이 크게 퍼졌을 때의 영향력을 보여 주며, 순위는 언급 수를 먼저 보고 좋아요 합은 같을 때만 씁니다. ";
    if (liked.length) {
      text += "그래서 좋아요 합이 가장 큰 '" + liked[0].name + "'의 종합 순위는 " + liked[0].rank + "위로, 좋아요 순서와 언급 순서가 꼭 같지는 않습니다. ";
    }
    text += "릴스·캐러셀 이미지 속 장소는 캡션에 이름이 없으면 빠지므로, 실제로 가볼 곳은 원문 링크의 최신 게시물과 지도 정보로 한 번 더 확인하세요.";
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="travel.html">한국여행 추천 목록 보기</a> · <a href="guide-travel-instagram.html">인스타 여행 추천 읽는 법 가이드</a></p>';

    box.innerHTML = html;
    setUpdated("insights-travel", data.updated_at);
    return true;
  }

  function initInsights() {
    if (!document.getElementById("insight-summary")) return;

    var sections = {
      oy: document.getElementById("sec-oy"),
      ds: document.getElementById("sec-ds"),
      weekly: document.getElementById("sec-weekly"),
      travel: document.getElementById("sec-travel")
    };

    function show(key, ok) {
      if (sections[key]) sections[key].hidden = !ok;
    }

    var oyReq = getJSON(FILES.oliveyoung).catch(function () { return null; });
    var dsReq = getJSON(FILES.daiso).catch(function () { return null; });
    var weeklyReq = getJSON(FILES.daisoWeekly).catch(function () { return null; });
    var travelReq = getJSON(FILES.travel).catch(function () { return null; });

    Promise.all([oyReq, dsReq, weeklyReq, travelReq]).then(function (res) {
      var oy = res[0], ds = res[1], weekly = res[2], travel = res[3];

      renderInsightsSummary(oy, ds, weekly, travel);
      var latest = latestIso([
        oy && oy.updated_at,
        ds && ds.updated_at,
        weekly && weekly.updated_at,
        travel && travel.updated_at
      ]);
      if (latest) setUpdated("insights", latest);

      show("oy", renderInsightsOy(oy));
      show("ds", renderInsightsDs(ds));
      show("weekly", renderInsightsWeekly(weekly, ds));
      show("travel", renderInsightsTravel(travel));
    });
  }

  /* ---------- 시작 ---------- */
  function init() {
    if (state.page === "home") initHome();
    else if (state.page === "oliveyoung") initOliveYoung();
    else if (state.page === "daiso") initDaiso();
    else if (state.page === "travel") initTravel();
    else if (state.page === "insights") initInsights();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
