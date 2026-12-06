/* PAPACKS Fiber Box Shop · Entwurf C (Bestellpult im Brandguide) · Prototyp-Logik
   Alle Preise und Regeln stehen in CONFIG. Quelle: Preisliste FB-PL-DE Rev. 02 (22.10.2026).
   Versandpreise (SHIP) sind Platzhalter bis zur Carrier-Entscheidung. */
(function () {
  "use strict";

  var CONFIG = {
    tiers: [
      { min: 1, max: 4, label: "1–4 Kartonsets" },
      { min: 5, max: 9, label: "5–9 Kartonsets" },
      { min: 10, max: 191, label: "10–191 Kartonsets" },
      { min: 192, max: Infinity, label: "ab 192 Kartonsets" }
    ],
    products: {
      km: { group: "set", fmt: "Medium", name: "Kartonset Medium", unit: "Kartonset", boxes: 12, sub: "12 Komplettboxen · ca. 11 l · Karton ca. 9,5 kg", img: "img/vis-kartonset.jpg", prices: [40.58, 35.58, 30.58, 25.58] },
      kl: { group: "set", fmt: "Large", name: "Kartonset Large", unit: "Kartonset", boxes: 6, sub: "6 Komplettboxen · ca. 26 l · Karton ca. 10 kg", img: "img/fiber-box-deckel.jpg", prices: [42.20, 37.20, 32.20, 27.20] },
      pm: { group: "pal", fmt: "Medium", name: "Palettenware Medium", unit: "Einheit", boxes: 240, sub: "240 Komplettboxen · lose, ineinandergesteckt", img: "img/fiber-box-genestet-geliefert.jpg", boxPrice: 1.79 },
      pl: { group: "pal", fmt: "Large", name: "Palettenware Large", unit: "Einheit", boxes: 120, sub: "120 Komplettboxen · lose, ineinandergesteckt", img: "img/fiber-box-nestbar.jpg", boxPrice: 3.85 }
    },
    order: ["km", "kl", "pm", "pl"],
    countries: [
      ["DE", "Deutschland", "DACH"], ["AT", "Österreich", "DACH"], ["CH", "Schweiz", "DACH"],
      ["NL", "Niederlande", "EU"], ["BE", "Belgien", "EU"], ["DK", "Dänemark", "EU"], ["FR", "Frankreich", "EU"],
      ["IT", "Italien", "EU"], ["ES", "Spanien", "EU"], ["PL", "Polen", "EU"], ["SE", "Schweden", "EU"],
      ["GB", "Vereinigtes Königreich", "WELT"], ["NO", "Norwegen", "WELT"], ["US", "USA / Kanada", "LIZENZ"]
    ],
    SHIP: { DACH: { parcel: 16.9, pallet: 119 }, EU: { parcel: 29.9, pallet: 229 }, WELT: { parcel: 49.9, pallet: null } },
    setsPerPallet: 6,
    freight: [["Hamburg (DE)", 980], ["Köln (DE)", 980], ["Bremerhaven (DE)", 1050], ["München (DE)", 1050], ["Słupsk (PL)", 1100], ["Urk (NL)", 1250], ["Scheveningen (NL)", 1300], ["Wien (AT)", 1450], ["Chioggia (IT)", 1800], ["Boulogne-sur-Mer (FR)", 2050], ["Rungis / Paris (FR)", 2100], ["Hirtshals (DK)", 2250], ["Otranto (IT)", 3300], ["Mazara del Vallo (IT)", 3400], ["Vigo (ES)", 4300]],
    gallery: [["img/vis-lachs.jpg", "Fiber Box Medium mit Lachsfilets auf Eis", 1], ["img/fiber-box-formate.jpg", "Fiber Box Large und Medium, beide mit Deckel"], ["img/vis-large.jpg", "Fiber Box Large mit zwei ganzen Lachsen auf Eis", 1], ["img/vis-seafood.jpg", "Fiber Box mit Meeresfrüchten auf Eis, von oben", 1], ["img/fiber-box-eis-deckel-1024x682.jpg", "Geöffnete Fiber Box mit Eis"], ["img/fiber-box-turm.jpg", "Vier gestapelte Fiber Boxen"], ["img/fiber-box-nestbar.jpg", "Leere Unterteile ineinandergesteckt"], ["img/vis-kartonset.jpg", "Kartonset geöffnet: Boxen und Deckel im Folienbeutel", 1]]
  };

  var state = { cart: { km: 0, kl: 0, pm: 0, pl: 0 }, country: "DE", lastOrder: null, cfg: { fmt: "m", unit: "set", qty: 1 } };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var eur = function (n) { return n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €"; };
  var int = function (n) { return n.toLocaleString("de-DE"); };
  var pr = function (n) { var s = n.toFixed(2).split("."); return '<span class="pr"><span class="vh">' + eur(n) + '</span><span aria-hidden="true"><b>' + int(+s[0]) + '</b><sup>' + s[1] + '</sup></span></span>'; };
  var arrow = '<svg width="14" height="14"><use href="#i-arrow"/></svg>';

  /* ---------- Speicher ---------- */
  function save() { try { localStorage.setItem("fbshopC", JSON.stringify({ cart: state.cart, country: state.country })); } catch (e) {} }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem("fbshopC") || "null");
      if (d && d.cart) { CONFIG.order.forEach(function (k) { state.cart[k] = Math.max(0, parseInt(d.cart[k], 10) || 0); }); }
      if (d && d.country && countryInfo(d.country)) state.country = d.country;
    } catch (e) {}
  }

  /* ---------- Rechnen ---------- */
  function countryInfo(code) { for (var i = 0; i < CONFIG.countries.length; i++) if (CONFIG.countries[i][0] === code) return CONFIG.countries[i]; return null; }
  function zone() { return countryInfo(state.country)[2]; }
  function sets(c) { return c.km + c.kl; }
  function tierIndex(n) { for (var i = CONFIG.tiers.length - 1; i >= 0; i--) if (n >= CONFIG.tiers[i].min) return i; return 0; }
  function unitPrice(key, c) { var p = CONFIG.products[key]; return p.group === "set" ? p.prices[tierIndex(Math.max(1, sets(c)))] : p.boxPrice * p.boxes; }
  function shipping(c) {
    var z = zone(), n = sets(c), r = CONFIG.SHIP[z];
    if (!r || n === 0) return { cost: 0, text: "" };
    var full = Math.floor(n / CONFIG.setsPerPallet), rest = n % CONFIG.setsPerPallet;
    if (r.pallet === null) return { cost: n * r.parcel, text: n + " Paket" + (n > 1 ? "e" : "") };
    var restCost = Math.min(rest * r.parcel, r.pallet), restAsPallet = rest > 0 && rest * r.parcel >= r.pallet;
    var pallets = full + (restAsPallet ? 1 : 0), parcels = restAsPallet ? 0 : rest;
    var parts = [];
    if (pallets) parts.push(pallets + " Palette" + (pallets > 1 ? "n" : ""));
    if (parcels) parts.push(parcels + " Paket" + (parcels > 1 ? "e" : ""));
    return { cost: full * r.pallet + restCost, text: parts.join(" + ") };
  }
  function totals(c) {
    c = c || state.cart;
    var n = sets(c), ti = tierIndex(Math.max(1, n)), goods = 0, list = 0, boxes = 0, lines = [];
    CONFIG.order.forEach(function (k) {
      var q = c[k]; if (!q) return;
      var p = CONFIG.products[k], u = unitPrice(k, c), line = u * q;
      goods += line; boxes += q * p.boxes;
      list += (p.group === "set" ? p.prices[0] : u) * q;
      lines.push({ key: k, qty: q, unit: u, line: line, p: p });
    });
    var ship = shipping(c), hasPal = c.pm + c.pl > 0, z = zone();
    var vatRate = state.country === "DE" ? 0.19 : 0;
    var net = goods + ship.cost;
    return { sets: n, tier: ti, goods: goods, saving: list - goods, boxes: boxes, lines: lines, ship: ship, hasPal: hasPal, hasSets: n > 0, zone: z, vatRate: vatRate, vat: net * vatRate, net: net, gross: net * (1 + vatRate), empty: lines.length === 0 };
  }
  function vatLabel() {
    if (state.country === "DE") return "MwSt. 19 %";
    var z = zone();
    if (z === "WELT" || state.country === "CH") return "MwSt. 0 % (Ausfuhr)";
    return "MwSt. 0 % (Reverse Charge)";
  }

  /* ---------- Bausteine ---------- */
  function setQty(key, q) {
    q = Math.max(0, Math.min(9999, parseInt(q, 10) || 0));
    state.cart[key] = q; save(); renderAll();
  }
  function stepperHTML(key, q) {
    var n = CONFIG.products[key].name;
    return '<div class="stepper"><button type="button" data-step="-1" data-key="' + key + '" aria-label="' + n + ' weniger">−</button>' +
      '<input type="number" inputmode="numeric" min="0" value="' + q + '" data-qty="' + key + '" aria-label="Menge ' + n + '" id="q-' + key + '-' + (stepperHTML.i = (stepperHTML.i || 0) + 1) + '">' +
      '<button type="button" data-step="1" data-key="' + key + '" aria-label="' + n + ' mehr">+</button></div>';
  }
  function sumHTML(t, opts) {
    opts = opts || {};
    if (t.empty) return '<p class="zettel-leer">Noch nichts auf dem Zettel. Wählen Sie links eine Menge mit dem Plus.</p>';
    var h = '<div class="row"><span>Ware · ' + int(t.boxes) + ' Komplettboxen</span><span>' + eur(t.goods) + '</span></div>';
    if (t.saving > 0.005) h += '<div class="row save"><span>Staffelvorteil gegenüber Stufe 1</span><span>−' + eur(t.saving) + '</span></div>';
    if (t.zone === "LIZENZ") h += '<div class="row"><span>Versand</span><span>über Lizenzpartner</span></div>';
    else {
      if (t.hasSets) h += '<div class="row"><span>Versand Kartonsets · ' + t.ship.text + '</span><span>' + eur(t.ship.cost) + '</span></div>';
      if (t.hasPal) h += '<div class="row"><span>Fracht Palettenware</span><span>Angebot in 48 h</span></div>';
    }
    h += '<div class="row total"><span>' + (t.hasPal ? 'Warenwert netto, vorläufig <small>ohne Fracht Palette</small>' : 'Summe netto') + '</span><span>' + eur(t.net) + '</span></div>';
    if (opts.vat) h += '<div class="row"><span>' + vatLabel() + '</span><span>' + eur(t.vat) + '</span></div><div class="row gross"><span>' + (t.hasPal ? 'Vorläufig, ohne Fracht Palette' : 'Rechnungsbetrag') + '</span><span>' + eur(t.gross) + '</span></div>';
    h += '<div class="per">entspricht ' + eur(t.net / t.boxes) + ' je Komplettbox' + (t.hasSets && !t.hasPal ? ' inklusive Versand' : '') + '</div>';
    return h;
  }
  function nudgesHTML(t) {
    var c = state.cart, h = "";
    if (t.sets > 0 && t.tier < 3) {
      var next = CONFIG.tiers[t.tier + 1], need = next.min - t.sets;
      var saveNext = (c.km * (CONFIG.products.km.prices[t.tier] - CONFIG.products.km.prices[t.tier + 1]) + c.kl * (CONFIG.products.kl.prices[t.tier] - CONFIG.products.kl.prices[t.tier + 1]));
      if (need <= 5) h += '<div class="nudge"><span>Noch <b>' + need + ' Kartonset' + (need > 1 ? 's' : '') + '</b> bis zur nächsten Stufe: jedes Set wird 5,00 € günstiger' + (saveNext > 0 ? ', Ihre bisherigen sparen ' + eur(saveNext) : '') + '.</span><button type="button" data-add="' + need + '">+' + need + ' hinzufügen</button></div>';
    }
    [["km", "pm"], ["kl", "pl"]].forEach(function (pair) {
      var s = pair[0], p = pair[1], q = c[s]; if (!q) return;
      var cost = unitPrice(s, c) * q, pal = CONFIG.products[p], palCost = pal.boxPrice * pal.boxes;
      if (cost >= palCost * 0.6) h += '<div class="nudge"><span>' + q + ' Kartonsets ' + pal.fmt + ' = ' + int(q * CONFIG.products[s].boxes) + ' Boxen für ' + eur(cost) + '. Eine Palette mit <b>' + pal.boxes + ' Boxen kostet ' + eur(palCost) + '</b> zuzüglich Fracht.</span><button type="button" data-swap="' + s + '">Auf Palette umstellen</button></div>';
    });
    if (c.pm >= 24 || c.pl >= 24) h += '<div class="nudge"><span>Ab 24 Einheiten fahren Sie einen vollen LKW. Fracht zum Beispiel nach Hamburg 980 €.</span></div>';
    return h;
  }

  /* ---------- Rendern ---------- */
  function renderHeader(t) {
    $("#cartAmt").textContent = eur(t.goods);
    var count = CONFIG.order.reduce(function (a, k) { return a + state.cart[k]; }, 0);
    $("#cartCount").textContent = count;
    $("#cartBtn").classList.toggle("has", count > 0);
    $("#zBar").hidden = count === 0; $("#zBarLine").textContent = int(t.boxes) + " Boxen auf dem Zettel"; $("#zBarSum").textContent = eur(t.goods) + " netto";
  }
  function renderOrder(t) {
    var h = "", c = state.cart;
    CONFIG.order.forEach(function (k) { h += rowHTML(k, c); });
    var qol = $("#qol"), active = document.activeElement, ak = active && active.getAttribute && active.getAttribute("data-qty"), inQol = active && qol.contains(active);
    var astep = inQol && active.getAttribute("data-step"), akey = inQol && active.getAttribute("data-key");
    qol.innerHTML = h;
    if (inQol && ak) { var el = $('[data-qty="' + ak + '"]', qol); if (el) { el.focus(); } }
    else if (inQol && astep) { var b = $('[data-step="' + astep + '"][data-key="' + akey + '"]', qol); if (b) b.focus(); }

    $("#tierName").textContent = t.sets ? "Stufe " + (t.tier + 1) + " · " + CONFIG.tiers[t.tier].label : "noch keine Kartonsets";
    $$("#tierTrack i").forEach(function (i, idx) {
      var tr = CONFIG.tiers[idx], f = 0;
      if (t.sets >= tr.min) f = tr.max === Infinity ? 1 : Math.min(1, (t.sets - tr.min + 1) / (tr.max - tr.min + 1));
      i.style.transform = "scaleX(" + f + ")";
    });
    $$("#tierLabels span").forEach(function (s, idx) { s.classList.toggle("cur", t.sets > 0 && idx === t.tier); });
    $("#nudges").innerHTML = nudgesHTML(t);
    $("#zettelLines").innerHTML = t.lines.map(function (l) { return '<div class="zl"><span class="num">' + l.qty + ' ×</span><span>' + l.p.name + '<small>' + int(l.qty * l.p.boxes) + ' Boxen mit Deckel</small></span><b class="num">' + eur(l.line) + '</b></div>'; }).join("");
    $("#tierBox").hidden = t.sets === 0;
    $("#orderSum").innerHTML = sumHTML(t);
    $("#shareCart").hidden = t.empty;
    var toCart = $("#toCart");
    toCart.classList.toggle("off", t.empty); if (t.empty) toCart.setAttribute("aria-disabled", "true"); else toCart.removeAttribute("aria-disabled");
  }
  /* ---------- Konfigurator auf der Produktseite ---------- */
  var FMT = { m: ["Medium", "ca. 11 Liter · rund 5 kg Fisch", "395 × 295 × 175 mm"], l: ["Large", "ca. 26 Liter · rund 10 kg Fisch", "597 × 397 × 175 mm"] };
  function cfgKey() { return (state.cfg.unit === "set" ? "k" : "p") + state.cfg.fmt; }
  function setGal(i) {
    var g = CONFIG.gallery[i]; if (!g) return;
    $("#galMain").src = g[0]; $("#galMain").alt = g[1]; $("#galVis").hidden = !g[2];
    $$("#galThumbs button").forEach(function (x, n) { if (n === i) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
  }
  function renderConfig(t) {
    var f = state.cfg.fmt, u = state.cfg.unit, key = cfgKey(), p = CONFIG.products[key], q = state.cfg.qty, lic = zone() === "LIZENZ";
    var sp = CONFIG.products["k" + f], pp = CONFIG.products["p" + f];
    $("#cfgFmt").innerHTML = ["m", "l"].map(function (k) { return '<button type="button" role="radio" aria-checked="' + (k === f) + '" data-cfg-fmt="' + k + '"><b>' + FMT[k][0] + '</b>' + FMT[k][1] + '<br>' + FMT[k][2] + '</button>'; }).join("");
    $("#cfgUnit").innerHTML =
      '<button type="button" role="radio" aria-checked="' + (u === "set") + '" data-cfg-unit="set"><b>Kartonset</b>' + sp.boxes + ' Boxen mit Deckel · per Paket<br><i>' + eur(sp.prices[3] / sp.boxes) + ' bis ' + eur(sp.prices[0] / sp.boxes) + ' je Box</i></button>' +
      '<button type="button" role="radio" aria-checked="' + (u === "pal") + '" data-cfg-unit="pal"><b>Palette</b>' + pp.boxes + ' Boxen mit Deckel · per Spedition<br><i>' + eur(pp.boxPrice) + ' je Box</i></button>';
    var c = {}; CONFIG.order.forEach(function (k) { c[k] = state.cart[k]; }); c[key] += q;
    var inCart = sets(state.cart), ti = tierIndex(Math.max(1, sets(c))), unit = unitPrice(key, c), line = unit * q;
    $("#cfgQty").innerHTML = '<div class="stepper"><button type="button" data-cfg-step="-1" aria-label="Menge verringern">−</button><input type="number" inputmode="numeric" min="1" value="' + q + '" data-cfg-qty aria-label="Menge ' + p.name + '"><button type="button" data-cfg-step="1" aria-label="Menge erhöhen">+</button></div><span>' + (u === "set" ? "Kartonset" + (q > 1 ? "s" : "") : "Palette" + (q > 1 ? "n" : "")) + ' = <b>' + int(q * p.boxes) + ' Boxen</b> mit Deckel</span>';
    var th = "";
    if (u === "set") {
      th = '<div class="chips">' + CONFIG.tiers.map(function (tr, i) { return '<button type="button" data-cfg-tier="' + i + '"' + (i === ti ? ' aria-current="true"' : '') + '><b>' + eur(p.prices[i] / p.boxes) + '</b>' + (tr.max === Infinity ? "ab " + tr.min : tr.min + "–" + tr.max) + ' Sets</button>'; }).join("") + '</div><p class="chips-note">Preis je Box nach Zahl der Kartonsets im Auftrag. Medium und Large zählen zusammen' + (inCart ? ", " + inCart + " Set" + (inCart > 1 ? "s liegen" : " liegt") + " schon auf dem Zettel" : "") + '.</p>';
    } else th = '<p class="chips-note">Fester Stückpreis ab der ersten Palette, Kunststoffpalette inklusive. Ab 24 Paletten ist ein LKW voll (24 Paletten Unterteile, 8 Paletten Deckel).</p>';
    $("#cfgTiers").innerHTML = th;
    var boxesN = int(q * p.boxes), shipC = (!lic && u === "set") ? Math.max(0, shipping(c).cost - shipping(state.cart).cost) : null;
    var h = '<div class="pb-head"><div><span class="pb-l">Preis je Box</span><b class="pb-v num">' + eur(unit / p.boxes) + '</b><span class="pb-s">mit Deckel, netto</span></div>' +
      '<div><span class="pb-l">' + (shipC === null ? 'Ware zusammen' : 'Zusammen mit Versand') + '</span><b class="pb-v num">' + eur(line + (shipC || 0)) + '</b><span class="pb-s">' + boxesN + ' Boxen, netto' + (shipC === null && !lic ? ', zuzüglich Fracht' : '') + '</span></div></div>';
    h += '<div class="row"><span>' + q + ' × ' + p.name + '</span><span>' + eur(line) + '</span></div>';
    if (lic) h += '<div class="row"><span>Lieferung USA / Kanada</span><span>über Lizenzpartner RENW</span></div>';
    else if (u === "set") h += '<div class="row"><span>Versand nach ' + countryInfo(state.country)[1] + '</span><span>' + eur(shipC) + '</span></div>';
    else h += '<div class="row"><span>Fracht per Spedition</span><span>Angebot in 48 Stunden</span></div>';
    if (u === "set") {
      var palCost = pp.boxPrice * pp.boxes, need = ti < 3 ? CONFIG.tiers[ti + 1].min - sets(c) : 99;
      if (line >= palCost * 0.6) h += '<div class="hint"><span>Eine Palette mit ' + pp.boxes + ' Boxen kostet ' + eur(palCost) + ', zuzüglich Fracht.</span><button type="button" data-cfg-unit="pal">Palette wählen</button></div>';
      else if (need <= 5) h += '<div class="hint"><span>Noch ' + need + ' Kartonset' + (need > 1 ? 's' : '') + ' bis ' + eur(p.prices[ti + 1] / p.boxes) + ' je Box.</span><button type="button" data-cfg-tier="' + (ti + 1) + '">Menge anpassen</button></div>';
    }
    $("#cfgPrice").innerHTML = h;
    $("#cfgAdd").disabled = lic; $("#mbAdd").disabled = lic;
    $("#cfgCart").innerHTML = t.empty ? "" : '<div class="incart"><span><b>Auf dem Zettel:</b> ' + int(t.boxes) + ' Boxen · ' + eur(t.goods) + ' netto</span><a class="link" href="#warenkorb">Zum Bestellzettel ' + arrow + '</a></div>';
    var palTxt = u === "pal" ? " · Fracht per Angebot" : "";
    $("#cfgAdd").textContent = int(q * p.boxes) + " Boxen · " + eur(line) + " netto · Auf den Zettel";
    $("#cfgNote").textContent = u === "pal" ? "Warenwert vorläufig. Sie erhalten ein Frachtangebot in 48 Stunden, erst Ihre Freigabe macht den Auftrag verbindlich." : "Zuzüglich Versand und MwSt. Jede Box kommt mit Deckel.";
    $("#mbLine").textContent = int(q * p.boxes) + " × " + p.fmt + " mit Deckel · " + q + " " + (u === "set" ? "Kartonset" + (q > 1 ? "s" : "") : "Palette" + (q > 1 ? "n" : "")) + palTxt;
    $("#mbTotal").textContent = eur(line) + " netto";
    $("#mbCart").hidden = t.empty;
  }
  function addCfg() {
    if (zone() === "LIZENZ") { toast("USA und Kanada beliefert unser Lizenzpartner RENW."); return; }
    var k = cfgKey(), n = state.cfg.qty; state.cart[k] += n; state.cfg.qty = 1; save(); renderAll();
    toast(n + " × " + CONFIG.products[k].name + " steht auf dem Bestellzettel.");
  }
  function rowHTML(k, c) {
    var p = CONFIG.products[k], u = unitPrice(k, c), q = c[k], set = p.group === "set";
    return '<article class="tk' + (q ? ' on' : '') + (set ? '' : ' pal') + '"><h3>' + (set ? 'Kartonset' : 'Palette') + ' <span>' + p.fmt + '</span></h3>' +
      '<p class="tk-sub">' + p.boxes + ' Boxen mit Deckel</p>' +
      '<div class="tk-pr">' + pr(u / p.boxes) + '<span>€ je Box<br>netto</span></div>' +
      '<p class="tk-set num">' + eur(u) + (set ? ' je Set · Paket' : ' je Palette + Fracht') + '</p>' + stepperHTML(k, q) + '</article>';
  }
  function renderCart(t) {
    $("#cartEmpty").hidden = !t.empty; $("#cartFull").hidden = t.empty;
    if (t.empty) return;
    var keep = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute("data-qty");
    var box = $("#cartItems"), had = box.contains(document.activeElement);
    box.innerHTML = t.lines.map(function (l) {
      return '<div class="citem"><img src="' + l.p.img + '" alt=""><div><div class="ci-name">' + l.p.name + '</div><div class="small muted">' + l.p.sub + '</div><div class="small num ci-unit">' + eur(l.unit) + ' je ' + (l.p.group === "set" ? "Set" : l.p.boxes + " Boxen") + ' · ' + int(l.qty * l.p.boxes) + ' Boxen</div></div><div class="ctl">' + stepperHTML(l.key, l.qty) + '<div class="line">' + eur(l.line) + '</div><button class="remove" type="button" data-remove="' + l.key + '">Entfernen</button></div></div>';
    }).join("");
    if (had && keep) { var el = $('[data-qty="' + keep + '"]', box); if (el) el.focus(); }
    $("#cartNudges").innerHTML = nudgesHTML(t);
    $("#cartSum").innerHTML = sumHTML(t, { vat: true });
  }
  function renderCheckout(t) {
    $("#coItems").innerHTML = t.lines.map(function (l) { return '<li><span>' + l.qty + ' × ' + l.p.name + '</span><span>' + eur(l.line) + '</span></li>'; }).join("") || '<li><span class="muted">Der Bestellzettel ist leer.</span><span></span></li>';
    $("#coSum").innerHTML = t.empty ? "" : sumHTML(t, { vat: true });
    var de = state.country === "DE", lic = t.zone === "LIZENZ";
    $("#payOpts").innerHTML =
      '<label class="opt"><input type="radio" name="pay" value="rechnung"' + (de ? " checked" : " disabled") + '><span><b>Rechnung, 14 Tage netto</b><span>' + (de ? "Nach Bonitätsprüfung. Bei Neukunden prüfen wir vor dem Versand." : "Nur bei Lieferung nach Deutschland.") + '</span></span><span></span></label>' +
      '<label class="opt"><input type="radio" name="pay" value="vorkasse"' + (de ? "" : " checked") + '><span><b>Vorkasse per Überweisung</b><span>Versand nach Zahlungseingang. Die Bankdaten stehen in der Auftragsbestätigung.</span></span><span></span></label>';
    $("#submitBtn").textContent = t.hasPal ? "Bestellung mit Frachtangebot anfragen" : "Zahlungspflichtig bestellen";
    $("#submitBtn").disabled = t.empty || lic;
    var hint = lic ? "<b>USA und Kanada</b> beliefert unser Lizenzpartner RENW. Bitte bestellen Sie dort." :
      t.hasPal ? "<b>Palettenware:</b> Sie erhalten innerhalb von 48 Stunden (werktags) das Frachtangebot. Erst mit Ihrer Bestätigung wird die Bestellung verbindlich." :
      "<b>Lieferung:</b> Versand in der Regel innerhalb von 5 Werktagen. Sie erhalten eine Sendungsverfolgung per E-Mail.";
    if (!de && !lic) hint += "<br><br>" + (zone() === "EU" || state.country === "AT" ? "Innergemeinschaftliche Lieferung: Mit gültiger USt-IdNr. berechnen wir keine deutsche Mehrwertsteuer." : "Ausfuhr: Zolltarifnummer 4823 70 90, Ursprung Deutschland. Einfuhrabgaben trägt der Empfänger.");
    $("#coHint").innerHTML = hint;
    $("#adCountry").value = state.country;
  }
  function renderAll() {
    var t = totals();
    renderHeader(t); renderOrder(t); renderConfig(t); renderCart(t); renderCheckout(t);
    $("#zoneSel").value = state.country;
  }

  /* ---------- Mengenrechner ---------- */
  function calc() {
    var kg = Math.max(0, parseFloat($("#calcKg").value) || 0), fmt = $("#calcFmt").value, weeks = parseInt($("#calcWeeks").value, 10);
    var per = fmt === "m" ? 5 : 10, need = Math.ceil(kg / per) * weeks;
    var setKey = fmt === "m" ? "km" : "kl", palKey = fmt === "m" ? "pm" : "pl", sp = CONFIG.products[setKey], pp = CONFIG.products[palKey];
    var rec = { km: 0, kl: 0, pm: 0, pl: 0 }, text;
    if (need === 0) { $("#calcLine1").textContent = "Bitte tragen Sie eine Wochenmenge ein."; $("#calcLine2").textContent = "–"; $("#calcViz").innerHTML = ""; calc.rec = null; return; }
    var best = null, maxPal = Math.ceil(need / pp.boxes);
    for (var np = 0; np <= maxPal; np++) {
      var ns = Math.ceil(Math.max(0, need - np * pp.boxes) / sp.boxes);
      var cost = np * pp.boxPrice * pp.boxes + (ns ? sp.prices[tierIndex(ns)] * ns : 0);
      if (!best || cost < best.cost - 0.005) best = { np: np, ns: ns, cost: cost };
    }
    rec[palKey] = best.np; rec[setKey] = best.ns;
    var got = best.np * pp.boxes + best.ns * sp.boxes, parts = [];
    if (best.np) parts.push(best.np + " × Palettenware " + pp.fmt);
    if (best.ns) parts.push(best.ns + " Kartonset" + (best.ns > 1 ? "s " : " ") + sp.fmt);
    text = parts.join(" + ") + " = " + int(got) + " Boxen für " + eur(best.cost) + " Warenwert (" + eur(best.cost / got) + " je Box" + (got > need ? ", " + int(got - need) + " Boxen Reserve" : "") + "). " + (best.np ? "Die Fracht für die Palette kommt per Angebot dazu" : "Versand kommt dazu") + ".";
    var vz = '<div class="cviz-parts">';
    if (best.np) vz += '<div class="cviz-p pal"><b>' + best.np + ' ×</b><span>Palette<br>' + int(best.np * pp.boxes) + ' Boxen</span></div>';
    if (best.np && best.ns) vz += '<i>+</i>';
    if (best.ns) vz += '<div class="cviz-p"><b>' + best.ns + ' ×</b><span>Kartonset<br>' + int(best.ns * sp.boxes) + ' Boxen</span></div>';
    vz += '<i>=</i><div class="cviz-p sum"><b>' + int(got) + '</b><span>Boxen<br>mit Deckel</span></div></div>';
    vz += '<div class="cviz-bar"><i style="width:' + Math.round(need / got * 100) + '%"></i></div><div class="cviz-leg"><span>Bedarf ' + int(need) + ' Boxen</span><span>' + (got > need ? 'Reserve ' + int(got - need) : 'ohne Reserve') + '</span></div>';
    vz += '<p class="small muted">' + (best.np ? "Die Fracht für die Palette kommt per Angebot dazu." : "Versand kommt dazu.") + '</p>';
    $("#calcViz").innerHTML = vz;
    text = eur(best.cost) + " Warenwert · " + eur(best.cost / got) + " je Box";
    $("#calcLine1").textContent = "Sie brauchen rund " + int(need) + " Boxen " + sp.fmt + " für " + weeks + (weeks > 1 ? " Wochen." : " Woche.") + " Unsere Empfehlung:";
    $("#calcLine2").textContent = text; calc.rec = rec;
  }

  /* ---------- Ansichten ---------- */
  var VIEWS = ["start", "bestellen", "warenkorb", "kasse", "danke", "muster", "konto"], cur = "start";
  var ANCHORS = { nachweise: "start", vergleich: "start", rechner: "start", leistung: "bestellen", daten: "bestellen", fussnoten: "" };
  function route() {
    var h = (location.hash || "#start").slice(1), anchor = null;
    if (Object.prototype.hasOwnProperty.call(ANCHORS, h)) { anchor = h; h = ANCHORS[h] || cur; }
    if (VIEWS.indexOf(h) < 0) h = "start";
    if (h === "danke" && !state.lastOrder) h = "start";
    cur = h;
    $$("[data-view]").forEach(function (v) { v.hidden = v.getAttribute("data-view") !== h; });
    $$("[data-nav]").forEach(function (a) { var on = a.getAttribute("data-nav") === (anchor || h); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    document.body.classList.toggle("pdp-open", h === "bestellen"); document.body.setAttribute("data-cur", h);
    $("#nav").classList.remove("open"); $("#menuToggle").setAttribute("aria-expanded", "false");
    if (anchor) { var el = document.getElementById(anchor); if (el) el.scrollIntoView(); }
    else window.scrollTo(0, 0);
  }

  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("show"); }, 3200); }

  /* ---------- Formulare ---------- */
  function validate(form) {
    var ok = true;
    $$(".field", form).forEach(function (f) {
      var i = $("input", f); if (!i) return; var v = i.value.trim(), bad = false;
      if (f.hasAttribute("data-req")) bad = v.length < 2;
      if (f.hasAttribute("data-mail")) bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      if (f.hasAttribute("data-vat")) { i.value = v = v.replace(/\s+/g, "").toUpperCase(); bad = !/^[A-Z]{2}[A-Z0-9]{7,12}$/.test(v); }
      f.classList.toggle("err", bad); if (bad) ok = false;
    });
    return ok;
  }
  function fill(map) { Object.keys(map).forEach(function (id) { var e = document.getElementById(id); if (e) e.value = map[id]; }); }
  function orderNo(prefix) { return prefix + "-2026-" + String(Math.floor(10000 + Math.random() * 89999)); }

  /* ---------- Start ---------- */
  function init() {
    load();
    var opts = CONFIG.countries.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join("");
    $("#zoneSel").innerHTML = opts; $("#adCountry").innerHTML = opts;
    $("#galThumbs").innerHTML = CONFIG.gallery.map(function (g, i) { return '<button type="button" data-gal="' + i + '"' + (i === 0 ? ' aria-current="true"' : '') + ' aria-label="Bild ' + (i + 1) + ': ' + g[1] + '"><img src="' + g[0] + '" alt="" loading="lazy"></button>'; }).join("");
    $("#freightBody").innerHTML = CONFIG.freight.map(function (f) { return '<tr><td>' + f[0] + '</td><td class="n">' + int(f[1]) + ' €</td><td class="n">' + eur(f[1] / 5760) + '</td></tr>'; }).join("");
    var hist = [["FB-2026-48213", "14.11.2026", "20 × Kartonset Medium, 4 × Kartonset Large", "geliefert", 740.40, { km: 20, kl: 4 }], ["FB-2026-41077", "02.10.2026", "12 × Kartonset Medium", "geliefert", 366.96, { km: 12 }], ["FB-2026-36590", "28.08.2026", "2 × Kartonset Medium, 1 × Kartonset Large", "geliefert", 123.36, { km: 2, kl: 1 }]];
    $("#histBody").innerHTML = hist.map(function (r, i) { return '<tr><td class="mono">' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td><span class="badge">' + r[3] + '</span></td><td class="n">' + eur(r[4]) + '</td><td class="n"><button class="link" data-hist="' + i + '">Wiederholen</button></td></tr>'; }).join("");

    document.addEventListener("click", function (e) {
      var b = e.target.closest("button, a"); if (!b) return;
      var refocus = function (a, v) { var x = $("[" + a + '="' + v + '"]', $("#buy")); if (x) x.focus(); };
      if (b.hasAttribute("data-cfg-fmt")) { var ff = b.getAttribute("data-cfg-fmt"); state.cfg.fmt = ff; renderConfig(totals()); setGal(ff === "m" ? 0 : 2); refocus("data-cfg-fmt", ff); }
      else if (b.hasAttribute("data-cfg-unit")) { var uu = b.getAttribute("data-cfg-unit"); state.cfg.unit = uu; state.cfg.qty = 1; renderConfig(totals()); refocus("data-cfg-unit", uu); }
      else if (b.hasAttribute("data-cfg-step")) { var st = b.getAttribute("data-cfg-step"); state.cfg.qty = Math.max(1, Math.min(9999, state.cfg.qty + parseInt(st, 10))); renderConfig(totals()); refocus("data-cfg-step", st); }
      else if (b.hasAttribute("data-cfg-tier")) { var tt = +b.getAttribute("data-cfg-tier"); state.cfg.unit = "set"; state.cfg.qty = Math.max(1, CONFIG.tiers[tt].min - sets(state.cart)); renderConfig(totals()); refocus("data-cfg-tier", tt); }
      else if (b.hasAttribute("data-pick")) { var pf = b.getAttribute("data-pick"); state.cfg.fmt = pf; renderConfig(totals()); setGal(pf === "m" ? 0 : 2); $("#buy").scrollIntoView({ block: "center" }); toast("Format " + FMT[pf][0] + " gewählt."); }
      else if (b.id === "cfgAdd" || b.id === "mbAdd") addCfg();
      else if (b.hasAttribute("data-step")) setQty(b.getAttribute("data-key"), state.cart[b.getAttribute("data-key")] + parseInt(b.getAttribute("data-step"), 10));
      else if (b.hasAttribute("data-remove")) setQty(b.getAttribute("data-remove"), 0);
      else if (b.hasAttribute("data-add")) { var k = state.cart.km >= state.cart.kl ? "km" : "kl"; setQty(k, state.cart[k] + parseInt(b.getAttribute("data-add"), 10)); toast("Kartonsets ergänzt. Die nächste Preisstufe gilt."); }
      else if (b.hasAttribute("data-swap")) { var s = b.getAttribute("data-swap"), p = s === "km" ? "pm" : "pl"; state.cart[s] = 0; state.cart[p] += 1; save(); renderAll(); toast("Auf Palettenware umgestellt."); }
      else if (b.hasAttribute("data-gal")) setGal(+b.getAttribute("data-gal"));
      else if (b.hasAttribute("data-tab")) { var id = b.getAttribute("data-tab"); $$(".tablist button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); }); $$("[data-panel]").forEach(function (x) { x.hidden = x.getAttribute("data-panel") !== id; }); }
      else if (b.hasAttribute("data-hist")) { applyCart(hist[+b.getAttribute("data-hist")][5]); }
    });
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-preset]"); if (!a) return;
      state.cfg.unit = a.getAttribute("data-preset"); state.cfg.qty = +a.getAttribute("data-qty") || 1; renderConfig(totals());
      setTimeout(function () { $("#buy").scrollIntoView({ block: "start" }); }, 60);
    });
    document.addEventListener("change", function (e) {
      var k = e.target.getAttribute && e.target.getAttribute("data-qty"); if (k) setQty(k, e.target.value);
      if (e.target.hasAttribute && e.target.hasAttribute("data-cfg-qty")) { state.cfg.qty = Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1)); renderConfig(totals()); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.getAttribute && (e.target.getAttribute("data-qty") || e.target.hasAttribute("data-cfg-qty"))) { e.preventDefault(); e.target.blur(); } });

    function applyCart(c) { CONFIG.order.forEach(function (k) { state.cart[k] = c[k] || 0; }); save(); renderAll(); location.hash = "#warenkorb"; toast("Bestellung auf den Zettel übernommen. Preise sind aktuell."); }
    $("#reorderBtn").addEventListener("click", function () { applyCart({ km: 20, kl: 4 }); });
    $("#calcApply").addEventListener("click", function () { if (!calc.rec) return; CONFIG.order.forEach(function (k) { state.cart[k] += calc.rec[k]; }); save(); renderAll(); location.hash = "#warenkorb"; toast("Empfohlene Menge steht auf dem Bestellzettel."); });
    ["calcKg", "calcFmt", "calcWeeks"].forEach(function (id) { $("#" + id).addEventListener("input", calc); });

    function onCountry(v) { state.country = v; save(); renderAll(); if (zone() === "LIZENZ") toast("USA und Kanada beliefert unser Lizenzpartner RENW."); }
    $("#zoneSel").addEventListener("change", function (e) { onCountry(e.target.value); });
    $("#adCountry").addEventListener("change", function (e) { onCountry(e.target.value); });

    function share() {
      var c = state.cart, txt = "Fiber Box Bestellzettel: " + CONFIG.order.filter(function (k) { return c[k]; }).map(function (k) { return c[k] + " × " + CONFIG.products[k].name; }).join(", ") + " · netto " + eur(totals().net);
      if (totals().empty) { toast("Der Bestellzettel ist noch leer."); return; }
      var done = function () { toast("Zusammenfassung kopiert. Im echten Shop ist das ein Link zum Bestellzettel."); };
      try { navigator.clipboard.writeText(txt).then(done, done); } catch (err) { done(); }
    }
    $("#shareCart").addEventListener("click", share); $("#quoteBtn").addEventListener("click", share);

    $("#menuToggle").addEventListener("click", function () { var o = $("#nav").classList.toggle("open"); this.setAttribute("aria-expanded", o ? "true" : "false"); });
    var sc = $("#scroller"), stepBy = function (d) { sc.scrollBy({ left: d * Math.min(420, sc.clientWidth * 0.8), behavior: "smooth" }); };
    $("#scPrev").addEventListener("click", function () { stepBy(-1); }); $("#scNext").addEventListener("click", function () { stepBy(1); });
    sc.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") stepBy(1); if (e.key === "ArrowLeft") stepBy(-1); });

    $("#fillDemo").addEventListener("click", function () { fill({ coName: "Nordkai Fischhandel GmbH", coVat: "DE123456789", coPerson: "Jana Petersen", coMail: "einkauf@nordkai.example", coPhone: "0471 000000", adStreet: "Am Fischkai 12", adZip: "27572", adCity: "Bremerhaven" }); $("#okB2B").checked = true; });
    $("#sDemo").addEventListener("click", function () { fill({ sCo: "Nordkai Fischhandel GmbH", sName: "Jana Petersen", sMail: "einkauf@nordkai.example", sAddr: "Am Fischkai 12, 27572 Bremerhaven, Deutschland", sVol: "Lachsfilet, rund 800 kg je Woche" }); });

    $("#checkoutForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var t = totals(), ok = validate(this) && $("#okB2B").checked && !t.empty;
      $("#formErr").hidden = ok; if (!ok) { $("#formErr").scrollIntoView({ block: "center" }); return; }
      var pay = ($('input[name="pay"]:checked') || {}).value;
      state.lastOrder = { kind: t.hasPal ? "anfrage" : "bestellung", no: orderNo("FB"), t: t, pay: pay, mail: $("#coMail").value, co: $("#coName").value, po: $("#poNumber").value };
      renderDone(); CONFIG.order.forEach(function (k) { state.cart[k] = 0; }); save(); renderAll(); location.hash = "#danke";
    });
    $("#sampleForm").addEventListener("submit", function (e) {
      e.preventDefault(); var ok = validate(this); $("#sErr").hidden = ok; if (!ok) return;
      var kind = $('input[name="sKind"]:checked').value;
      state.lastOrder = { kind: kind, no: orderNo(kind === "pilot" ? "PI" : "MU"), mail: $("#sMail").value, co: $("#sCo").value };
      renderDone(); location.hash = "#danke";
    });
    $$('input[name="sKind"]').forEach(function (r) { r.addEventListener("change", function () { $("#sSubmit").textContent = this.value === "pilot" ? "Pilot anfragen" : "Muster kostenlos anfordern"; }); });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { document.body.classList.toggle("buy-away", !en[0].isIntersecting); }).observe($("#cfgAdd"));
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        document.documentElement.classList.add("js");
        var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }); }, { rootMargin: "0px 0px -6% 0px" });
        $$(".werte>div,.formate article,.einheiten article,.jahre li,.emaille li").forEach(function (el) { el.classList.add("rv"); io.observe(el); });
      }
    }
    $("#toCart").addEventListener("click", function (e) { if (totals().empty) { e.preventDefault(); toast("Der Bestellzettel ist noch leer."); } });
    $("#skipLink").addEventListener("click", function (e) { e.preventDefault(); var m = $("#main"); m.setAttribute("tabindex", "-1"); m.focus(); });
    window.addEventListener("hashchange", route);
    calc(); renderAll(); route();
    setTimeout(function () { $("#qol").classList.remove("swing"); }, 1700);
  }

  function renderDone() {
    var o = state.lastOrder, kv = [], steps = [], title, lead;
    if (o.kind === "muster") { title = "Ihr Musterpaket ist angefragt"; lead = "Je eine Fiber Box Medium und Large mit Deckel gehen an " + o.co + "."; steps = ["Bestätigung per E-Mail an " + o.mail, "Versand in der Regel innerhalb von 5 Werktagen", "Nach dem Test: Kartonset oder Palette direkt hier bestellen"]; kv = [["Vorgang", o.no], ["Kosten", "0 €, Versand inklusive"]]; }
    else if (o.kind === "pilot") { title = "Ihre Pilot-Anfrage ist eingegangen"; lead = "Wir melden uns innerhalb von 48 Stunden (werktags) mit einem Vorschlag für Prüfpunkte und Termin."; steps = ["Rückruf oder E-Mail an " + o.mail, "Gemeinsam Prüfpunkte festlegen", "Eine Palette läuft durch Ihren Prozess"]; kv = [["Vorgang", o.no]]; }
    else {
      var t = o.t, anf = o.kind === "anfrage";
      title = anf ? "Bestellung mit Frachtangebot angefragt" : "Bestellung eingegangen";
      lead = anf ? "Sie erhalten innerhalb von 48 Stunden (werktags) das Frachtangebot. Erst mit Ihrer Bestätigung wird die Bestellung verbindlich." : "Vielen Dank. Die Auftragsbestätigung geht an " + o.mail + ".";
      kv = [["Bestellnummer", o.no], ["Firma", o.co]]; if (o.po) kv.push(["Ihre Bestellnummer", o.po]);
      kv.push(["Inhalt", t.lines.map(function (l) { return l.qty + " × " + l.p.name; }).join(", ")], ["Komplettboxen", int(t.boxes)], ["Summe netto", eur(t.net) + (anf ? " zuzüglich Fracht Palettenware" : "")], ["Zahlung", o.pay === "rechnung" ? "Rechnung, 14 Tage netto nach Bonitätsprüfung" : "Vorkasse per Überweisung"]);
      steps = anf ? ["Frachtangebot per E-Mail innerhalb von 48 Stunden", "Sie bestätigen mit einem Klick", "Versand in der Regel innerhalb von 5 Werktagen, große Mengen nach Termin"] : [o.pay === "rechnung" ? "Bonitätsprüfung, bei Neukunden innerhalb eines Werktags" : "Zahlung per Überweisung laut Auftragsbestätigung", "Versand in der Regel innerhalb von 5 Werktagen", "Sendungsverfolgung per E-Mail, Rechnung als E-Rechnung"];
    }
    $("#doneTitle").textContent = title; $("#doneLead").textContent = lead;
    $("#doneKv").innerHTML = kv.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>"; }).join("");
    $("#doneSteps").innerHTML = steps.map(function (s) { return "<li>" + s + "</li>"; }).join("");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
