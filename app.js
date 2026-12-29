/* TSV Reiterswiesen – Karten online (Demo)
   Statische Demo ohne Server: Veranstaltungen und Bestellungen liegen im Browser (localStorage). */
(function () {
  'use strict';

  // ---------------------------------------------------------------- utilities
  var WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var MO = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // inline SVG icons (no emoji: they render inconsistently across devices)
  var ICON = {
    calendar: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    ticket: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6z"/><path d="M12 7v10" stroke-dasharray="2 3"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.4a3 3 0 0 1 0 5.2M17.5 20a5.5 5.5 0 0 0-2-4.3"/></svg>',
    seat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6.5 10V6.5A2.5 2.5 0 0 1 9 4h6a2.5 2.5 0 0 1 2.5 2.5V10"/><rect x="4.5" y="10" width="15" height="6" rx="1.6"/><path d="M7.5 16v4M16.5 16v4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4.5" y="10" width="15" height="10" rx="2.6"/><path d="M8 10V7.6a4 4 0 0 1 8 0V10"/></svg>',
    mail: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5.5" width="18" height="13" rx="2.6"/><path d="m4 7.5 8 5.5 8-5.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14H8"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8h3l1.6-2h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.3"/></svg>'
  };
  function icon(n) { return ICON[n] || ''; }

  function eur(n) { return Number(n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }
  function parseDate(iso) { var p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function fmtDate(iso) {
    var dt = parseDate(iso);
    return WD[dt.getDay()] + ', ' + dt.getDate() + '. ' + MO[dt.getMonth()] + ' ' + dt.getFullYear();
  }
  function fmtShort(iso) {
    var dt = parseDate(iso);
    return { d: String(dt.getDate()), m: MO[dt.getMonth()].slice(0, 3) };
  }
  function fmtStamp(iso) {
    var dt = new Date(iso);
    return dt.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ', ' + dt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
  }
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function rand(n) {
    var s = '';
    for (var i = 0; i < (n || 4); i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return s;
  }

  // Zwei getrennte Seiten: index.html = Shop für Käufer, verein.html = Vereinsbereich
  var MODE = (typeof window !== 'undefined' && window.TSV_MODE === 'club') ? 'club' : 'shop';
  function shopPath() { return location.pathname.replace(/verein\.html$/, 'index.html'); }

  // ---------------------------------------------------------------- storage
  var K = { events: 'tsv_demo_events_v1', orders: 'tsv_demo_orders_v1', scans: 'tsv_demo_scans_v1', plans: 'tsv_demo_plans_v1' };
  var SEED_EVENTS = [
    {
      id: 'faschingssitzung-2027',
      name: 'Faschingssitzung 2027',
      date: '2027-01-30',
      time: '19:30',
      venue: 'Mehrzweckhalle Reiterswiesen',
      price: 12,
      capacity: 216,
      desc: 'Der Klassiker zum Start in die fünfte Jahreszeit: Büttenreden, Tanzgarden und die Prunksitzung des TSV. Einlass ab 18:30 Uhr, Saal bestuhlt mit nummerierten Plätzen.',
      tag: 'Sitzung mit Platznummer'
    },
    {
      id: 'kinderfasching-2027',
      name: 'Kinderfasching',
      date: '2027-02-09',
      time: '14:11',
      venue: 'Mehrzweckhalle Reiterswiesen',
      price: 5,
      capacity: 120,
      desc: 'Faschingsdienstag für die ganze Familie: Spiele, Musik und Kostümprämierung. Freie Platzwahl, Kinder unter 6 Jahren haben freien Eintritt.',
      tag: 'Freie Platzwahl'
    }
  ];

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function savedPlans() { return load(K.plans, []); }
  function events() {
    var evs = load(K.events, null);
    if (!evs || !evs.length) { save(K.events, SEED_EVENTS); return SEED_EVENTS.slice(); }
    return evs;
  }
  function getEvent(id) {
    var found = null;
    events().forEach(function (e) { if (e.id === id) found = e; });
    return found;
  }
  // Beim allerersten Aufruf ein paar Beispiel-Bestellungen anlegen, damit der
  // Vereinsbereich nicht leer startet. Namen und E-Mail sind neutral (Demo).
  var SEED_BUYERS = [
    { first: 'Familie', last: 'Huber', email: 'demo@example.de', pay: 'Karte', n: 4, used: 0 },
    { first: 'Andrea', last: 'Schmidt', email: 'demo@example.de', pay: 'PayPal', n: 2, used: 0 },
    { first: 'Thomas', last: 'Bauer', email: 'demo@example.de', pay: 'Karte', n: 3, used: 2 }
  ];
  function ensureSeedOrders() {
    if (localStorage.getItem(K.orders) !== null) return;
    var ev = getEvent('faschingssitzung-2027');
    if (!ev) { save(K.orders, []); return; }
    var list = [], next = 0, taken = {};
    function seedCode() {
      var c;
      do { c = 'TSV-' + rand(4) + '-' + rand(4); } while (taken[c]);
      taken[c] = true;
      return c;
    }
    SEED_BUYERS.forEach(function (b, bi) {
      var tickets = [];
      for (var k = 0; k < b.n; k++) {
        var si = next++;
        var ty = evTypes(ev)[0];
        tickets.push({
          code: seedCode(), seatIndex: si, used: k < b.used,
          usedAt: k < b.used ? new Date(Date.now() - 3600000 * (bi + 1)).toISOString() : null,
          type: ty.name, price: seatPrice(ev, ty, si), zone: zoneOf(ev, si).name
        });
      }
      list.push({
        id: 'TSV-2027-' + String(bi + 1).padStart(4, '0'),
        eventId: ev.id, eventName: ev.name,
        createdAt: new Date(Date.now() - 86400000 * (3 - bi)).toISOString(),
        buyer: { first: b.first, last: b.last, email: b.email, phone: '' },
        count: tickets.length, unit: evTypes(ev)[0].price,
        total: tickets.reduce(function (n, t) { return n + t.price; }, 0),
        pay: b.pay, tickets: tickets
      });
    });
    save(K.orders, list);
  }
  function orders() { ensureSeedOrders(); return load(K.orders, []); }
  function ordersFor(eventId) {
    return orders().filter(function (o) { return o.eventId === eventId; });
  }
  function soldSeats(eventId) {
    var set = {};
    ordersFor(eventId).forEach(function (o) {
      o.tickets.forEach(function (t) { set[t.seatIndex] = true; });
    });
    return set;
  }
  function soldCount(eventId) {
    return ordersFor(eventId).reduce(function (n, o) { return n + o.tickets.length; }, 0);
  }
  function revenue(eventId) {
    return ordersFor(eventId).reduce(function (n, o) { return n + o.total; }, 0);
  }
  function evTypes(ev) {
    if (ev && ev.types && ev.types.length) return ev.types;
    return [{ name: 'Eintritt', price: ev ? ev.price : 0 }];
  }
  function typeOf(ev, name) {
    var found = evTypes(ev)[0];
    evTypes(ev).forEach(function (t) { if (t.name === name) found = t; });
    return found;
  }
  function isBlocked(ev, i) { return !!(ev && ev.blocked && ev.blocked.indexOf(i) >= 0); }
  function evZones(ev) {
    return (ev && ev.zones && ev.zones.length) ? ev.zones : [{ name: 'Saal', color: '#a30f22', extra: 0 }];
  }
  function zoneIndex(ev, i) {
    if (ev && ev.layout === 'tables') {
      var hit = null;
      tableSeats(ev).forEach(function (x) { if (x.i === i) hit = x; });
      if (!hit) return 0;
      var t = (ev.tables || [])[hit.t - 1];
      return (t && t.z) || 0;
    }
    var pr = (ev && ev.perRow) ? ev.perRow : 12;
    var row = Math.floor(i / pr);
    return (ev && ev.rowZones && ev.rowZones[row]) || 0;
  }
  function zoneOf(ev, i) {
    var zs = evZones(ev);
    return zs[Math.min(zoneIndex(ev, i), zs.length - 1)] || zs[0];
  }
  function seatPrice(ev, type, i) { return Math.round((type.price + (zoneOf(ev, i).extra || 0)) * 100) / 100; }
  function freeSeats(ev) {
    var used = soldSeats(ev.id), free = [];
    for (var i = 0; i < ev.capacity; i++) if (!used[i] && !isBlocked(ev, i)) free.push(i);
    return free;
  }
  // Tische: jedes Event kann einen eigenen Saalplan mit Tischen haben.
  function tableSeats(ev) {
    var out = [], i = 0;
    (ev && ev.tables ? ev.tables : []).forEach(function (t, ti) {
      for (var k = 0; k < t.seats; k++) { out.push({ i: i, t: ti + 1, s: k + 1, x: t.x, y: t.y }); i++; }
    });
    return out;
  }
  function seatLabel(i, ev) {
    if (ev && ev.layout === 'tables') {
      var hit = null;
      tableSeats(ev).forEach(function (x) { if (x.i === i) hit = x; });
      if (hit) return { tisch: hit.t, platz: hit.s, text: 'Tisch ' + hit.t + ' · Platz ' + hit.s, short: 'Tisch ' + hit.t + ', Platz ' + hit.s };
      return { tisch: '?', platz: i + 1, text: 'Platz ' + (i + 1), short: 'Platz ' + (i + 1) };
    }
    var pr = (ev && ev.perRow) ? ev.perRow : 12;
    var row = Math.floor(i / pr) + 1, seat = (i % pr) + 1;
    return { row: row, seat: seat, text: 'Reihe ' + row + ' · Platz ' + seat, short: 'Reihe ' + row + ', Platz ' + seat };
  }
  function allCodes() {
    var out = {};
    orders().forEach(function (o) { o.tickets.forEach(function (t) { out[t.code] = true; }); });
    return out;
  }
  function newCode() {
    var used = allCodes(), c;
    do { c = 'TSV-' + rand(4) + '-' + rand(4); } while (used[c]);
    return c;
  }

  // ---------------------------------------------------------------- orders
  function createOrder(ev, seatIdx, buyer, pay, typeNames) {
    var list = orders();
    var used = soldSeats(ev.id);
    var seats = seatIdx.filter(function (i) { return i >= 0 && i < ev.capacity && !used[i] && !isBlocked(ev, i); });
    var seq = list.length + 1;
    var total = 0;
    var tickets = seats.map(function (si, k) {
      var ty = typeOf(ev, (typeNames || [])[k] || evTypes(ev)[0].name);
      var zp = seatPrice(ev, ty, si);
      total += zp;
      return { code: newCode(), seatIndex: si, used: false, usedAt: null, type: ty.name, price: zp, zone: zoneOf(ev, si).name };
    });
    var order = {
      id: 'TSV-2027-' + String(seq).padStart(4, '0'),
      eventId: ev.id,
      eventName: ev.name,
      createdAt: new Date().toISOString(),
      buyer: buyer,
      count: seats.length,
      unit: evTypes(ev)[0].price,
      total: total,
      pay: pay,
      tickets: tickets
    };
    list.push(order);
    save(K.orders, list);
    return order;
  }
  function findOrder(id) {
    var found = null;
    orders().forEach(function (o) { if (o.id === id) found = o; });
    return found;
  }
  function findTicket(code) {
    var norm = normalizeCode(code), hit = null;
    orders().forEach(function (o) {
      o.tickets.forEach(function (t) {
        if (t.code === norm) hit = { order: o, ticket: t };
      });
    });
    return hit;
  }
  function normalizeCode(s) {
    return String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  }
  function redeem(eventId, code) {
    var list = orders(), done = null;
    list.forEach(function (o) {
      if (o.eventId !== eventId) return;
      o.tickets.forEach(function (t) {
        if (t.code === code && !t.used) { t.used = true; t.usedAt = new Date().toISOString(); done = { order: o, ticket: t }; }
      });
    });
    if (done) save(K.orders, list);
    return done;
  }

  // ---------------------------------------------------------------- QR
  function qrSvg(text) {
    try {
      var qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
    } catch (e) {
      return '<div class="muted">QR-Code nicht verfügbar</div>';
    }
  }
  // Ticket-Daten stecken signiert im QR-Code: damit kann jedes Geraet die Karte pruefen,
  // auch ohne Server und ohne die Bestellung lokal zu kennen.
  var SIGN_SECRET = 'tsv-reiterswiesen-demo-2027';
  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function sign(body) { return fnv(body + SIGN_SECRET); }
  function b64e(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64d(str) {
    var t = str.replace(/-/g, '+').replace(/_/g, '/');
    return decodeURIComponent(escape(atob(t)));
  }
  function payloadFor(order, ticket) {
    var ev = getEvent(order.eventId) || {};
    var body = 'TSV1.' + b64e(JSON.stringify({
      e: order.eventId,
      n: ev.name || order.eventName || '',
      d: ev.date || '',
      t: ev.time || '',
      s: ticket.seatIndex,
      c: ticket.code,
      k: order.buyer.first + ' ' + order.buyer.last
    }));
    return body + '.' + sign(body);
  }
  function verifyPayload(str) {
    if (!/^TSV1\./.test(str)) return null;
    var parts = str.split('.');
    if (parts.length !== 3) return { ok: false };
    var body = parts[0] + '.' + parts[1];
    if (sign(body) !== parts[2]) return { ok: false };
    try { return { ok: true, data: JSON.parse(b64d(parts[1])) }; } catch (e) { return { ok: false }; }
  }
  function ticketUrl(order, ticket) {
    return location.origin + shopPath() + '#/pruefen/' + payloadFor(order, ticket);
  }
  function scanLog() { return load(K.scans, {}); }
  function scanStamp(code) { var m = scanLog(); return m[code] || null; }
  function markScan(code) { var m = scanLog(); if (!m[code]) m[code] = new Date().toISOString(); save(K.scans, m); }

  // ---------------------------------------------------------------- admin session
  var ADMIN_PIN = '4711';
  function isAdmin() { try { return sessionStorage.getItem('tsv_demo_admin') === '1'; } catch (e) { return false; } }
  function setAdmin(v) { try { v ? sessionStorage.setItem('tsv_demo_admin', '1') : sessionStorage.removeItem('tsv_demo_admin'); } catch (e) {} }

  // ---------------------------------------------------------------- views
  function viewHome() {
    var evs = events().slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var cards = evs.map(function (ev) {
      var s = fmtShort(ev.date), sold = soldCount(ev.id), free = ev.capacity - sold;
      var pct = Math.round((sold / ev.capacity) * 100);
      return '' +
        '<article class="event-card">' +
          '<div class="event-top">' +
            '<div class="date-badge"><span class="d">' + s.d + '</span><span class="m">' + esc(s.m) + '</span></div>' +
            '<div><h3>' + esc(ev.name) + '</h3><div class="sub">' + esc(ev.time) + ' Uhr · ' + esc(ev.venue) + '</div></div>' +
          '</div>' +
          '<div class="event-body">' +
            '<p class="desc">' + esc(ev.desc).slice(0, 165) + (ev.desc.length > 165 ? '…' : '') + '</p>' +
            '<div class="meta"><span>' + icon('ticket') + ' ' + esc(ev.tag || 'Freie Platzwahl') + '</span><span>' + icon('users') + ' ' + free + ' von ' + ev.capacity + ' frei</span></div>' +
            '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
            '<div class="event-foot">' +
              '<div class="price">' + eur(ev.price) + ' <small>/ Karte</small></div>' +
              (free > 0
                ? '<a class="btn btn-primary" href="#/event/' + ev.id + '">Karten kaufen</a>'
                : '<span class="pill pill-red">Ausverkauft</span>') +
            '</div>' +
          '</div>' +
        '</article>';
    }).join('');

    return '' +
      '<section class="hero">' +
        '<img class="hero-crest" src="crest.png" alt="Wappen des TSV Reiterswiesen">' +
        '<div class="hero-text">' +
          '<h1>Karten online kaufen – ohne Anstehen an der Abendkasse.</h1>' +
          '<p>Veranstaltungen des TSV Reiterswiesen: Platz im Saalplan aussuchen, online bezahlen, Ticket mit QR-Code aufs Handy. Am Eingang wird der Code gescannt, fertig.</p>' +
          '<div class="hero-badges">' +
            '<div class="hero-badge">✓ Bezahlung in 1 Minute</div>' +
            '<div class="hero-badge">✓ Ticket sofort auf dem Handy</div>' +
            '<div class="hero-badge">✓ Kein Kartenchaos am Eingang</div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<div class="page-head mt"><h2>Kommende Veranstaltungen</h2>' +
        '<p class="muted" style="margin:0">Karten sind übertragbar – einfach den QR-Code weitergeben.</p></div>' +
      '<div class="event-grid">' + cards + '</div>' +
      '<section class="trust-band">' +
        '<div><b>1</b><strong>Platz aussuchen</strong><span>Im Saalplan siehst du genau, was frei ist.</span></div>' +
        '<div><b>2</b><strong>Online bezahlen</strong><span>Karte, PayPal oder Überweisung – wie im Onlineshop.</span></div>' +
        '<div><b>3</b><strong>QR-Code am Eingang</strong><span>Ticket aufs Handy oder ausdrucken, fertig.</span></div>' +
      '</section>' +
      '<div class="card pad mt">' +
        '<h3>Für den Verein</h3>' +
        '<p class="muted" style="margin-bottom:14px">Der Vereinsbereich ist der Arbeitsplatz hinter dem Shop: Veranstaltung anlegen, Verkäufe verfolgen, Karten am Einlass prüfen.</p>' +
        '<a class="btn btn-dark" href="verein.html">Zum Vereinsbereich</a>' +
      '</div>';
  }

  function legendHtml(ev) {
    var base = '<div class="legend"><span><i></i> frei</span><span><i class="sel"></i> ausgewählt</span><span><i class="sold"></i> belegt</span>';
    if (ev && evZones(ev).length > 1) {
      base += evZones(ev).map(function (z) {
        return '<span><i style="background:' + z.color + ';border-color:' + z.color + '"></i> ' + esc(z.name) +
          (z.extra ? ' (+' + eur(z.extra) + ')' : '') + '</span>';
      }).join('');
    }
    return base + '</div>';
  }

  function seatMapHtml(ev, mode) {
    if (ev.layout === 'tables') return tableMapHtml(ev, mode);
    var used = soldSeats(ev.id);
    var perRow = ev.perRow || 12;
    var rows = Math.ceil(ev.capacity / perRow);
    var html = '<div class="seatmap"><div class="stage">Bühne</div><div class="seatrows">';
    var zsR = evZones(ev), zonedR = zsR.length > 1;
    for (var r = 0; r < rows; r++) {
      var zr = zsR[Math.min((ev.rowZones && ev.rowZones[r]) || 0, zsR.length - 1)];
      html += '<div class="seat-row' + (zonedR ? ' zoned' : '') + '" style="--zc:' + zr.color + '"><span class="rn">R' + (r + 1) + '</span>';
      for (var k = 0; k < perRow; k++) {
        var i = r * perRow + k;
        if (i >= ev.capacity) break;
        var blk = isBlocked(ev, i);
        if (mode === 'block') {
          html += '<button type="button" class="seat' + (used[i] ? ' sold' : '') + (blk ? ' blocked' : '') + '" data-action="toggle-block" data-i="' + i + '"' +
            (used[i] ? ' disabled title="belegt"' : ' title="' + (blk ? 'gesperrt – antippen zum Freigeben' : 'frei – antippen zum Sperren') + '"') + '>' + (k + 1) + '</button>';
        } else {
          html += '<button type="button" class="seat' + (used[i] ? ' sold' : (blk ? ' blocked' : '')) + '" data-action="seat" data-i="' + i + '"' +
            (used[i] || blk ? ' disabled title="' + (used[i] ? 'belegt' : 'gesperrt') + '"' : '') + '>' + (k + 1) + '</button>';
        }
      }
      html += '</div>';
    }
    html += '</div>';
    html += legendHtml(ev);
    return html + '</div>';
  }

  // Saalplan mit Tischen (vom Verein selbst gesetzt)
  function tableMapHtml(ev, mode) {
    var used = soldSeats(ev.id), all = tableSeats(ev);
    var html = '<div class="seatmap"><div class="stage">Bühne</div><div class="planbox planbox-buy">';
    (ev.tables || []).forEach(function (t, ti) {
      var mine = all.filter(function (x) { return x.t === ti + 1; });
      var n = mine.length;
      var rect = t.shape === 'rect';
      var freiAmTisch = mine.filter(function (x) { return !used[x.i] && !isBlocked(ev, x.i); }).length;
      var zsT = evZones(ev), zcT = zsT[Math.min(t.z || 0, zsT.length - 1)].color;
      html += '<div class="tbl' + (rect ? ' rect' : '') + (zsT.length > 1 ? ' zoned' : '') +
        '" style="left:' + t.x + '%;top:' + t.y + '%;--zc:' + zcT + '">' +
        '<button type="button" class="tbl-n" data-action="' + (mode === 'block' ? 'noop' : 'book-table') + '" data-t="' + (ti + 1) + '" title="' + (mode === 'block' ? '' : 'Ganzen Tisch buchen (' + freiAmTisch + ' frei)') + '">' +
          'Tisch<br><b>' + (ti + 1) + '</b><span class="tbl-frei">' + freiAmTisch + ' frei</span></button>';
      mine.forEach(function (x, k) {
        var lx, ly;
        if (rect) {
          // eckiger Tisch: Plätze an den beiden Längsseiten
          var oben = Math.ceil(n / 2), unten = n - oben;
          if (k < oben) { lx = ((k + 0.5) / oben) * 100; ly = 0; }
          else { lx = ((k - oben + 0.5) / Math.max(unten, 1)) * 100; ly = 100; }
        } else {
          var ang = (2 * Math.PI * k) / Math.max(n, 1) - Math.PI / 2;
          lx = 50 + 37 * Math.cos(ang); ly = 50 + 37 * Math.sin(ang);
        }
        var blk2 = isBlocked(ev, x.i);
        var act = mode === 'block' ? 'toggle-block' : 'seat';
        html += '<button type="button" class="tseat' + (used[x.i] ? ' sold' : (blk2 ? ' blocked' : '')) + '" data-action="' + act + '" data-i="' + x.i + '"' +
          ' style="left:' + lx.toFixed(1) + '%;top:' + ly.toFixed(1) + '%"' +
          (used[x.i] ? ' disabled title="belegt"' : (mode === 'block' ? ' title="' + (blk2 ? 'gesperrt – antippen zum Freigeben' : 'frei – antippen zum Sperren') + '"' : (blk2 ? ' disabled title="gesperrt"' : ' title="Tisch ' + (ti + 1) + ', Platz ' + x.s + '"'))) + '>' + x.s + '</button>';
      });
      html += '</div>';
    });
    html += '</div>' + legendHtml(ev);
    return html + '</div>';
  }

  function trustHtml() {
    return '<div class="trust">' +
      '<div>' + icon('lock') + ' Sichere Bezahlung (Demo)</div>' +
      '<div>' + icon('mail') + ' Tickets direkt nach dem Kauf</div>' +
      '<div>' + icon('back') + ' Rückgabe bis 7 Tage vorher</div>' +
    '</div>';
  }

  function viewEvent(id) {
    var ev = getEvent(id);
    if (!ev) return notFound();
    var free = freeSeats(ev).length, sold = soldCount(ev.id), pct = Math.round((sold / ev.capacity) * 100);
    var numbered = /Platznummer/.test(ev.tag || '');
    var types = evTypes(ev);

    var head = '' +
      '<section class="ev-hero">' +
        '<div class="ev-hero-inner">' +
          '<div class="ev-flyer">' +
            '<img src="crest.png" alt="Wappen TSV Reiterswiesen">' +
            '<span class="ev-flyer-date"><b>' + fmtDay(ev.date) + '</b>' + fmtMonth(ev.date) + '</span>' +
          '</div>' +
          '<div class="ev-hero-main">' +
            '<span class="ev-kicker">' + esc(ev.tag || 'Freie Platzwahl') + '</span>' +
            '<h1>' + esc(ev.name) + '</h1>' +
            '<p class="ev-hero-desc">' + esc(ev.desc) + '</p>' +
            '<div class="ev-hero-facts">' +
              '<span>' + icon('calendar') + fmtDate(ev.date) + ' · ' + esc(ev.time) + ' Uhr</span>' +
              '<span>' + icon('pin') + esc(ev.venue) + '</span>' +
              '<span>' + icon('ticket') + 'ab ' + eur(types[0].price) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="ev-hero-bar">' +
          '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
          '<span>' + sold + ' von ' + ev.capacity + ' verkauft · noch ' + free + ' frei</span>' +
        '</div>' +
      '</section>';

    if (free <= 0) {
      return '<p class="muted" style="margin-bottom:14px"><a href="#/">← Alle Veranstaltungen</a></p>' + head +
        '<div class="card pad" style="margin-top:20px"><h3 style="margin:0">Ausverkauft</h3>' +
        '<p class="muted" style="margin:6px 0 0">Für diese Veranstaltung sind keine Karten mehr verfügbar.</p></div>';
    }

    var aside = '';
    if (numbered) {
      aside = '' +
        '<h3>Deine Auswahl</h3>' +
        (types.length > 1 ? '<div class="typechips">' + types.map(function (t) {
          return '<span class="typechip">' + esc(t.name) + ' · ' + eur(t.price) + '</span>';
        }).join('') + '</div>' : '') +
        '<div class="total"><span>Ausgewählt</span><strong id="total">0,00 €</strong></div>' +
        '<p class="hint" id="selInfo">Noch kein Platz gewählt.</p>' +
        '<button class="btn btn-primary btn-block mt-s" id="toCheckout" data-action="to-checkout" data-event="' + ev.id + '" disabled>Weiter zur Kasse</button>' +
        trustHtml();
    } else {
      aside = '' +
        '<h3>Karten kaufen</h3>' +
        '<p class="muted" style="font-size:.88rem;margin-bottom:14px">Wähle die Anzahl. Preis pro Karte: ' + eur(types[0].price) + '.</p>' +
        '<label for="qty">Anzahl Karten</label>' +
        '<div class="stepper">' +
          '<button type="button" data-action="qty-minus" aria-label="weniger">−</button>' +
          '<span id="qty">1</span>' +
          '<button type="button" data-action="qty-plus" aria-label="mehr">+</button>' +
        '</div>' +
        '<div class="total"><span>Gesamt</span><strong id="total">' + eur(types[0].price) + '</strong></div>' +
        '<button class="btn btn-primary btn-block mt-s" data-action="to-checkout" data-event="' + ev.id + '">Weiter zur Kasse</button>' +
        trustHtml();
    }

    var left = numbered
      ? '<div class="card pad seat-card">' +
          '<div class="seat-card-head"><h3 style="margin:0">Saalplan</h3>' +
          '<p class="hint" style="margin:0">' + (ev.layout === 'tables' ? 'Tippe die Plätze an deinem Tisch an' : 'Tippe deine Plätze an') + ' · bis zu 8 Karten' +
          (ev.layout === 'tables' ? ' · Tischnummer antippen = ganzer Tisch' : '') + '</p></div>' +
          seatMapHtml(ev) +
        '</div>'
      : '<div class="card pad seat-card">' +
          '<h3 style="margin:0 0 6px">Freie Platzwahl</h3>' +
          '<p class="muted" style="margin:0">Bei dieser Veranstaltung gibt es keine festen Plätze. Du zeigst dein Ticket am Eingang vor und suchst dir einen Platz.</p>' +
        '</div>';

    return '<p class="muted" style="margin-bottom:14px"><a href="#/">← Alle Veranstaltungen</a></p>' +
      head +
      '<div class="event-layout">' + left + '<aside class="card pad buy-box">' + aside + '</aside></div>';
  }

  function fmtDay(iso) {
    var d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0');
  }
  function fmtMonth(iso) {
    var d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? '' : d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '').toUpperCase();
  }

  function fact(ico, label, val) {
    return '<div class="fact"><div class="ico">' + ico + '</div><div><b>' + label + '</b><span>' + val + '</span></div></div>';
  }

  function viewCheckout(id, sel) {
    var ev = getEvent(id);
    if (!ev) return notFound();
    var taken = soldSeats(ev.id);
    var seats = [];
    if (sel && sel.charAt(0) === 's') {
      seats = sel.slice(1).split(';').map(function (x) { return parseInt(x, 10); })
        .filter(function (i) { return !isNaN(i); });
    } else {
      var n = Math.max(1, Math.min(parseInt((sel || '').slice(1), 10) || 1, freeSeats(ev).length));
      seats = freeSeats(ev).slice(0, n);
    }
    seats = seats.filter(function (i) { return !taken[i]; });
    if (!seats.length) return viewEvent(id);
    var seatTxt = seats.map(function (i) { return seatLabel(i, ev).text; }).join('<br>');
    var n2 = seats.length;

    return '' +
      '<p class="muted" style="margin-bottom:14px"><a href="#/event/' + ev.id + '">← Zurück zur Veranstaltung</a></p>' +
      checkoutSteps(2) +
      '<h1>Kasse</h1>' +
      '<p class="muted" style="margin-bottom:22px">' + esc(ev.name) + ' · ' + fmtDate(ev.date) + ' · ' + esc(ev.time) + ' Uhr</p>' +
      '<form id="checkoutForm" class="checkout-grid" novalidate>' +
        '<div class="card pad">' +
          '<h2 style="font-size:1.1rem">Deine Daten</h2>' +
          '<p class="muted" style="font-size:.85rem">Die Karten kommen an diese E-Mail-Adresse.</p>' +
          '<div class="field-row">' +
            '<div class="field"><label for="fn">Vorname</label><input id="fn" name="first" required autocomplete="given-name" placeholder="Anna"></div>' +
            '<div class="field"><label for="ln">Nachname</label><input id="ln" name="last" required autocomplete="family-name" placeholder="Mustermann"></div>' +
          '</div>' +
          '<div class="field"><label for="em">E-Mail</label><input id="em" name="email" type="email" required autocomplete="email" placeholder="name@beispiel.de"></div>' +
          '<div class="field"><label for="ph">Telefon (optional)</label><input id="ph" name="phone" autocomplete="tel" placeholder="Für Rückfragen am Veranstaltungstag"></div>' +
          '<h2 style="font-size:1.1rem;margin-top:22px">Zahlung</h2>' +
          '<label class="pay-option selected"><input type="radio" name="pay" value="Karte" checked><span><span class="po-main">Karte</span><span class="po-sub">Visa, Mastercard, Girocard</span></span></label>' +
          '<label class="pay-option"><input type="radio" name="pay" value="PayPal"><span><span class="po-main">PayPal</span><span class="po-sub">Mit dem PayPal-Konto bezahlen</span></span></label>' +
          '<label class="pay-option"><input type="radio" name="pay" value="Überweisung"><span><span class="po-main">Überweisung</span><span class="po-sub">Karten werden nach Zahlungseingang freigeschaltet</span></span></label>' +
          '<div class="notice notice-warn mt-s"><strong>Demo:</strong> Es wird kein Geld abgebucht. In der echten Version läuft die Zahlung über einen Zahlungsanbieter und das Geld geht direkt auf das Vereinskonto.</div>' +
        '</div>' +
        '<div class="card pad">' +
          '<h2 style="font-size:1.1rem">Übersicht</h2>' +
          '<div class="summary-line"><span>' + esc(ev.name) + '</span><span>' + n2 + '×</span></div>' +
          seatRowsHtml(ev, seats) +
          '<div class="summary-line"><span>Vorverkaufsgebühr</span><span>0,00 €</span></div>' +
          '<div class="summary-line total"><span>Gesamt</span><span id="coTotal">' + eur(evTypes(ev)[0].price * n2) + '</span></div>' +
          '<button id="coBtn" class="btn btn-primary btn-block mt" type="submit" data-event="' + ev.id + '" data-seats="' + seats.join(';') + '">Jetzt kaufen · ' + eur(evTypes(ev)[0].price * n2) + '</button>' +
          '<p class="hint" style="text-align:center">Mit dem Kauf akzeptierst du die Bedingungen des Vereins.</p>' +
        '</div>' +
      '</form>';
  }

  function checkoutSteps(active) {
    var steps = ['Plätze', 'Daten', 'Zahlung', 'Fertig'];
    return '<ol class="steps-bar">' + steps.map(function (s, i) {
      var n = i + 1;
      return '<li class="' + (n === active ? 'now' : (n < active ? 'done' : '')) + '"><span>' + n + '</span>' + s + '</li>';
    }).join('') + '</ol>';
  }

  function seatRowsHtml(ev, seats) {
    var types = evTypes(ev), multiZ = evZones(ev).length > 1;
    return seats.map(function (si) {
      var z = zoneOf(ev, si);
      var opts = types.map(function (t) {
        return '<option value="' + esc(t.name) + '">' + esc(t.name) + ' · ' + eur(seatPrice(ev, t, si)) + '</option>';
      }).join('');
      var zoneTag = multiZ ? ' <span class="zone-tag" style="--zc:' + z.color + '">' + esc(z.name) + '</span>' : '';
      return '<div class="summary-line seat-line" data-seat="' + si + '"><span>' + seatLabel(si, ev).text + zoneTag + '</span>' +
        (types.length > 1 ? '<select class="type-sel">' + opts + '</select>' : '<span>' + eur(seatPrice(ev, types[0], si)) + '</span>') + '</div>';
    }).join('');
  }

  function recalcCheckout() {
    var form = document.getElementById('checkoutForm');
    if (!form) return;
    var ev = getEvent(form.querySelector('button[type=submit]').getAttribute('data-event'));
    if (!ev) return;
    var total = 0;
    [].forEach.call(form.querySelectorAll('.type-sel'), function (sel, idx) {
      var seatEl = form.querySelectorAll('.seat-line')[idx];
      var si = seatEl ? parseInt(seatEl.getAttribute('data-seat'), 10) : -1;
      total += seatPrice(ev, typeOf(ev, sel.value), isNaN(si) ? 0 : si);
    });
    var t = document.getElementById('coTotal'); if (t) t.textContent = eur(total);
    var b = document.getElementById('coBtn'); if (b) b.textContent = 'Jetzt kaufen · ' + eur(total);
  }

  function viewOrder(orderId) {
    var o = findOrder(orderId);
    if (!o) return notFound();
    var ev = getEvent(o.eventId) || { name: o.eventName, date: '', time: '', venue: '' };
    var tickets = o.tickets.map(function (t, ti) {
      var s = seatLabel(t.seatIndex, ev);
      var k1 = s.tisch ? 'Tisch' : 'Reihe', v1 = s.tisch ? s.tisch : s.row;
      var k2 = 'Platz', v2 = s.tisch ? s.platz : s.seat;
      return '' +
        '<div class="ticket">' +
          '<div class="ticket-left">' +
            '<div class="ticket-brand"><img src="crest.png" alt="Wappen TSV Reiterswiesen"><span>TSV Reiterswiesen · Eintrittskarte</span></div>' +
            '<h3>' + esc(ev.name) + '</h3>' +
            '<div class="ev">' + fmtDate(ev.date) + ' · ' + esc(ev.time) + ' Uhr · ' + esc(ev.venue) + '</div>' +
            '<div class="ticket-meta">' +
              '<div><b>' + k1 + '</b>' + v1 + '</div>' +
              '<div><b>Platz</b>' + v2 + '</div>' +
              '<div><b>Preis</b>' + eur(t.price != null ? t.price : o.unit) + '</div>' +
              '<div><b>Bestellung</b>' + esc(o.id) + '</div>' +
            '</div>' +
            '<div class="ticket-holder">' +
              '<span>Auf den Namen von <strong>' + esc(o.buyer.first + ' ' + o.buyer.last) + '</strong>' +
                (o.count > 1 ? ' · Ticket ' + (ti + 1) + ' von ' + o.count : '') + '</span>' +
              (t.type ? '<span class="pill pill-soft">' + esc(t.type) + '</span>' : '') +
              (t.zone && t.zone !== 'Saal' ? '<span class="pill pill-soft">' + esc(t.zone) + '</span>' : '') +
            '</div>' +
            '<p class="ticket-note">Bitte den QR-Code am Eingang vorzeigen. Karten sind übertragbar.</p>' +
            '<div class="ticket-demo">Demo · kein gültiges Ticket · Beispieldaten</div>' +
          '</div>' +
          '<div class="ticket-right">' +
            qrSvg(ticketUrl(o, t)) +
            '<div class="ticket-code">' + esc(t.code) + '</div>' +
            '<div class="ticket-stub-note">Am Eingang scannen</div>' +
            '<button class="btn btn-ghost btn-sm no-print" data-action="share" data-url="' + esc(ticketUrl(o, t)) + '">Ticket teilen</button>' +
          '</div>' +
        '</div>';
    }).join('');

    return '' +
      checkoutSteps(4) +
      '<div class="success-head no-print">' +
        '<div class="check-circle">✓</div>' +
        '<div><h1 style="margin-bottom:2px">Kauf abgeschlossen</h1>' +
        '<p class="muted" style="margin:0">Bestellnummer ' + esc(o.id) + ' · ' + o.count + ' Karte' + (o.count > 1 ? 'n' : '') + ' · ' + eur(o.total) + '</p></div>' +
      '</div>' +
      '<div class="notice no-print" style="margin-bottom:20px">' +
        'Deine Karten liegen hier direkt zum Vorzeigen und Ausdrucken bereit. Im echten Betrieb gehen sie zusätzlich per E-Mail an <strong>' + esc(o.buyer.email) + '</strong>.' +
      '</div>' +
      tickets +
      '<div class="no-print mt" style="display:flex;gap:12px;flex-wrap:wrap">' +
        '<button class="btn btn-dark" data-action="print">Karten drucken</button>' +
        '<a class="btn btn-ghost" href="#/">Weitere Karten kaufen</a>' +
      '</div>' +
      (MODE === 'club'
        ? '<p class="hint no-print">Am Einlass wird der QR-Code gescannt.</p>'
        : '<p class="hint no-print">Am Einlass wird der QR-Code mit der Handy-Kamera gescannt.</p>');
  }

  // ---------------------------------------------------------------- admin
  function viewAdmin(tab, extra) {
    if (!isAdmin()) return viewPin();
    tab = tab || 'uebersicht';
    var evs = events();
    var allOrders = orders();
    var totalRevenue = allOrders.reduce(function (n, o) { return n + o.total; }, 0);
    var totalTickets = allOrders.reduce(function (n, o) { return n + o.tickets.length; }, 0);
    var avg = allOrders.length ? totalRevenue / allOrders.length : 0;

    var head = '' +
      '<div class="admin-head">' +
        '<div><h1>Vereinsbereich</h1>' +
        '<p class="muted" style="margin:4px 0 0">Veranstaltungen, Bestellungen und Einlass · TSV Reiterswiesen</p></div>' +
        '<div style="display:flex;gap:10px"><button class="btn btn-ghost btn-sm" data-action="logout">Abmelden</button></div>' +
      '</div>' +
      '<div class="tabs">' +
        '<button data-action="tab" data-tab="uebersicht" class="' + (tab === 'uebersicht' ? 'active' : '') + '">Übersicht</button>' +
        '<button data-action="tab" data-tab="veranstaltungen" class="' + (tab === 'veranstaltungen' ? 'active' : '') + '">Veranstaltungen</button>' +
        '<button data-action="tab" data-tab="bestellungen" class="' + (tab === 'bestellungen' ? 'active' : '') + '">Bestellungen</button>' +
        '<button data-action="tab" data-tab="einlass" class="' + (tab === 'einlass' ? 'active' : '') + '">Einlass</button>' +
      '</div>';

    var body = '';
    if (tab === 'uebersicht') {
      body = '' +
        '<div class="stats">' +
          stat(eur(totalRevenue), 'Umsatz gesamt') +
          stat(String(totalTickets), 'Karten verkauft') +
          stat(String(allOrders.length), 'Bestellungen') +
          stat(eur(avg), 'Ø Bestellwert') +
        '</div>' +
        '<div class="card pad">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px">' +
            '<h2 style="font-size:1.1rem;margin:0">Veranstaltungen</h2>' +
            '<button class="btn btn-primary btn-sm" data-action="tab" data-tab="neu">+ Neue Veranstaltung</button>' +
          '</div>' +
          evs.map(function (ev) {
            var sold = soldCount(ev.id), pct = Math.round((sold / ev.capacity) * 100);
            return '<div style="padding:14px 0;border-bottom:1px solid #eef0f5">' +
              '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
                '<div><strong>' + esc(ev.name) + '</strong><div class="muted" style="font-size:.85rem">' +
                  fmtDate(ev.date) + ' · ' + esc(ev.time) + ' Uhr · ' + eur(ev.price) + ' · ' + esc(ev.venue) + '</div></div>' +
                '<div style="text-align:right"><strong>' + sold + ' / ' + ev.capacity + '</strong>' +
                  '<div class="muted" style="font-size:.85rem">' + eur(revenue(ev.id)) + ' Umsatz</div></div>' +
              '</div>' +
              '<div class="progress" style="margin-top:10px"><i style="width:' + pct + '%"></i></div>' +
            '</div>';
          }).join('') +
        '</div>';
    }

    if (tab === 'bearbeiten') {
      var evE = getEvent(extra);
      if (!evE) return head + '<div class="card pad"><p class="muted" style="margin:0">Veranstaltung nicht gefunden.</p></div>';
      if (window.__editEvId !== evE.id) {
        typeRows = (evE.types && evE.types.length ? evE.types : [{ name: 'Eintritt', price: evE.price }]).map(function (t) { return { name: t.name, price: t.price }; });
        window.__editEvId = evE.id;
      }
      var verkauft = soldCount(evE.id);
      return head + '' +
        '<div class="card pad" style="max-width:680px">' +
          '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline">' +
            '<div><h2 style="font-size:1.1rem;margin:0">Veranstaltung bearbeiten</h2>' +
            '<p class="muted" style="margin:4px 0 0;font-size:.88rem">' + verkauft + ' Karten bereits verkauft. Bereits gekaufte Tickets behalten ihren Preis, neue Käufe zahlen den neuen.</p></div>' +
            '<a class="btn btn-ghost btn-sm" href="#/verein/veranstaltungen">← Zurück</a>' +
          '</div>' +
          '<form id="eventEditForm" data-id="' + esc(evE.id) + '" class="mt">' +
            '<div class="field"><label for="eeName">Name</label><input id="eeName" required value="' + esc(evE.name) + '"></div>' +
            '<div class="field-row">' +
              '<div class="field"><label for="eeDate">Datum</label><input id="eeDate" type="date" required value="' + esc(evE.date) + '"></div>' +
              '<div class="field"><label for="eeTime">Beginn</label><input id="eeTime" type="time" required value="' + esc(evE.time) + '"></div>' +
            '</div>' +
            '<div class="field"><label for="eeVenue">Ort</label><input id="eeVenue" required value="' + esc(evE.venue) + '"></div>' +
            '<div class="field"><label>Ticketarten</label><div id="typeRows"></div>' +
              '<button type="button" class="btn btn-ghost btn-sm mt-s" data-action="type-add">+ Weitere Ticketart (z. B. Kind)</button>' +
            '</div>' +
            '<div class="notice" style="margin-bottom:14px">' +
              '<strong>Schnell alle Preise ändern</strong> (z. B. zwei Tage vorher alles 2 € günstiger):' +
              '<div class="plan-tools" style="margin-top:8px">' +
                '<div class="ptool"><span>Betrag</span><input id="priceDelta" type="number" min="0.5" step="0.5" value="2" style="width:80px"></div>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-action="price-delta" data-dir="-1">Alle um den Betrag günstiger</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-action="price-delta" data-dir="1">Alle teurer</button>' +
              '</div>' +
            '</div>' +
            '<div class="field"><label for="eeDesc">Beschreibung</label><textarea id="eeDesc" rows="3">' + esc(evE.desc || '') + '</textarea></div>' +
            '<div style="display:flex;gap:10px"><button class="btn btn-primary" type="submit">Änderungen speichern</button>' +
            '<a class="btn btn-ghost" href="#/verein/veranstaltungen">Abbrechen</a></div>' +
          '</form>' +
        '</div>';
    }

    if (tab === 'sperren') {
      var evb = getEvent(extra);
      if (!evb) return head + '<div class="card pad"><p class="muted" style="margin:0">Veranstaltung nicht gefunden.</p></div>';
      return head + '' +
        '<div class="card pad">' +
          '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline">' +
            '<div><h2 style="font-size:1.1rem;margin:0">Plätze sperren · ' + esc(evb.name) + '</h2>' +
            '<p class="muted" style="margin:4px 0 0;font-size:.88rem">Antippen sperrt oder entsperrt einen Platz. Gesperrte Plätze (z. B. für Vorstand, Helfer, Technik) sind im Shop nicht kaufbar.</p></div>' +
            '<a class="btn btn-ghost btn-sm" href="#/verein/veranstaltungen">← Zurück</a>' +
          '</div>' +
          '<div class="mt">' + seatMapHtml(evb, 'block') + '</div>' +
          '<p class="hint" style="margin:10px 0 0">' + (evb.blocked || []).length + ' Plätze gesperrt von ' + evb.capacity + '.</p>' +
        '</div>';
    }

    if (tab === 'veranstaltungen') {
      body = '' +
        '<div style="display:flex;justify-content:flex-end;margin-bottom:14px">' +
          '<button class="btn btn-primary" data-action="tab" data-tab="neu">+ Neue Veranstaltung</button></div>' +
        '<div class="card pad">' +
          '<table><thead><tr><th>Veranstaltung</th><th>Termin</th><th class="t-right">Preis</th><th class="t-right">Verkauft</th><th></th></tr></thead><tbody>' +
          evs.map(function (ev) {
            var sold = soldCount(ev.id);
            return '<tr><td><strong>' + esc(ev.name) + '</strong><div class="muted" style="font-size:.82rem">' + esc(ev.venue) + '</div></td>' +
              '<td>' + fmtDate(ev.date) + '<div class="muted" style="font-size:.82rem">' + esc(ev.time) + ' Uhr</div></td>' +
              '<td class="t-right">' + eur(ev.price) + '</td>' +
              '<td class="t-right">' + sold + ' / ' + ev.capacity + '</td>' +
              '<td class="t-right" style="white-space:nowrap"><a class="btn btn-ghost btn-sm" href="#/verein/bearbeiten/' + ev.id + '">Bearbeiten</a> ' +
              '<a class="btn btn-ghost btn-sm" href="#/verein/sperren/' + ev.id + '">Plätze sperren</a> ' +
              '<a class="btn btn-ghost btn-sm" href="#/event/' + ev.id + '">Im Shop</a></td></tr>';
          }).join('') +
          '</tbody></table>' +
        '</div>';
    }

    if (tab === 'bestellungen') {
      var rows = allOrders.slice().reverse().map(function (o) {
        var ev = getEvent(o.eventId);
        var used = o.tickets.filter(function (t) { return t.used; }).length;
        return '<tr>' +
          '<td><strong>' + esc(o.id) + '</strong><div class="muted" style="font-size:.78rem">' + fmtStamp(o.createdAt) + '</div></td>' +
          '<td>' + esc(ev ? ev.name : o.eventName) + '</td>' +
          '<td>' + esc(o.buyer.first + ' ' + o.buyer.last) + '<div class="muted" style="font-size:.78rem">' + esc(o.buyer.email) + '</div></td>' +
          '<td class="t-right">' + o.count + '</td>' +
          '<td class="t-right">' + eur(o.total) + '</td>' +
          '<td><span class="pill pill-green">bezahlt</span></td>' +
          '<td class="t-right"><span class="pill ' + (used === o.count ? 'pill-blue' : '') + '">' + used + '/' + o.count + ' eingelassen</span></td>' +
        '</tr>';
      }).join('');
      body = '<div class="card pad">' +
        (allOrders.length
          ? '<table><thead><tr><th>Bestellung</th><th>Veranstaltung</th><th>Käufer</th><th class="t-right">Karten</th><th class="t-right">Summe</th><th>Status</th><th class="t-right">Einlass</th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<p class="muted" style="margin:0">Noch keine Bestellungen. Im Shop eine Testbestellung durchführen, dann erscheint sie hier.</p>') +
        '</div>';
    }

    if (tab === 'einlass') {
      var ev = evs[0];
      var open = ordersFor(ev.id).reduce(function (acc, o) {
        o.tickets.forEach(function (t) { acc.push({ order: o, ticket: t }); });
        return acc;
      }, []).slice(-8).reverse();
      body = '' +
        '<div class="door-grid">' +
          '<div class="card pad">' +
            '<h2 style="font-size:1.1rem">Ticket prüfen</h2>' +
            '<p class="muted" style="font-size:.88rem">QR-Code mit der Kamera scannen oder den Code eintippen. Gültige Tickets werden als eingelöst markiert.</p>' +
            '<div id="scanBox" style="margin-bottom:14px"></div>' +
            '<div style="display:flex;gap:10px;margin-bottom:14px">' +
              '<button class="btn btn-dark btn-sm" data-action="scan-start">' + icon('camera') + ' Kamera-Scanner starten</button>' +
              '<button class="btn btn-ghost btn-sm" data-action="scan-stop">Stopp</button>' +
            '</div>' +
            '<div class="field"><input id="doorCode" class="scan-input" placeholder="TSV-XXXX-XXXX" autocomplete="off"></div>' +
            '<div style="display:flex;gap:10px">' +
              '<button class="btn btn-primary" data-action="door-check">Prüfen</button>' +
              '<button class="btn btn-ghost" data-action="door-clear">Zurücksetzen</button>' +
            '</div>' +
            '<div id="doorResult"></div>' +
          '</div>' +
          '<div class="card pad">' +
            '<h2 style="font-size:1.1rem">Zuletzt gekaufte Karten</h2>' +
            '<p class="muted" style="font-size:.88rem">Zum Testen direkt antippen.</p>' +
            '<div class="scan-list">' +
              (open.length ? open.map(function (x) {
                return '<div><span><strong>' + esc(x.ticket.code) + '</strong><br><span class="muted" style="font-size:.78rem">' +
                  esc(x.order.buyer.first + ' ' + x.order.buyer.last) + ' · ' + seatLabel(x.ticket.seatIndex, getEvent(x.order.eventId)).short + '</span></span>' +
                  (x.ticket.used
                    ? '<span class="pill pill-blue">eingelöst</span>'
                    : '<button class="btn btn-ghost btn-sm" data-action="door-quick" data-code="' + esc(x.ticket.code) + '">Prüfen</button>') +
                '</div>';
              }).join('') : '<p class="muted" style="margin:0">Noch keine Karten verkauft.</p>') +
            '</div>' +
          '</div>' +
          '<div class="card pad">' +
            '<h2 style="font-size:1.1rem">Abendkasse</h2>' +
            '<p class="muted" style="font-size:.88rem">Karte an der Abendkasse verkaufen (bar). Nimmt automatisch den nächsten freien Platz aus demselben Bestand – so kann online und am Abend nichts doppelt vergeben werden.</p>' +
            '<div class="field"><label for="akName">Name des Gastes (optional)</label><input id="akName" placeholder="z. B. Familie Huber"></div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
              '<button class="btn btn-primary" data-action="abendkasse" data-event="' + ev.id + '">Karte verkaufen · ' + eur(evTypes(ev)[0].price) + '</button>' +
            '</div>' +
            '<div id="akResult" style="margin-top:10px"></div>' +
            '<p class="hint" style="margin:8px 0 0">Für ' + esc(ev.name) + ' · noch ' + freeSeats(ev).length + ' Plätze frei</p>' +
          '</div>' +
        '</div>';
    }

    if (tab === 'neu') {
      body = '<div class="card pad ev-form">' +
        '<h2 style="font-size:1.1rem">Neue Veranstaltung anlegen</h2>' +
        '<p class="muted" style="font-size:.88rem">Nach dem Speichern ist die Veranstaltung sofort im Shop sichtbar.</p>' +
        '<form id="eventForm">' +
          '<div class="field"><label for="evName">Name</label><input id="evName" name="name" required placeholder="z. B. Sportlerball 2027"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="evDate">Datum</label><input id="evDate" name="date" type="date" required value="2027-03-14"></div>' +
            '<div class="field"><label for="evTime">Beginn</label><input id="evTime" name="time" type="time" required value="19:30"></div>' +
          '</div>' +
          '<div class="field"><label for="evVenue">Ort</label><input id="evVenue" name="venue" required value="Mehrzweckhalle Reiterswiesen"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="evLayout">Platzvergabe</label><select id="evLayout" name="layout">' +
              '<option value="tables" selected>Tische im Saalplan (selbst setzen)</option>' +
              '<option value="rows">Feste Reihen mit Platznummer</option>' +
              '<option value="free">Freie Platzwahl</option>' +
            '</select></div>' +
            '<div class="field"><label>Ticketarten</label><div id="typeRows"></div>' +
              '<button type="button" class="btn btn-ghost btn-sm mt-s" data-action="type-add">+ Weitere Ticketart (z. B. Kind)</button>' +
              '<p class="hint" style="margin:6px 0 0">Der erste Preis ist der Preis, der im Shop angezeigt wird.</p>' +
            '</div>' +
          '</div>' +
          '<div class="field" id="capField" style="display:none"><label for="evCap">Anzahl Karten</label><input id="evCap" name="capacity" type="number" min="1" step="1" value="150"></div>' +
          '<div class="field" id="planField"><label>Saalplan</label>' +
            '<p class="hint" style="margin:0 0 8px">Tisch anklicken oder mit der Maus verschieben. Die Tische heißen automatisch Tisch 1, Tisch 2, …</p>' +
            '<div id="planEdit"></div>' +
          '</div>' +
          '<div class="field"><label for="evDesc">Beschreibung</label><textarea id="evDesc" name="desc" rows="3" placeholder="Was erwartet die Gäste?"></textarea></div>' +
          '<div style="display:flex;gap:10px"><button class="btn btn-primary" type="submit">Veranstaltung anlegen</button>' +
          '<button class="btn btn-ghost" type="button" data-action="tab" data-tab="veranstaltungen">Abbrechen</button></div>' +
        '</form>' +
      '</div>';
    }

    return head + body;
  }

  // ---------------------------------------------------------------- Saalplan-Editor (Verein)
  var draft = { mode: 'tables', tables: [], sel: -1, perTable: 8, shape: 'round', tablesPerRow: 4, tableRows: 3, rowsCount: 4, seatsPerRow: 12, zones: [{ name: 'Kat. 1', color: '#a30f22', extra: 0 }], rowZones: [] };
  function resetDraft() {
    draft = { mode: 'tables', tables: [], sel: -1, perTable: 8, shape: 'round', tablesPerRow: 4, tableRows: 3, rowsCount: 4, seatsPerRow: 12, zones: [{ name: 'Kat. 1', color: '#a30f22', extra: 0 }], rowZones: [] };
    typeRows = [{ name: 'Erwachsene', price: 10 }];
  }
  function planTotal() { return draft.tables.reduce(function (n, t) { return n + t.seats; }, 0); }
  var typeRows = [{ name: 'Erwachsene', price: 10 }];
  function readTypeRows() {
    var out = [];
    [].forEach.call(document.querySelectorAll('#typeRows .type-row'), function (row) {
      out.push({
        name: (row.querySelector('.tr-name').value || '').trim(),
        price: parseFloat(row.querySelector('.tr-price').value)
      });
    });
    return out.length ? out : typeRows;
  }
  function renderTypeRows() {
    var box = document.getElementById('typeRows');
    if (!box) return;
    box.innerHTML = typeRows.map(function (t, i) {
      return '<div class="type-row">' +
        '<input class="tr-name" value="' + esc(t.name) + '" placeholder="Erwachsene" aria-label="Name der Ticketart">' +
        '<input class="tr-price" type="number" min="0" step="0.5" value="' + t.price + '" aria-label="Preis in Euro">' +
        (typeRows.length > 1 ? '<button type="button" class="tr-del" data-action="type-del" data-idx="' + i + '" aria-label="Ticketart löschen">×</button>' : '') +
      '</div>';
    }).join('');
  }

  var ZONE_COLORS = ['#a30f22', '#1b4ed8', '#0f7a46'];
  function readZones() {
    var chips = document.querySelectorAll('#planEdit .zone-chip');
    if (!chips.length) return draft.zones;
    var out = [];
    [].forEach.call(chips, function (chip, i) {
      out.push({
        name: (chip.querySelector('.zone-name').value || '').trim() || ('Kat. ' + (i + 1)),
        color: draft.zones[i] ? draft.zones[i].color : ZONE_COLORS[i % 3],
        extra: parseFloat(chip.querySelector('.zone-extra').value) || 0
      });
    });
    return out;
  }

  function planLayout() {
    var sel = document.getElementById('evLayout');
    return sel ? sel.value : 'tables';
  }

  function genTables(perRow, rowCount, seats, shape, mix) {
    draft.tables = [];
    for (var r = 0; r < rowCount; r++) {
      for (var c = 0; c < perRow; c++) {
        draft.tables.push({
          x: Math.round(((c + 0.5) / perRow) * 1000) / 10,
          y: Math.round(((r + 0.5) / rowCount) * 1000) / 10,
          seats: seats,
          shape: (mix && r % 2 === 1) ? 'rect' : shape
        });
      }
    }
    draft.sel = -1;
  }

  function renderPlanEditor() {
    var box = document.getElementById('planEdit');
    if (!box) return;
    var mode = planLayout();

    if (mode === 'free') {
      box.innerHTML = '<p class="hint" style="margin:0">Freie Platzwahl: keine Plätze nötig. Der Verein gibt nur die Anzahl der Karten an.</p>';
      return;
    }

    var gen;
    if (mode === 'rows') {
      gen = '<div class="gen-fields">' +
        '<label>Reihen<input id="genRows" type="number" min="1" max="30" value="' + draft.rowsCount + '"></label>' +
        '<label>Plätze pro Reihe<input id="genSeats" type="number" min="1" max="40" value="' + draft.seatsPerRow + '"></label>' +
        '<button type="button" class="btn btn-dark btn-sm" data-action="gen-plan">Plan erzeugen</button>' +
      '</div>';
    } else {
      gen = '<div class="gen-fields">' +
        '<label>Tische pro Reihe<input id="genPerRow" type="number" min="1" max="10" value="' + draft.tablesPerRow + '"></label>' +
        '<label>Reihen<input id="genRowCount" type="number" min="1" max="10" value="' + draft.tableRows + '"></label>' +
        '<label>Plätze pro Tisch<input id="genSeatsPerTable" type="number" min="1" max="16" value="' + draft.perTable + '"></label>' +
        '<label>Form<select id="genShape"><option value="round"' + (draft.shape === 'round' ? ' selected' : '') + '>Rund</option><option value="rect"' + (draft.shape === 'rect' ? ' selected' : '') + '>Eckig</option></select></label>' +
        '<button type="button" class="btn btn-dark btn-sm" data-action="gen-plan">Plan erzeugen</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="gen-mixed">Gemischt (rund + eckig)</button>' +
      '</div>';
    }

    var preview = '';
    if (mode === 'rows') {
      var rn = draft.rowsCount, sn = draft.seatsPerRow, rowsHtml = '';
      for (var r = 0; r < Math.min(rn, 14); r++) {
        var seats = '';
        for (var k = 0; k < Math.min(sn, 26); k++) seats += '<i></i>';
        rowsHtml += '<div class="rowprev"><span>R' + (r + 1) + '</span><div>' + seats + '</div>' +
          (draft.zones.length > 1 ? '<select data-rowzone="' + r + '">' + draft.zones.map(function (z, zi) {
            return '<option value="' + zi + '"' + (((draft.rowZones || [])[r] || 0) === zi ? ' selected' : '') + '>' + (zi + 1) + '</option>';
          }).join('') + '</select>' : '') + '</div>';
      }
      preview = '<div class="rowsprev">' + rowsHtml + '</div>' +
        '<p class="hint" style="margin:8px 0 0">' + rn + ' Reihen × ' + sn + ' Plätze = <strong>' + (rn * sn) + ' Plätze</strong></p>';
    } else {
      var tables = draft.tables.map(function (x, i) {
        return '<button type="button" class="pl-table' + (x.shape === 'rect' ? ' rect' : '') + (i === draft.sel ? ' sel' : '') +
          '" data-action="plan-select" data-idx="' + i + '" style="left:' + x.x + '%;top:' + x.y + '%">Tisch ' + (i + 1) +
          '<span>' + x.seats + '</span></button>';
      }).join('');
      preview = '<div class="planbox" data-action="plan-add">' +
        (draft.tables.length ? '' : '<span class="plan-empty">Vorlage wählen oder in den Plan klicken, um einen Tisch zu setzen</span>') + tables +
        '</div>' +
        '<p class="hint" style="margin:8px 0 0">' + draft.tables.length + ' Tisch' + (draft.tables.length === 1 ? '' : 'e') +
        ' · ' + planTotal() + ' Plätze · Tisch mit der Maus verschieben</p>';
    }

    var zonesHtml = '<div class="zone-editor">' +
      '<span class="ze-label">Preiszonen</span>' +
      draft.zones.map(function (z, i) {
        return '<span class="zone-chip" style="--zc:' + z.color + '">' +
          '<i></i><input class="zone-name" data-zi="' + i + '" value="' + esc(z.name) + '" aria-label="Name der Zone">' +
          '<input class="zone-extra" data-zi="' + i + '" type="number" step="1" value="' + z.extra + '" aria-label="Aufpreis in Euro"><span>€</span>' +
        '</span>';
      }).join('') +
      (draft.zones.length < 3 ? '<button type="button" class="btn btn-ghost btn-sm" data-action="zone-add">+ Zone</button>' : '') +
    '</div>';

    var sel = (mode === 'tables' && draft.sel >= 0) ? draft.tables[draft.sel] : null;
    var selTools = sel ? '<div class="plan-tools"><div class="ptool ptool-sel"><span>Tisch ' + (draft.sel + 1) + '</span>' +
      '<div class="seg">' +
        '<button type="button" data-action="plan-tbl-shape" data-shape="round" class="' + (sel.shape === 'rect' ? '' : 'on') + '">Rund</button>' +
        '<button type="button" data-action="plan-tbl-shape" data-shape="rect" class="' + (sel.shape === 'rect' ? 'on' : '') + '">Eckig</button>' +
      '</div>' +
      (draft.zones.length > 1 ? '<div class="seg zone-seg">' + draft.zones.map(function (z, i) {
        return '<button type="button" data-action="plan-table-zone" data-zi="' + i + '" style="--zc:' + z.color + '" class="' + ((sel.z || 0) === i ? 'on' : '') + '">' + (i + 1) + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="stepper sm"><button type="button" data-action="plan-seat-minus">−</button><span>' + sel.seats + '</span><button type="button" data-action="plan-seat-plus">+</button></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="plan-del">Tisch löschen</button></div></div>' : '';

    var tplTools = '<div class="plan-tools">' +
      '<div class="ptool ptool-tpl"><span>Saalplan-Vorlage</span>' +
        '<select id="planTpl" class="tpl-sel"><option value="">Vorlage wählen …</option>' +
          savedPlans().map(function (p, i) { return '<option value="' + i + '">' + esc(p.name) + ' (' + p.tables.length + ' Tische)</option>'; }).join('') +
        '</select>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="plan-load">Laden</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="plan-save">Als Vorlage speichern</button>' +
      '</div>' +
    '</div>';

    box.innerHTML = gen + zonesHtml + preview + selTools + tplTools;
    bindPlanDrag();
  }

  // Tische mit der Maus verschieben
  function bindPlanDrag() {
    var box = document.querySelector('#planEdit .planbox');
    if (!box) return;
    var drag = null;
    box.addEventListener('mousedown', function (e) {
      var t = e.target.closest('.pl-table');
      if (!t) return;
      e.preventDefault();
      var i = parseInt(t.getAttribute('data-idx'), 10);
      var r = box.getBoundingClientRect();
      drag = { i: i, r: r, moved: false };
      draft.sel = i;
      t.classList.add('sel');
    });
    document.addEventListener('mousemove', function (e) {
      if (!drag) return;
      var x = Math.max(6, Math.min(94, ((e.clientX - drag.r.left) / drag.r.width) * 100));
      var y = Math.max(8, Math.min(92, ((e.clientY - drag.r.top) / drag.r.height) * 100));
      draft.tables[drag.i].x = Math.round(x * 10) / 10;
      draft.tables[drag.i].y = Math.round(y * 10) / 10;
      drag.moved = true;
      var el = box.querySelector('.pl-table[data-idx="' + drag.i + '"]');
      if (el) { el.style.left = draft.tables[drag.i].x + '%'; el.style.top = draft.tables[drag.i].y + '%'; }
    });
    document.addEventListener('mouseup', function () {
      if (!drag) return;
      var wasMoved = drag.moved;
      drag = null;
      if (wasMoved) renderPlanEditor();
    });
  }

  function stat(val, label) {
    return '<div class="stat"><b>' + val + '</b><span>' + label + '</span></div>';
  }

  function viewPin() {
    return '' +
      '<div class="card pad pin-box">' +
        '<h1 style="font-size:1.35rem">Vereinsbereich</h1>' +
        '<p class="muted" style="font-size:.9rem">Zugang für den Vorstand: Veranstaltungen anlegen, Verkäufe ansehen, Einlass prüfen.</p>' +
        '<form id="pinForm">' +
          '<div class="field"><label for="pin">PIN</label><input id="pin" class="pin-input" inputmode="numeric" maxlength="4" placeholder="••••" autocomplete="off"></div>' +
          '<button class="btn btn-dark btn-block" type="submit">Anmelden</button>' +
        '</form>' +
        '<p class="hint" style="text-align:center">Demo-PIN: <strong>4711</strong></p>' +
        '<button class="btn btn-ghost btn-block mt-s" data-action="demo-login">Für die Demo ohne PIN rein</button>' +
      '</div>';
  }

  function viewCheck(param) {
    var raw = decodeURIComponent(param || '');
    var pay = verifyPayload(raw);
    var code = pay ? ((pay.data && pay.data.c) || normalizeCode(raw)) : normalizeCode(raw);
    var cls, title, sub = '', actions = '', usedAt = null;

    if (pay && !pay.ok) {
      cls = 'check-bad'; title = 'Ticket ungültig';
      sub = 'Der Code ist beschädigt oder wurde verändert. Bitte an der Abendkasse melden.';
    } else if (pay && pay.ok) {
      var d = pay.data;
      var known = findTicket(d.c);
      usedAt = (known && known.ticket.usedAt) || scanStamp(d.c);
      var seat = seatLabel(d.s, getEvent(d.e));
      sub = esc(d.k) + ' · ' + esc(d.n) + (d.d ? ' · ' + fmtDate(d.d) + ' · ' + esc(d.t) + ' Uhr' : '') +
        '<br>' + seat.text + ' · Ticket ' + esc(d.c);
      if (usedAt) { cls = 'check-warn'; title = 'Bereits eingelöst'; }
      else { cls = 'check-ok'; title = 'Gültiges Ticket'; }
    } else {
      var hit = findTicket(code);
      if (!hit) {
        cls = 'check-bad'; title = 'Ungültiges Ticket';
        sub = 'Dieser Code gehört zu keiner verkauften Karte. Bitte an der Abendkasse melden.';
      } else {
        var ev = getEvent(hit.order.eventId);
        var s2 = seatLabel(hit.ticket.seatIndex, ev);
        sub = esc(hit.order.buyer.first + ' ' + hit.order.buyer.last) + ' · ' + (ev ? esc(ev.name) : '') +
          '<br>' + s2.text + ' · Bestellung ' + esc(hit.order.id);
        usedAt = hit.ticket.usedAt || scanStamp(code);
        if (usedAt) { cls = 'check-warn'; title = 'Bereits eingelöst'; }
        else { cls = 'check-ok'; title = 'Gültiges Ticket'; }
      }
    }

    if (usedAt) sub += '<br><strong>Eingelöst am ' + fmtStamp(usedAt) + '</strong>';
    if (title === 'Gültiges Ticket') {
      actions = '<button class="btn btn-green mt" data-action="redeem" data-code="' + esc(code) + '">Einlösen</button>';
    }

    return '' +
      '<div style="max-width:560px;margin:20px auto">' +
        '<h1 style="text-align:center">Ticket-Prüfung</h1>' +
        '<p class="muted" style="text-align:center;margin-bottom:20px">' +
          (pay && pay.ok ? 'Gescanntes Ticket' : 'Code: <strong>' + esc(code) + '</strong>') + '</p>' +
        '<div class="check-result ' + cls + '">' +
          '<h3>' + title + '</h3>' +
          '<p>' + sub + '</p>' +
          actions +
        '</div>' +
        '<div style="text-align:center;margin-top:18px"><a class="btn btn-ghost" href="#/verein/einlass">Zur Einlass-Station</a></div>' +
      '</div>';
  }

  function viewHelp() {
    return '' +
      '<div style="max-width:720px;margin:0 auto">' +
        '<h1>So funktioniert der Kartenverkauf</h1>' +
        '<p class="muted">Vier Bausteine, ein Ablauf – vom Klick des Käufers bis zum Einlass am Abend.</p>' +
        '<div class="card pad mt">' +
          '<div class="steps">' +
            '<div class="step"><div class="num">1</div><div><h3>Der Shop</h3><p>Der Käufer sieht die Veranstaltung, wählt die Anzahl und bezahlt online. Kein Kartenvordrucken, kein Geld einsammeln, keine Liste am Telefon.</p></div></div>' +
            '<div class="step"><div class="num">2</div><div><h3>Das Ticket</h3><p>Direkt nach dem Kauf bekommt der Käufer seine Karten mit QR-Code – auf dem Handy oder zum Ausdrucken. Jede Karte hat eine eigene Nummer, und im QR-Code steckt eine Prüfsumme – jedes Handy kann damit prüfen, ob die Karte echt ist.</p></div></div>' +
            '<div class="step"><div class="num">3</div><div><h3>Der Vereinsbereich</h3><p>Hier legt der Verein Veranstaltungen selbst an (Name, Termin, Preis, Kartenanzahl) und sieht jederzeit, wie viele Karten weg sind und was eingenommen wurde.</p></div></div>' +
            '<div class="step"><div class="num">4</div><div><h3>Der Einlass</h3><p>Am Eingang wird der QR-Code gescannt oder der Code eingetippt. Die Karte wird als eingelöst markiert und ein zweites Mal abgelehnt. In dieser Demo merkt sich das der Browser am Eingang – für mehrere Türen mit gemeinsamem Stand braucht es später einen Server.</p></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="card pad mt">' +
          '<h2 style="font-size:1.1rem">Was in dieser Demo fehlt</h2>' +
          '<p class="muted" style="font-size:.92rem;margin-bottom:0">Diese Version läuft ohne Server: Veranstaltungen und Bestellungen werden nur im Browser gespeichert, Zahlungen werden nicht wirklich ausgeführt, und E-Mails werden nicht verschickt. Für den echten Betrieb kommen ein Server mit Datenbank, ein Zahlungsanbieter (z. B. Stripe oder PayPal) und ein E-Mail-Versand dazu – dann bezahlt der Käufer wirklich, das Geld landet auf dem Vereinskonto und die Karten kommen per Mail.</p>' +
        '</div>' +
      '</div>';
  }

  function notFound() {
    return '<div class="card pad"><h1>Seite nicht gefunden</h1><p class="muted">Die Veranstaltung gibt es nicht (mehr).</p><a class="btn btn-primary" href="#/">Zu den Veranstaltungen</a></div>';
  }

  // ---------------------------------------------------------------- camera scanner
  var scanStream = null, scanRAF = null;

  function stopScanner() {
    if (scanRAF) { cancelAnimationFrame(scanRAF); scanRAF = null; }
    if (scanStream) {
      scanStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      scanStream = null;
    }
    var box = $('#scanBox');
    if (box) box.innerHTML = '';
  }

  function startScanner() {
    var box = $('#scanBox');
    if (!box) return;
    stopScanner();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      box.innerHTML = '<div class="notice notice-warn">Kamera in diesem Browser nicht verfügbar. Code einfach eintippen – funktioniert genauso.</div>';
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(function (stream) {
        scanStream = stream;
        box.innerHTML = '<video id="scanVideo" playsinline muted style="width:100%;max-height:300px;border-radius:12px;background:#000"></video>' +
          '<p class="hint">QR-Code in die Kamera halten – wird automatisch erkannt.</p>';
        var v = $('#scanVideo');
        v.srcObject = stream;
        v.play();
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d', { willReadFrequently: true });
        function tick() {
          if (!scanStream) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            var res = window.jsQR ? window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' }) : null;
            if (res && res.data) {
              var m = String(res.data).match(/(TSV-[A-Z0-9]{4}-[A-Z0-9]{4})/i);
              var code = m ? m[1].toUpperCase() : normalizeCode(res.data);
              stopScanner();
              var input = $('#doorCode');
              if (input) input.value = code;
              doDoorCheck();
              return;
            }
          }
          scanRAF = requestAnimationFrame(tick);
        }
        tick();
      })
      .catch(function () {
        box.innerHTML = '<div class="notice notice-warn">Kamera nicht freigegeben. Code unten eintippen – funktioniert genauso.</div>';
      });
  }

  // ---------------------------------------------------------------- render
  var qty = 1;
  var picked = [];

  function updateSelection() {
    var ev = getEvent(location.hash.split('/')[2]);
    var price = ev ? ev.price : 0;
    var tot = document.getElementById('total');
    if (tot) tot.textContent = eur(price * picked.length);
    var info = document.getElementById('selInfo');
    if (info) {
      info.textContent = picked.length
        ? picked.slice().sort(function (a, b) { return a - b; }).map(function (i) {
            return seatLabel(i, ev).text.replace(' · ', ', ');
          }).join('  ·  ')
        : 'Noch kein Platz gewählt.';
    }
    var btn = document.getElementById('toCheckout');
    if (btn) btn.disabled = picked.length === 0;
  }

  function toast(msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2400);
  }

  function render() {
    stopScanner();
    var hash = location.hash.replace(/^#/, '') || '/';
    var parts = hash.split('/').filter(Boolean);
    var app = $('#app');
    var view = parts[0] || '';

    // Seite trennen: im Shop gibt es keinen Vereinsbereich, im Verein keinen Shop-Bereich
    if (MODE === 'club') {
      if (view !== 'verein' && view !== 'pruefen' && view !== 'bestellung') { location.hash = '#/verein'; return; }
    } else if (view === 'verein') {
      location.hash = '#/'; return;
    }

    if (!view) app.innerHTML = viewHome();
    else if (view === 'event') app.innerHTML = viewEvent(parts[1]);
    else if (view === 'kasse') { app.innerHTML = viewCheckout(parts[1], parts[2]); }
    else if (view === 'bestellung') app.innerHTML = viewOrder(parts[1]);
    else if (view === 'verein') app.innerHTML = viewAdmin(parts[1], parts[2]);
    else if (view === 'pruefen') app.innerHTML = viewCheck(parts[1]);
    else if (view === 'hilfe') app.innerHTML = viewHelp();
    else app.innerHTML = notFound();

    window.scrollTo(0, 0);
    qty = 1;
    picked = [];
    if (document.getElementById('planEdit')) renderPlanEditor();
    if (document.getElementById('typeRows')) renderTypeRows();
    var el = $('#doorCode');
    if (el) el.focus();
  }

  function rerender() { render(); }


  // ---------------------------------------------------------------- events
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var a = btn.getAttribute('data-action');

    if (a === 'qty-plus' || a === 'qty-minus') {
      var evq = getEvent(location.hash.split('/')[2]);
      var limit = Math.min(8, evq ? freeSeats(evq).length : 8);
      qty = a === 'qty-plus' ? Math.min(limit, qty + 1) : Math.max(1, qty - 1);
      $('#qty').textContent = qty;
      $('#total').textContent = eur((evq ? evq.price : 0) * qty);
      return;
    }

    if (a === 'scan-start') { startScanner(); return; }
    if (a === 'scan-stop') { stopScanner(); return; }

    if (a === 'seat') {
      var idx = parseInt(btn.getAttribute('data-i'), 10);
      var pos = picked.indexOf(idx);
      if (pos >= 0) { picked.splice(pos, 1); btn.classList.remove('sel'); }
      else if (picked.length < 8) { picked.push(idx); btn.classList.add('sel'); }
      updateSelection();
      return;
    }

    if (a === 'book-table') {
      var evb = getEvent(location.hash.split('/')[2]);
      var tNo = parseInt(btn.getAttribute('data-t'), 10);
      if (evb && evb.layout === 'tables') {
        var usedb = soldSeats(evb.id);
        tableSeats(evb).filter(function (x) { return x.t === tNo; }).forEach(function (x) {
          if (usedb[x.i] || isBlocked(evb, x.i) || picked.length >= 8 || picked.indexOf(x.i) >= 0) return;
          picked.push(x.i);
          var el2 = document.querySelector('.tseat[data-i="' + x.i + '"]');
          if (el2) el2.classList.add('sel');
        });
        updateSelection();
      }
      return;
    }

    if (a === 'zone-add') {
      draft.zones = readZones();
      if (draft.zones.length >= 3) return;
      draft.zones.push({ name: 'Kat. ' + (draft.zones.length + 1), color: ZONE_COLORS[draft.zones.length % 3], extra: 0 });
      renderPlanEditor();
      return;
    }
    if (a === 'plan-table-zone') {
      if (draft.sel < 0) return;
      draft.tables[draft.sel].z = parseInt(btn.getAttribute('data-zi'), 10) || 0;
      renderPlanEditor();
      return;
    }

    if (a === 'gen-plan' || a === 'gen-mixed') {
      var gv = function (id, def, lo, hi) {
        var el = document.getElementById(id);
        var n = el ? parseInt(el.value, 10) : def;
        if (isNaN(n)) n = def;
        return Math.max(lo, Math.min(hi, n));
      };
      var mode = planLayout();
      if (mode === 'rows') {
        draft.rowsCount = gv('genRows', 4, 1, 30);
        draft.seatsPerRow = gv('genSeats', 12, 1, 40);
      } else {
        draft.tablesPerRow = gv('genPerRow', 4, 1, 10);
        draft.tableRows = gv('genRowCount', 3, 1, 10);
        draft.perTable = gv('genSeatsPerTable', 8, 1, 16);
        var shEl = document.getElementById('genShape');
        draft.shape = shEl ? shEl.value : 'round';
        genTables(draft.tablesPerRow, draft.tableRows, draft.perTable, draft.shape, a === 'gen-mixed');
      }
      renderPlanEditor();
      toast(a === 'gen-mixed' ? 'Gemischt erzeugt – Tische lassen sich verschieben' : 'Plan erzeugt – jetzt feinjustieren');
      return;
    }

    if (a === 'plan-add') {
      var pb = btn.getBoundingClientRect();
      var px = ((e.clientX - pb.left) / pb.width) * 100, py = ((e.clientY - pb.top) / pb.height) * 100;
      draft.tables.push({
        x: Math.round(Math.max(10, Math.min(90, px)) * 10) / 10,
        y: Math.round(Math.max(11, Math.min(89, py)) * 10) / 10,
        seats: draft.perTable,
        shape: draft.shape
      });
      draft.sel = draft.tables.length - 1;
      renderPlanEditor();
      return;
    }
    if (a === 'plan-select') {
      draft.sel = parseInt(btn.getAttribute('data-idx'), 10);
      renderPlanEditor();
      return;
    }
    if (a === 'plan-del') {
      if (draft.sel >= 0) {
        draft.tables.splice(draft.sel, 1);
        draft.sel = draft.tables.length ? Math.min(draft.sel, draft.tables.length - 1) : -1;
      }
      renderPlanEditor();
      return;
    }
    if (a === 'abendkasse') {
      var evk = getEvent(btn.getAttribute('data-event'));
      if (!evk) return;
      var frei = freeSeats(evk);
      if (!frei.length) { toast('Keine Plätze mehr frei'); return; }
      var gname = (document.getElementById('akName') && document.getElementById('akName').value || '').trim() || 'Abendkasse';
      var parts2 = gname.split(' ');
      var order2 = createOrder(evk, [frei[0]],
        { first: parts2[0] || 'Abendkasse', last: parts2.slice(1).join(' ') || '', email: 'abendkasse@tsv-reiterswiesen.de', phone: '' },
        'Abendkasse (bar)');
      var res = document.getElementById('akResult');
      if (res) {
        res.innerHTML = '<div class="notice notice-ok"><strong>Verkauft:</strong> ' + esc(order2.id) + ' · ' +
          seatLabel(frei[0], evk).text + ' · ' + eur(order2.total) +
          ' <a href="#/bestellung/' + order2.id + '">Ticket anzeigen</a></div>';
      }
      toast('Karte an der Abendkasse verkauft');
      return;
    }

    if (a === 'noop') { return; }

    if (a === 'toggle-block') {
      var evt = getEvent(location.hash.split('/')[3]);
      var bidx = parseInt(btn.getAttribute('data-i'), 10);
      if (evt && !isNaN(bidx)) {
        var elist = events();
        elist.forEach(function (e) {
          if (e.id !== evt.id) return;
          e.blocked = e.blocked || [];
          var pos2 = e.blocked.indexOf(bidx);
          if (pos2 >= 0) e.blocked.splice(pos2, 1); else e.blocked.push(bidx);
        });
        save(K.events, elist);
        render();
      }
      return;
    }

    if (a === 'plan-save') {
      if (!draft.tables.length) { toast('Erst Tische in den Plan setzen'); return; }
      var pname = window.prompt('Name der Vorlage (z. B. Mehrzweckhalle)', 'Mehrzweckhalle');
      if (!pname) return;
      var plist = savedPlans();
      plist.push({ name: pname, tables: draft.tables.map(function (t) { return { x: t.x, y: t.y, seats: t.seats, shape: t.shape || 'round' }; }) });
      save(K.plans, plist);
      renderPlanEditor();
      toast('Vorlage "' + pname + '" gespeichert');
      return;
    }
    if (a === 'plan-load') {
      var selTpl = document.getElementById('planTpl');
      var pl = savedPlans()[parseInt(selTpl ? selTpl.value : '', 10)];
      if (!pl) { toast('Bitte zuerst eine Vorlage wählen'); return; }
      draft.tables = pl.tables.map(function (t) { return { x: t.x, y: t.y, seats: t.seats, shape: t.shape || 'round' }; });
      draft.sel = -1;
      renderPlanEditor();
      toast('Vorlage "' + pl.name + '" geladen');
      return;
    }

    if (a === 'price-delta') {
      typeRows = readTypeRows();
      var dir = parseInt(btn.getAttribute('data-dir'), 10) || -1;
      var deltaEl = document.getElementById('priceDelta');
      var delta = Math.abs(parseFloat(deltaEl ? deltaEl.value : '2') || 0);
      typeRows = typeRows.map(function (t) {
        return { name: t.name, price: Math.max(0, Math.round((t.price + dir * delta) * 100) / 100) };
      });
      renderTypeRows();
      toast('Preise angepasst – noch speichern');
      return;
    }

    if (a === 'type-add') {
      typeRows = readTypeRows();
      if (typeRows.length >= 4) { toast('Höchstens 4 Ticketarten'); return; }
      typeRows.push({ name: 'Kind', price: Math.max(0, Math.round((typeRows[0].price || 0) / 2)) });
      renderTypeRows();
      return;
    }
    if (a === 'type-del') {
      typeRows = readTypeRows();
      typeRows.splice(parseInt(btn.getAttribute('data-idx'), 10), 1);
      if (!typeRows.length) typeRows = [{ name: 'Erwachsene', price: 10 }];
      renderTypeRows();
      return;
    }

    if (a === 'plan-new-shape') {
      draft.shape = btn.getAttribute('data-shape');
      renderPlanEditor();
      return;
    }
    if (a === 'plan-tbl-shape') {
      if (draft.sel < 0) return;
      draft.tables[draft.sel].shape = btn.getAttribute('data-shape');
      renderPlanEditor();
      return;
    }
    if (a === 'plan-per-plus' || a === 'plan-per-minus') {
      draft.perTable = Math.max(2, Math.min(16, draft.perTable + (a === 'plan-per-plus' ? 1 : -1)));
      renderPlanEditor();
      return;
    }
    if (a === 'plan-seat-plus' || a === 'plan-seat-minus') {
      if (draft.sel < 0) return;
      var dt = draft.tables[draft.sel];
      dt.seats = Math.max(1, Math.min(16, dt.seats + (a === 'plan-seat-plus' ? 1 : -1)));
      renderPlanEditor();
      return;
    }

    if (a === 'share') {
      var shareUrl = btn.getAttribute('data-url');
      if (navigator.share) {
        navigator.share({ title: 'Eintrittskarte TSV Reiterswiesen', url: shareUrl }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).then(function () { toast('Ticket-Link kopiert'); })
          .catch(function () { window.prompt('Ticket-Link kopieren:', shareUrl); });
      } else {
        window.prompt('Ticket-Link kopieren:', shareUrl);
      }
      return;
    }

    if (a === 'demo-login') {
      setAdmin(true);
      location.hash = '#/verein';
      render();
      return;
    }

    if (a === 'to-checkout') {
      var id = btn.getAttribute('data-event');
      var evc = getEvent(id);
      if (evc && /Platznummer/.test(evc.tag || '')) {
        if (!picked.length) return;
        location.hash = '#/kasse/' + id + '/s' + picked.join(';');
      } else {
        location.hash = '#/kasse/' + id + '/n' + qty;
      }
      return;
    }

    if (a === 'tab') {
      e.preventDefault();
      var tab = btn.getAttribute('data-tab');
      if (tab === 'neu') resetDraft();
      location.hash = '#/verein/' + tab;
      return;
    }

    if (a === 'logout') {
      setAdmin(false);
      location.hash = '#/verein';
      rerender();
      return;
    }

    if (a === 'print') { window.print(); return; }

    if (a === 'door-quick') {
      var input = $('#doorCode');
      if (input) input.value = btn.getAttribute('data-code');
      doDoorCheck();
      return;
    }
    if (a === 'door-check') { doDoorCheck(); return; }
    if (a === 'door-clear') {
      var i2 = $('#doorCode'); if (i2) { i2.value = ''; i2.focus(); }
      var r = $('#doorResult'); if (r) r.innerHTML = '';
      return;
    }

    if (a === 'redeem') {
      var code = btn.getAttribute('data-code');
      var hit = findTicket(code);
      markScan(code);
      if (hit && !hit.ticket.used) {
        var list = orders();
        list.forEach(function (o) {
          o.tickets.forEach(function (t) {
            if (t.code === code) { t.used = true; t.usedAt = new Date().toISOString(); }
          });
        });
        save(K.orders, list);
      }
      render();
      return;
    }
  });

  // checkout submit
  document.addEventListener('change', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('type-sel')) { recalcCheckout(); return; }
    if (e.target && (e.target.classList.contains('zone-name') || e.target.classList.contains('zone-extra'))) {
      draft.zones = readZones();
      return;
    }
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-rowzone')) {
      var rr = parseInt(e.target.getAttribute('data-rowzone'), 10);
      draft.rowZones = draft.rowZones || [];
      draft.rowZones[rr] = parseInt(e.target.value, 10) || 0;
      return;
    }
    if (e.target && e.target.id === 'evLayout') {
      var v = e.target.value;
      var cap = document.getElementById('capField'), plan = document.getElementById('planField');
      if (cap) cap.style.display = v === 'free' ? '' : 'none';
      if (plan) plan.style.display = v === 'free' ? 'none' : '';
      renderPlanEditor();
    }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target;

    if (form.id === 'pinForm') {
      e.preventDefault();
      var pin = ($('#pin').value || '').trim();
      if (pin === ADMIN_PIN) { setAdmin(true); location.hash = '#/verein'; rerender(); }
      else {
        $('#pin').value = '';
        $('#pin').style.borderColor = '#c02626';
        $('#pin').placeholder = 'falsche PIN';
      }
      return;
    }

    if (form.id === 'checkoutForm') {
      e.preventDefault();
      var btn = form.querySelector('button[type=submit]');
      var evId = btn.getAttribute('data-event');
      var seatList = (btn.getAttribute('data-seats') || '').split(';').map(function (x) { return parseInt(x, 10); })
        .filter(function (i) { return !isNaN(i); });
      var ev = getEvent(evId);
      var first = ($('#fn').value || '').trim();
      var last = ($('#ln').value || '').trim();
      var email = ($('#em').value || '').trim();
      var phone = ($('#ph').value || '').trim();
      var payEl = form.querySelector('input[name=pay]:checked');
      var ok = true;
      [['#fn', first], ['#ln', last], ['#em', email]].forEach(function (pair) {
        var f = $(pair[0]);
        var bad = !pair[1] || (pair[0] === '#em' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(pair[1]));
        f.style.borderColor = bad ? '#c02626' : '';
        if (bad) ok = false;
      });
      if (!ok) return;
      var typeNames = [];
      [].forEach.call(form.querySelectorAll('.type-sel'), function (sel) { typeNames.push(sel.value); });
      var order = createOrder(ev, seatList, { first: first, last: last, email: email, phone: phone }, payEl ? payEl.value : 'Karte', typeNames);
      location.hash = '#/bestellung/' + order.id;
      return;
    }

    if (form.id === 'eventEditForm') {
      e.preventDefault();
      var evIdE = form.getAttribute('data-id');
      var typesE = readTypeRows().filter(function (t) { return t.name && !isNaN(t.price) && t.price >= 0; });
      if (!typesE.length) { toast('Bitte mindestens eine Ticketart mit Preis angeben'); return; }
      var nm = ($('#eeName').value || '').trim();
      var dt = $('#eeDate').value, tm = $('#eeTime').value, vn = ($('#eeVenue').value || '').trim();
      if (!nm || !dt || !tm || !vn) { toast('Bitte Name, Datum, Uhrzeit und Ort ausfüllen'); return; }
      var elistE = events();
      elistE.forEach(function (x) {
        if (x.id !== evIdE) return;
        x.name = nm; x.date = dt; x.time = tm; x.venue = vn;
        x.desc = ($('#eeDesc').value || '').trim() || x.desc;
        x.types = typesE;
        x.price = typesE[0].price;
      });
      save(K.events, elistE);
      window.__editEvId = null;
      toast('Änderungen gespeichert');
      location.hash = '#/verein/veranstaltungen';
      return;
    }

    if (form.id === 'eventForm') {
      e.preventDefault();
      var name = ($('#evName').value || '').trim();
      var date = $('#evDate').value;
      var time = $('#evTime').value;
      var venue = ($('#evVenue').value || '').trim();
      var types = readTypeRows().filter(function (t) { return t.name && t.price >= 0 && !isNaN(t.price); });
      if (!types.length) { toast('Bitte mindestens eine Ticketart mit Preis angeben'); return; }
      var price = types[0].price;
      var layout = ($('#evLayout') ? $('#evLayout').value : 'free');
      var tables = layout === 'tables' ? draft.tables.map(function (t) { return { x: t.x, y: t.y, seats: t.seats, shape: t.shape || 'round', z: t.z || 0 }; }) : null;
      var perRow = layout === 'rows' ? Math.max(1, draft.seatsPerRow) : 12;
      var capacity = layout === 'tables' ? planTotal()
        : (layout === 'rows' ? Math.max(1, draft.rowsCount) * Math.max(1, draft.seatsPerRow) : parseInt($('#evCap').value, 10));
      var desc = ($('#evDesc').value || '').trim();
      if (!name || !date || !time || !venue || !(price >= 0)) return;
      if (layout === 'tables' && (!tables || !tables.length)) { toast('Bitte mindestens einen Tisch in den Saalplan setzen'); return; }
      if (!(capacity > 0)) { toast('Bitte die Anzahl der Plätze angeben'); return; }
      var list = events();
      var id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + date.slice(0, 4);
      var n = 2;
      while (getEvent(id)) { id = id.replace(/-\d+$/, '') + '-' + (n++); }
      list.push({
        id: id, name: name, date: date, time: time, venue: venue,
        price: price, capacity: capacity,
        desc: desc || 'Karten für ' + name + '.',
        layout: layout,
        perRow: perRow,
        zones: readZones(),
        rowZones: draft.rowZones && draft.rowZones.length ? draft.rowZones : undefined,
        types: types,
        tables: tables || undefined,
        tag: layout === 'tables' ? 'Tische mit Platznummer' : (layout === 'rows' ? 'Sitzung mit Platznummer' : 'Freie Platzwahl')
      });
      save(K.events, list);
      location.hash = '#/verein/veranstaltungen';
      return;
    }
  });

  // payment option highlight
  document.addEventListener('change', function (e) {
    if (e.target.name === 'pay') {
      var opts = document.querySelectorAll('.pay-option');
      for (var i = 0; i < opts.length; i++) {
        opts[i].classList.toggle('selected', opts[i].querySelector('input').checked);
      }
    }
  });

  // door check
  function doDoorCheck() {
    var input = $('#doorCode');
    var out = $('#doorResult');
    if (!input || !out) return;
    var code = normalizeCode(input.value);
    if (!code) { out.innerHTML = ''; return; }
    var hit = findTicket(code);
    if (!hit) {
      out.innerHTML = '<div class="check-result check-bad"><h3>Ungültig</h3><p>Dieser Code gehört zu keiner verkauften Karte.</p></div>';
      return;
    }
    var ev = getEvent(hit.order.eventId);
    var s = seatLabel(hit.ticket.seatIndex, ev);
    var who = esc(hit.order.buyer.first + ' ' + hit.order.buyer.last) + ' · ' + (ev ? esc(ev.name) : '') +
      '<br>' + s.text + ' · Bestellung ' + esc(hit.order.id);
    var stamp = hit.ticket.usedAt || scanStamp(code);
    if (stamp) {
      out.innerHTML = '<div class="check-result check-warn"><h3>Bereits eingelöst</h3><p>' + who +
        '<br><strong>Eingelöst am ' + fmtStamp(stamp) + '</strong></p></div>';
    } else {
      out.innerHTML = '<div class="check-result check-ok"><h3>Gültiges Ticket ✓</h3><p>' + who + '</p>' +
        '<button class="btn btn-green mt-s" data-action="redeem" data-code="' + esc(hit.ticket.code) + '">Jetzt einlösen</button></div>';
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'doorCode') {
      e.preventDefault();
      doDoorCheck();
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
