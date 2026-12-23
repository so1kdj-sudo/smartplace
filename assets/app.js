/* olivrank — data loading and table rendering (no external libraries) */
(function () {
  "use strict";

  var FILES = {
    oliveyoung: "data/oliveyoung.json",
    oliveyoungCategories: "data/oliveyoung-categories.json",
    daiso: "data/daiso.json",
    daisoWeekly: "data/daiso-weekly.json",
    travel: "data/travel.json",
    productEn: "data/product-en.json"
  };

  /* Korea Travel is temporarily hidden (noindex, files kept for later) while we focus on AdSense.
     When false, the insights page does not load travel.json, does not show the travel tile/section. */
  var TRAVEL_ENABLED = false;

  /* Display labels for Korean values kept verbatim in the product JSON files.
     Comparisons and styling still use the original Korean keys. */
  var FLAG_LABELS = {
    "오늘드림": "Today Delivery",
    "세일": "Sale",
    "쿠폰": "Coupon",
    "증정": "Gift",
    "1+1": "1+1",
    "2+1": "2+1"
  };

  var BADGE_LABELS = {
    "급상승": "Rising",
    "2026 BEST": "2026 BEST",
    "SNS 핫템": "SNS Hot",
    "국민득템": "Best Value",
    "2026 ROOKIE": "2026 Rookie",
    "천원의 행복": "₩1,000 Deal",
    "생활꿀템": "Life Hack",
    "UV 차단": "UV Protection"
  };

  var SHIPPING_LABELS = {
    "택배배송": "Parcel Delivery",
    "매장픽업": "Store Pickup",
    "오늘배송": "Same-day Delivery"
  };

  function labelFor(map, raw) {
    if (raw == null) return "";
    return Object.prototype.hasOwnProperty.call(map, raw) ? map[raw] : String(raw);
  }

  function flagLabel(raw) { return labelFor(FLAG_LABELS, raw); }
  function badgeLabel(raw) { return labelFor(BADGE_LABELS, raw); }
  function shippingLabel(raw) { return labelFor(SHIPPING_LABELS, raw); }

  var state = {
    page: document.body.getAttribute("data-page") || ""
  };

  /* English display names for the Korean product/brand strings kept in the ranking JSON files. */
  var productMap = { brands: {}, oliveyoung: {}, daiso: {} };

  function loadProductMap() {
    return getJSON(FILES.productEn).then(function (data) {
      productMap = {
        brands: (data && data.brands) || {},
        oliveyoung: (data && data.oliveyoung) || {},
        daiso: (data && data.daiso) || {}
      };
      return productMap;
    }).catch(function () { return productMap; });
  }

  function brandEn(raw) {
    if (raw == null) return "";
    var key = String(raw);
    return Object.prototype.hasOwnProperty.call(productMap.brands, key) ? productMap.brands[key] : key;
  }

  function nameEn(source, raw) {
    if (raw == null) return "";
    var key = String(raw);
    var map = source === "oliveyoung" ? productMap.oliveyoung : productMap.daiso;
    return map && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : key;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function groupNumber(value) {
    var parts = String(value).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  /* Approximate USD conversion for reference; actual payments are in KRW. */
  var KRW_PER_USD = 1333.33;

  function won(value) {
    if (typeof value !== "number" || isNaN(value)) return "";
    return "₩" + groupNumber(value);
  }

  function usd(value) {
    if (typeof value !== "number" || isNaN(value)) return "";
    var cents = Math.round(value / KRW_PER_USD * 100);
    var whole = Math.floor(cents / 100);
    var rem = cents % 100;
    return "$" + groupNumber(whole) + "." + (rem < 10 ? "0" + rem : rem);
  }

  function priceHtml(value, range) {
    var krw = won(value);
    if (!krw) return "";
    var approx = usd(value);
    return '<span class="price-krw">' + esc(krw + (range ? "~" : "")) + "</span>" +
      (approx ? '<span class="price-usd">(≈' + esc(approx) + ")</span>" : "");
  }

  function priceLabel(value, range) {
    var krw = won(value);
    if (!krw) return "";
    var approx = usd(value);
    return krw + (range ? "~" : "") + (approx ? " (≈" + approx + ")" : "");
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  function formatUpdated(iso) {
    if (!iso) return "Checking update time";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      var parts = new Intl.DateTimeFormat("en-US", {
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
      var kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
      return MONTHS[kst.getUTCMonth()] + " " + kst.getUTCDate() + ", " + kst.getUTCFullYear() +
        " at " + pad2(kst.getUTCHours()) + ":" + pad2(kst.getUTCMinutes()) + " (KST)";
    }
  }

  /* Parse counts written like "57만+", "2.3천명 보는 중", or "232명 보는 중". */
  function parseLocalizedCount(text) {
    if (text == null) return null;
    var s = String(text).replace(/\s+/g, "");
    var m = s.match(/([0-9]+(?:\.[0-9]+)?)(만|천)?/);
    if (!m) return null;
    var n = parseFloat(m[1]);
    if (isNaN(n)) return null;
    if (m[2] === "만") n *= 10000;
    else if (m[2] === "천") n *= 1000;
    return { count: n, plus: s.indexOf("+") >= 0 };
  }

  function compactCount(n) {
    if (n >= 1000000) {
      var m = Math.round(n / 100000) / 10;
      return (m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)) + "M";
    }
    if (n >= 1000) {
      var k = Math.round(n / 100) / 10;
      return (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)) + "K";
    }
    return String(Math.round(n));
  }

  /* "구매 57만+" -> "570K+ bought"; unknown formats fall back to the raw text. */
  function formatPurchase(raw) {
    if (!raw) return "";
    var parsed = parseLocalizedCount(raw);
    if (!parsed) return String(raw);
    return compactCount(parsed.count) + (parsed.plus ? "+" : "") + " bought";
  }

  /* "2.3천명 보는 중" -> "2.3K watching"; unknown formats fall back to the raw text. */
  function formatViewers(raw) {
    if (!raw) return "";
    var parsed = parseLocalizedCount(raw);
    if (!parsed) return String(raw);
    return compactCount(parsed.count) + " watching";
  }

  /* "9,999+" -> "9,999+ reviews" */
  function formatReviews(raw) {
    if (raw == null || raw === "") return "";
    var s = String(raw);
    return s + (s === "1" ? " review" : " reviews");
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
    return '<p class="state-msg">' + esc(message || "Couldn't load the ranking data. Please try again in a moment.") + "</p>";
  }

  function errorRow(colspan, message) {
    return '<tr><td class="state-cell" colspan="' + colspan + '">' +
      esc(message || "Couldn't load the ranking data. Please try again in a moment.") + "</td></tr>";
  }

  /* ---------- Home: Top 10 previews ---------- */

  function renderPreview(container, items, source) {
    if (!container) return;
    if (!items || !items.length) {
      container.innerHTML = errorBox("No ranking data to display.");
      return;
    }
    var top = items.slice(0, 10);
    var html = '<ol class="preview-list">';
    for (var i = 0; i < top.length; i++) {
      var it = top[i];
      var displayName = nameEn(source, it.name);
      var nameText = source === "oliveyoung"
        ? '<span class="brand">' + esc(brandEn(it.brand)) + "</span> " + esc(displayName)
        : esc(displayName);
      var nameHtml = it.url
        ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(it.name) + '">' + nameText + "</a>"
        : '<span title="' + esc(it.name) + '">' + nameText + "</span>";
      var price = priceHtml(it.price, it.price_range);
      html += '<li class="preview-item">' +
        '<span class="preview-rank">' + esc(it.rank) + "</span>" +
        '<span class="preview-name">' + nameHtml + "</span>" +
        '<span class="preview-price">' + price + "</span>" +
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
    var mapReq = loadProductMap();

    Promise.all([oyReq, dsReq, mapReq]).then(function (results) {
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

  /* ---------- Olive Young table ---------- */

  function oyRow(it) {
    var brand = brandEn(it.brand);
    var displayName = nameEn("oliveyoung", it.name);
    var tags = "";
    if (it.flags && it.flags.length) {
      tags = '<div class="tags">';
      for (var i = 0; i < it.flags.length; i++) {
        var f = it.flags[i];
        tags += '<span class="tag' + (f === "세일" ? " tag-sale" : "") + '">' + esc(flagLabel(f)) + "</span>";
      }
      tags += "</div>";
    }
    var nameHtml = it.url
      ? '<a class="product-link" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(it.name) + '">' + esc(displayName) + "</a>"
      : '<span class="product-link" title="' + esc(it.name) + '">' + esc(displayName) + "</span>";
    var price = '<span class="price-now">' + priceHtml(it.price, it.price_range) + "</span>" +
      (it.list_price ? '<span class="price-list">' + esc(won(it.list_price)) + "</span>" : "");

    return "<tr>" +
      '<td class="col-rank"><span class="rank-badge' + (it.rank <= 3 ? " is-top" : "") + '">' + esc(it.rank) + "</span></td>" +
      '<td class="col-brand">' + esc(brand) + "</td>" +
      '<td class="col-name"><span class="brand-inline">' + esc(brand) + "</span>" + nameHtml + tags + "</td>" +
      '<td class="col-price"><div class="price">' + price + "</div></td>" +
      "</tr>";
  }

  var OY_CATEGORY_KEYS = ["skincare", "mask", "suncare", "makeup"];

  function initOliveYoung() {
    var body = document.getElementById("oy-body");
    if (!body) return;
    var tabButtons = document.querySelectorAll("[data-oy-tab]");
    var panels = document.querySelectorAll("[data-oy-panel]");
    var note = document.getElementById("oy-tab-note");
    var categories = null;
    var overallCount = 0;

    function setNote(key) {
      if (!note) return;
      if (key === "overall") {
        note.textContent = overallCount ? "Overall Top " + overallCount : "";
      } else if (categories && categories[key]) {
        var cat = categories[key];
        note.textContent = (cat.title || key) + " Top " + ((cat.items || []).length);
      } else {
        note.textContent = "";
      }
    }

    function select(key) {
      if (key !== "overall" && !(categories && categories[key])) key = "overall";
      for (var i = 0; i < tabButtons.length; i++) {
        var on = tabButtons[i].getAttribute("data-oy-tab") === key;
        tabButtons[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      for (var j = 0; j < panels.length; j++) {
        panels[j].hidden = panels[j].getAttribute("data-oy-panel") !== key;
      }
      setNote(key);
      if (window.history && window.history.replaceState) {
        var hash = "#" + key;
        if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
      }
    }

    function renderCategory(key, cat) {
      var tbody = document.getElementById("oy-cat-" + key + "-body");
      if (!tbody) return;
      var items = (cat && cat.items) || [];
      if (!items.length) {
        tbody.innerHTML = errorRow(4, "No ranking data to display.");
        return;
      }
      var html = "";
      for (var i = 0; i < items.length; i++) html += oyRow(items[i]);
      tbody.innerHTML = html;
    }

    for (var t = 0; t < tabButtons.length; t++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          select(btn.getAttribute("data-oy-tab"));
        });
      })(tabButtons[t]);
    }

    window.addEventListener("hashchange", function () {
      var k = (window.location.hash || "").replace(/^#/, "");
      if (k === "overall" || (categories && categories[k])) select(k);
    });

    var overallReq = getJSON(FILES.oliveyoung).catch(function () { return null; });
    var catsReq = getJSON(FILES.oliveyoungCategories).catch(function () { return null; });
    var mapReq = loadProductMap();

    Promise.all([overallReq, catsReq, mapReq]).then(function (results) {
      var data = results[0];
      var catData = results[1];
      if (data && data.items && data.items.length) {
        overallCount = data.items.length;
        var html = "";
        for (var i = 0; i < data.items.length; i++) html += oyRow(data.items[i]);
        body.innerHTML = html;
      } else {
        body.innerHTML = errorRow(4);
      }

      if (catData && catData.categories) {
        categories = catData.categories;
        for (var c = 0; c < OY_CATEGORY_KEYS.length; c++) {
          var key = OY_CATEGORY_KEYS[c];
          if (categories[key]) renderCategory(key, categories[key]);
        }
      } else {
        // Category data unavailable: hide the category tabs and keep the overall table only.
        for (var b = 0; b < tabButtons.length; b++) {
          if (tabButtons[b].getAttribute("data-oy-tab") !== "overall") tabButtons[b].hidden = true;
        }
        for (var q = 0; q < panels.length; q++) {
          if (panels[q].getAttribute("data-oy-panel") !== "overall") panels[q].hidden = true;
        }
      }

      var latest = latestIso([data && data.updated_at, catData && catData.updated_at]);
      if (latest) setUpdated("oliveyoung", latest);

      var initial = (window.location.hash || "").replace(/^#/, "");
      if (initial !== "overall" && !(categories && categories[initial])) initial = "overall";
      select(initial);
    }).catch(function () {
      body.innerHTML = errorRow(4);
    });
  }

  /* ---------- Daiso table ---------- */

  function dsRow(it) {
    var displayName = nameEn("daiso", it.name);
    var badges = "";
    if (it.badges && it.badges.length) {
      badges = '<div class="tags">';
      for (var i = 0; i < it.badges.length; i++) {
        var b = it.badges[i];
        badges += '<span class="tag' + (b === "급상승" ? " tag-rising" : "") + '">' + esc(badgeLabel(b)) + "</span>";
      }
      badges += "</div>";
    }

    var metaParts = [];
    if (typeof it.rating === "number") metaParts.push("Rating " + it.rating.toFixed(1));
    if (it.reviews) metaParts.push(formatReviews(it.reviews));
    if (it.purchase) metaParts.push(formatPurchase(it.purchase));
    if (it.viewers) metaParts.push(formatViewers(it.viewers));
    var meta = metaParts.length ? '<div class="meta">' + esc(metaParts.join(" · ")) + "</div>" : "";

    var nameHtml = it.url
      ? '<a class="product-link" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(it.name) + '">' + esc(displayName) + "</a>"
      : '<span class="product-link" title="' + esc(it.name) + '">' + esc(displayName) + "</span>";

    return "<tr>" +
      '<td class="col-rank"><span class="rank-badge' + (it.rank <= 3 ? " is-top" : "") + '">' + esc(it.rank) + "</span></td>" +
      '<td class="col-name">' + nameHtml + badges + meta + "</td>" +
      '<td class="col-price"><div class="price"><span class="price-now">' + priceHtml(it.price) + "</span></div></td>" +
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
        body.innerHTML = errorRow(3);
        return;
      }
      var items = data.items || [];
      if (!items.length) {
        body.innerHTML = errorRow(3, "No ranking data to display.");
        return;
      }
      var html = "";
      for (var i = 0; i < items.length; i++) html += dsRow(items[i]);
      body.innerHTML = html;
      setUpdated("daiso", data.updated_at);
      if (note) {
        note.textContent = (kind === "weekly" ? "Weekly" : "Daily") + " ranking · " + items.length + " items";
      }
      for (var j = 0; j < tabButtons.length; j++) {
        var btn = tabButtons[j];
        btn.setAttribute("aria-pressed", btn.getAttribute("data-daiso-tab") === kind ? "true" : "false");
      }
    }

    function select(kind) {
      if (kind === "weekly" && !cache.weekly) {
        // Fall back to the daily list if weekly data isn't available yet.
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
    var mapReq = loadProductMap();

    Promise.all([dailyReq, weeklyReq, mapReq]).then(function () {
      var weeklyBtn = document.querySelector('[data-daiso-tab="weekly"]');
      if (!cache.weekly && weeklyBtn) weeklyBtn.hidden = true;
      var initial = window.location.hash === "#weekly" && cache.weekly ? "weekly" : "daily";
      select(initial);
      if (initial === "daily" && window.location.hash === "#weekly") {
        // Clean up the hash when weekly data is unavailable and the page was opened with #weekly.
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#daily");
        }
      }
    });
  }

  /* ---------- Korea Travel ---------- */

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

  function countText(n, unit) {
    var suffix = (n === 1 && /s$/.test(unit)) ? unit.slice(0, -1) : unit;
    return fmtCount(n) + suffix;
  }

  function travelSources(it) {
    var src = it.sources || [];
    var parts = [];
    for (var i = 0; i < src.length && i < 3; i++) {
      if (src[i].url) {
        parts.push('<a href="' + esc(src[i].url) + '" target="_blank" rel="noopener noreferrer">' +
          (src[i].date ? esc(src[i].date) : "Instagram post") + "</a>");
      }
    }
    return parts.length ? " · Source " + parts.join(", ") : "";
  }

  function travelLikes(it) {
    if (typeof it.likes !== "number") return "";
    return " · Likes " + fmtCount(it.likes) + (it.likes_partial ? "+" : "");
  }

  function mentionText(n) {
    return String(n) + (n === 1 ? " Instagram mention" : " Instagram mentions");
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
        '<p class="travel-meta">' + esc(mentionText(it.mentions)) + travelLikes(it) + travelSources(it) + "</p>" +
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
        box.innerHTML = errorBox("No travel data available.");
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
      return "Location permission is off. Turn on GPS (location) in your device and browser settings and allow access to see nearby recommendations.";
    }

    function onSuccess(pos) {
      travelState.pos = pos.coords;
      renderTravel();
      say("Sorted by nearest. The number on each card is its Instagram popularity rank, and distances are straight-line.");
      if (btn) btn.hidden = true;
    }

    function onError(err) {
      var text = "Couldn't determine your location. Please turn on GPS and try again.";
      if (err && err.code === 1) text = denyText();
      else if (err && err.code === 3) text = "Location is taking too long. Please turn on GPS and try again.";
      say(text);
    }

    function requestGeo() {
      if (!navigator.geolocation) { say("Location isn't available in this browser."); return; }
      say("Checking your location…");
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
        say("Location isn't available in this browser.");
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

  /* ---------- Ranking insights ---------- */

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
    return priceHtml(Math.round(value));
  }

  function isNum(value) {
    return typeof value === "number" && isFinite(value);
  }

  function statTile(label, value, sub, valueIsHtml) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + "</div>" +
      '<div class="stat-value">' + (valueIsHtml ? String(value) : esc(value)) + "</div>" +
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

  function sortedBars(map, total, unit, labelMap) {
    var rows = Object.keys(map).map(function (key) {
      return {
        label: labelMap ? labelFor(labelMap, key) : key,
        value: map[key],
        text: countText(map[key], unit) + " · " + fmtPct(pct(map[key], total))
      };
    });
    rows.sort(function (a, b) {
      if (b.value !== a.value) return b.value - a.value;
      return a.label.localeCompare(b.label);
    });
    return rows;
  }

  function itemLink(name, url, source) {
    var display = nameEn(source || "daiso", name);
    if (!url) return '<span title="' + esc(name) + '">' + esc(display) + "</span>";
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(name) + '">' + esc(display) + "</a>";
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
      tiles.push(statTile("Olive Young Today's Ranking", fmtCount(oy.items.length) + " items", "Public ranking across all categories"));
    }
    if (ds && ds.items && ds.items.length) {
      tiles.push(statTile("Daiso Daily Sales Ranking", fmtCount(ds.items.length) + " items", "Daily sales ranking list"));
    }
    if (weekly && weekly.items && weekly.items.length) {
      tiles.push(statTile("Daiso Weekly Sales Ranking", fmtCount(weekly.items.length) + " items", "Weekly sales ranking list"));
    }
    var sec = (travel && travel.sections) || {};
    var foreign = (sec.foreign && sec.foreign.items) || [];
    var korean = (sec.korean && sec.korean.items) || [];
    if (foreign.length || korean.length) {
      tiles.push(statTile("Korea Travel Recommended Places", fmtCount(foreign.length + korean.length) + " places",
        "International " + foreign.length + " · Korean " + korean.length));
    }
    if (!tiles.length) {
      box.innerHTML = errorBox("Couldn't load the data for analysis. Please try again in a moment.");
      return;
    }
    box.innerHTML = '<div class="stat-grid">' + tiles.join("") + "</div>" +
      '<p class="insight-note">These numbers are calculated in your browser directly from each data file when the page loads, so they update when the data updates.</p>';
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
      var b = brandEn(items[k].brand) || "Brand not listed";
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
      return { label: row.brand, value: row.count, text: countText(row.count, " items") + " · " + fmtPct(pct(row.count, items.length)) };
    });

    var flagMap = {};
    for (var f = 0; f < items.length; f++) {
      var fl = items[f].flags || [];
      for (var g = 0; g < fl.length; g++) flagMap[fl[g]] = (flagMap[fl[g]] || 0) + 1;
    }
    var flagRows = sortedBars(flagMap, items.length, " items", FLAG_LABELS);

    var html = '<div class="stat-grid">' +
      statTile("Average Sale Price", roundedWon(mean(prices)), "Based on " + prices.length + " items with a sale price", true) +
      statTile("Median Sale Price", roundedWon(median(prices)), "The middle value when prices are sorted", true);
    if (listedCount) {
      html += statTile("Average Discount Rate", fmtPct(mean(discounts)), "Based on " + listedCount + " items with a list price · vs. list price");
    }
    html += "</div>";

    if (minItem && maxItem) {
      html += '<h3 class="insight-sub">Highest and Lowest Priced Products</h3>' +
        '<table class="insight-table"><caption class="sr-only">Olive Young Top 100 highest and lowest priced products</caption>' +
        '<thead><tr><th>Type</th><th class="rank-num">Rank</th><th>Brand &amp; Product</th><th class="num">Sale Price</th></tr></thead><tbody>' +
        '<tr><td>Highest</td><td class="rank-num">No. ' + esc(maxItem.rank) + '</td><td><strong>' + esc(brandEn(maxItem.brand)) + "</strong> " + itemLink(maxItem.name, maxItem.url, "oliveyoung") + '</td><td class="num">' + priceHtml(maxItem.price) + "</td></tr>" +
        '<tr><td>Lowest</td><td class="rank-num">No. ' + esc(minItem.rank) + '</td><td><strong>' + esc(brandEn(minItem.brand)) + "</strong> " + itemLink(minItem.name, minItem.url, "oliveyoung") + '</td><td class="num">' + priceHtml(minItem.price) + "</td></tr>" +
        "</tbody></table>";
    }

    html += '<div class="insight-cols two">';
    html += '<div class="insight-col"><h3 class="insight-sub">Top 5 Brands by Share of Top 100</h3>' + barList(brandRows) +
      '<p class="insight-note">Counted by number of products; ties are ordered by the brand\'s best rank within the Top 100.</p></div>';
    if (flagRows.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">Product Label (Flag) Rates</h3>' + barList(flagRows) +
        '<p class="insight-note">A product can carry multiple labels, so the rates can add up to more than 100%.</p></div>';
    }
    html += "</div>";

    var text = "Putting the average and median sale price side by side shows how much a few expensive products pull the average up, and the average discount rate shows how much is cut from list price on products that show one. " +
      "Brand share counts how many products from the same brand made the Top 100; ties go to the brand with the higher best rank. ";
    if (flagRows.length) {
      text += "Product labels can stack multiple per product, so high-rate labels like the most common one ('" + flagRows[0].label + "', " + fmtPct(pct(flagRows[0].value, items.length)) + ") alone can't pick out products worth buying. ";
    }
    text += "Before purchasing, check the sale price, list price, and coupon conditions alongside the rank on Olive Young's official page.";
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="oliveyoung.html">View the Olive Young Today\'s Ranking Top 100 table</a> · <a href="guide-oliveyoung.html">Guide to reading the rankings</a></p>';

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
    var badgeRows = sortedBars(badgeMap, items.length, " items", BADGE_LABELS);
    var flagRows = sortedBars(flagMap, items.length, " items", SHIPPING_LABELS);

    var html = '<div class="stat-grid">';
    if (ratings.length) {
      html += statTile("Average Rating", mean(ratings).toFixed(2), "Based on " + ratings.length + " items with a rating · out of 5");
    }
    html += statTile("Products with 9,999+ Reviews", fmtCount(capCount) + " items", fmtPct(pct(capCount, items.length)) + " of all " + items.length + " items");
    html += statTile("Products Marked Rising", fmtCount(rising.length) + " items", fmtPct(pct(rising.length, items.length)) + " of all " + items.length + " items");
    html += "</div>";

    html += '<div class="insight-cols two">';
    if (badgeRows.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">Top Badges (products per badge)</h3>' + barList(badgeRows, "ds") +
        '<p class="insight-note">Counts the badges shown on products as-is. Check Daisomall\'s official page for the exact badge criteria.</p></div>';
    }
    if (flagRows.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">Delivery Label Rates</h3>' + barList(flagRows, "ds") +
        '<p class="insight-note">A product may show several delivery methods. Actual availability depends on your area and store stock.</p></div>';
    }
    html += "</div>";

    html += '<h3 class="insight-sub">Rising Products (' + fmtCount(rising.length) + ')</h3>';
    if (rising.length) {
      html += '<div class="rising-box" tabindex="0" role="region" aria-label="Rising products list"><ol class="rising-list">';
      for (var r = 0; r < rising.length; r++) {
        var ri = rising[r];
        html += '<li><span class="rising-rank">No. ' + esc(ri.rank) + '</span><span>' + itemLink(ri.name, ri.url, "daiso") + '</span><span class="rising-price">' + priceHtml(ri.price) + "</span></li>";
      }
      html += "</ol></div>";
      html += '<p class="insight-note">Listed in rank order; scroll within the box to see them all.</p>';
    } else {
      html += '<p class="insight-note">No products in this data are marked Rising.</p>';
    }

    var text = "Daiso's daily ratings cluster in the high range, so the average alone doesn't tell products apart, and '9,999+' is a cap displayed by the page, not an actual review count to add or average. ";
    if (badgeRows.length) {
      text += "Badges and delivery labels are counted as shown; the most common badge in this data is '" + badgeRows[0].label + "' (" + fmtCount(badgeRows[0].value) + " items). ";
    }
    text += "Rising is marked on " + fmtCount(rising.length) + " of " + fmtCount(items.length) + " products, so the label alone can't separate today's big movers—judge alongside rank, rating, and reviews. ";
    text += "The delivery label rates are a reference for how products can be received today; actual availability depends on your area and store stock.";
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="daiso.html">View the Daiso daily and weekly sales rankings</a> · <a href="guide-daiso.html">Guide to reading Daiso rankings</a></p>';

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
        statTile("Products on Both Lists", fmtCount(common.length) + " items", "Matched by identical product name") +
        statTile("Share of Weekly List", fmtPct(pct(common.length, wItems.length)), fmtCount(common.length) + " of " + fmtCount(wItems.length) + " weekly items") +
        statTile("Share of Daily List", fmtPct(pct(common.length, dItems.length)), fmtCount(common.length) + " of " + fmtCount(dItems.length) + " daily items") +
        "</div>";
    }

    var topWeekly = wItems.slice().sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); }).slice(0, 5);
    html += '<h3 class="insight-sub">Weekly Sales Ranking Top 5</h3>';
    html += '<table class="insight-table"><caption class="sr-only">Daiso weekly sales ranking top 5</caption><thead><tr><th class="rank-num">Weekly</th><th>Product</th><th class="num">Price</th>' +
      (dItems.length ? '<th class="num">Daily Rank</th>' : "") + "</tr></thead><tbody>";
    for (var t = 0; t < topWeekly.length; t++) {
      var w = topWeekly[t];
      var d = dItems.length ? dailyMap[normName(w.name)] : null;
      html += '<tr><td class="rank-num">No. ' + esc(w.rank) + '</td><td>' + itemLink(w.name, w.url, "daiso") + '</td><td class="num">' + priceHtml(w.price) + "</td>";
      if (dItems.length) html += '<td class="num">' + (d ? "No. " + esc(d.rank) : "—") + "</td>";
      html += "</tr>";
    }
    html += "</tbody></table>";
    if (dItems.length) {
      html += '<p class="insight-note">Daily rank is the position within the top ' + fmtCount(dItems.length) + ' of the daily list. A dash (—) means it\'s not on the daily list.</p>';
    }

    var text;
    if (dItems.length) {
      text = "Matching the two lists by product name, " + fmtCount(common.length) + " of " + fmtCount(wItems.length) + " weekly items (" + fmtPct(pct(common.length, wItems.length)) + ") also appear on the daily list, so short-term and weekly popularity overlap substantially. " +
        "Overlapping items can be read as steady sellers, while items seen only on the daily list reflect short-term demand driven by a day or a promotion. " +
        "Because even slightly different product names count as different products, the same product may be missing from the overlap count. " +
        "Low-cost everyday items like tissues and toilet paper, such as the weekly top 5, tend to hold their rank all week—steady demand that's easy to miss from the daily list alone.";
    } else {
      text = "Because the daily data couldn't be loaded, we've skipped the overlap comparison and show only the weekly list. " +
        "Weekly sales rankings tend to be led by products sold repeatedly over a week, so reading them alongside the daily ranking helps gauge steady demand. " +
        "Check prices and delivery availability on Daisomall's official page before purchasing.";
    }
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="daiso.html#weekly">View the Daiso weekly ranking table</a> · <a href="guide-daiso.html">Guide to reading Daiso rankings</a></p>';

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
      html += statTile("Sample Posts", fmtCount(sf + sk) + " posts", "English " + fmtCount(sf) + " · Korean " + fmtCount(sk));
    } else if (isNum(sf) || isNum(sk)) {
      html += statTile("Sample Posts", fmtCount(isNum(sf) ? sf : sk) + " posts", isNum(sf) ? "English-language posts" : "Korean-language posts");
    }
    if (foreign.length || korean.length) {
      html += statTile("Places Listed", fmtCount(foreign.length + korean.length) + " places", "International " + foreign.length + " · Korean " + korean.length);
    }
    if (korean.length) {
      html += statTile("Korean List: Mentioned Once", fmtCount(onceCount) + " places", fmtPct(pct(onceCount, korean.length)) + " of " + korean.length + " Korean places");
    }
    html += "</div>";

    function travelMeta(it) {
      var meta = mentionText(it.mentions);
      if (isNum(it.likes)) meta += " · Likes " + fmtCount(it.likes) + (it.likes_partial ? "+" : "");
      return meta;
    }

    function rankList(items) {
      var out = '<ol class="insight-list">';
      for (var r = 0; r < items.length; r++) {
        var it = items[r];
        out += '<li><span class="list-rank">No. ' + esc(it.rank) + '</span><span><span class="list-name">' + esc(it.name) + '</span> <span class="list-meta">' + esc(travelMeta(it)) + "</span></span></li>";
      }
      return out + "</ol>";
    }

    html += '<div class="insight-cols two">';
    if (foreign.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">Top 3 International Recommendations</h3>' + rankList(foreign.slice(0, 3)) + "</div>";
    }
    if (korean.length) {
      html += '<div class="insight-col"><h3 class="insight-sub">Top 3 Korean Recommendations</h3>' + rankList(korean.slice(0, 3)) + "</div>";
    }
    html += "</div>";

    var liked = korean.filter(function (it) { return isNum(it.likes); }).sort(function (a, b) { return b.likes - a.likes; });
    if (liked.length) {
      var topLiked = liked.slice(0, 5);
      html += '<h3 class="insight-sub">Top 5 Korean List Places by Total Likes</h3>';
      html += '<table class="insight-table"><caption class="sr-only">Top 5 places on the Korean recommendations list by total likes</caption><thead><tr><th class="rank-num">Like Rank</th><th>Place</th><th class="num">Total Likes</th><th class="num">Mentions</th><th class="num">Travel Section Rank</th></tr></thead><tbody>';
      for (var l = 0; l < topLiked.length; l++) {
        var li = topLiked[l];
        html += '<tr><td class="rank-num">No. ' + esc(l + 1) + '</td><td>' + esc(li.name) + '</td><td class="num">' + esc(fmtCount(li.likes) + (li.likes_partial ? "+" : "")) + '</td><td class="num">' + esc(li.mentions) + '</td><td class="num">No. ' + esc(li.rank) + "</td></tr>";
      }
      html += "</tbody></table>";
      html += '<p class="insight-note">Total likes is a simple sum of likes on the source posts; posts without a visible like count are excluded. A "+" means a partial total that omits some posts\' likes.</p>';
    }

    var text = "";
    if (hasBothSamples) {
      text += "The sample is small—" + fmtCount(sf) + " English and " + fmtCount(sk) + " Korean posts—so adding just one or two posts can shift the ranking significantly. ";
    } else {
      text += "The sample is small, so adding just one or two posts can shift the ranking significantly. ";
    }
    text += "Mentions show how often a place is named across multiple posts, while total likes shows the impact when a single post spreads widely; ranking uses mentions first and total likes only as a tiebreaker. ";
    if (liked.length) {
      text += "That's why the place with the most total likes, '" + liked[0].name + "', ranks No. " + liked[0].rank + " overall—like order and mention order don't always match. ";
    }
    text += "Places shown only in Reels or carousel images are missed when the caption doesn't name them, so double-check any place you plan to visit against the latest posts at the source links and map information.";
    html += '<p class="insight-text">' + esc(text) + "</p>";
    html += '<p class="insight-links"><a href="travel.html">View the Korea travel recommendation list</a> · <a href="guide-travel-instagram.html">Guide to reading Instagram travel recommendations</a></p>';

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
    var travelReq = TRAVEL_ENABLED ? getJSON(FILES.travel).catch(function () { return null; }) : Promise.resolve(null);
    var mapReq = loadProductMap();

    Promise.all([oyReq, dsReq, weeklyReq, travelReq, mapReq]).then(function (res) {
      var oy = res[0], ds = res[1], weekly = res[2], travel = res[3];

      renderInsightsSummary(oy, ds, weekly, travel);
      var latest = latestIso([
        oy && oy.updated_at,
        ds && ds.updated_at,
        weekly && weekly.updated_at,
        TRAVEL_ENABLED && travel && travel.updated_at
      ]);
      if (latest) setUpdated("insights", latest);

      show("oy", renderInsightsOy(oy));
      show("ds", renderInsightsDs(ds));
      show("weekly", renderInsightsWeekly(weekly, ds));
      show("travel", TRAVEL_ENABLED && renderInsightsTravel(travel));
    });
  }

  /* ---------- Start ---------- */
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
