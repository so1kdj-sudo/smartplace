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

  /* ---------- 시작 ---------- */
  function init() {
    if (state.page === "home") initHome();
    else if (state.page === "oliveyoung") initOliveYoung();
    else if (state.page === "daiso") initDaiso();
    else if (state.page === "travel") initTravel();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
