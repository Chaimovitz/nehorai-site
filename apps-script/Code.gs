/* Code.gs — gerado de agenda-core.js + apps-script/servidor.js. Colar inteiro no editor do Apps Script. */
/* agenda-core.js — lógica do agendamento do Nehorai.
   O mesmo arquivo roda em três lugares: no site (para mostrar os horários livres),
   no painel do barbeiro (admin.html) e no Apps Script da planilha (que é quem decide de verdade).
   Datas são texto "AAAA-MM-DD" e horas "HH:MM", sempre no horário de Israel. */
var NHAgenda = (function () {
  "use strict";
  var DAY_MS = 86400000;

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function toMin(hm) {
    if (typeof hm !== "string" || !/^\d{1,2}:\d{2}$/.test(hm)) return NaN;
    var p = hm.split(":"), h = +p[0], m = +p[1];
    if (m > 59 || h > 24 || (h === 24 && m > 0)) return NaN;
    return h * 60 + m;
  }
  function fromMin(m) { return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
  function parseDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return new Date(t).getUTCDate() === +m[3] ? t : null;
  }
  function fmtDate(t) { var x = new Date(t); return x.getUTCFullYear() + "-" + pad(x.getUTCMonth() + 1) + "-" + pad(x.getUTCDate()); }
  function addDays(d, n) { return fmtDate(parseDate(d) + n * DAY_MS); }
  function weekday(d) { return new Date(parseDate(d)).getUTCDay(); }
  function diffDays(a, b) { return Math.round((parseDate(b) - parseDate(a)) / DAY_MS); }
  function clampInt(v, lo, hi, dflt) { var n = Math.round(Number(v)); return isFinite(n) && n >= lo && n <= hi ? n : dflt; }
  function str(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* Configuração vazia = agenda fechada. Nada aqui é dado do Nehorai: ele preenche no painel. */
  function normSettings(s) {
    s = s || {};
    var out = {
      step: clampInt(s.step, 5, 120, 15),
      horizonDays: clampInt(s.horizonDays, 1, 90, 21),
      minNoticeMin: clampInt(s.minNoticeMin, 0, 2880, 60),
      hours: {}, services: [], blocks: []
    };
    for (var d = 0; d < 7; d++) {
      var r = (s.hours && s.hours[d]) || [];
      out.hours[d] = r.filter(function (x) {
        return x && toMin(x[0]) >= 0 && toMin(x[1]) > toMin(x[0]);
      }).map(function (x) { return [fromMin(toMin(x[0])), fromMin(toMin(x[1]))]; })
        .sort(function (a, b) { return toMin(a[0]) - toMin(b[0]); }).slice(0, 3);
    }
    var seen = {};
    (s.services || []).forEach(function (v) {
      if (!v || out.services.length >= 20) return;
      var he = str(v.he, 60), en = str(v.en, 60);
      if (!he && !en) return;
      var id = str(v.id, 24).replace(/[^\w-]/g, "") || ("s" + newId());
      while (seen[id]) id = "s" + newId();
      seen[id] = 1;
      var price = (v.price === "" || v.price == null) ? null : Number(v.price);
      out.services.push({
        id: id, he: he || en, en: en || he,
        minutes: v.minutes == null || v.minutes === "" ? null : clampInt(v.minutes, 5, 480, null),
        price: isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null
      });
    });
    (s.blocks || []).forEach(function (b) {
      if (!b || out.blocks.length >= 300 || !parseDate(b.date)) return;
      var f = toMin(b.from), t = toMin(b.to);
      if (!(f >= 0 && t > f)) return;
      out.blocks.push({ id: str(b.id, 24) || ("b" + newId()), date: b.date, from: fromMin(f), to: fromMin(t), note: str(b.note, 80) });
    });
    out.blocks.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : toMin(a.from) - toMin(b.from); });
    return out;
  }

  function bookable(s) { return s.services.filter(function (v) { return v.minutes > 0; }); }
  function isOpen(s) {
    if (!bookable(s).length) return false;
    for (var d = 0; d < 7; d++) if (s.hours[d] && s.hours[d].length) return true;
    return false;
  }
  function findService(s, id) { for (var i = 0; i < s.services.length; i++) if (s.services[i].id === id) return s.services[i]; return null; }

  /* Horários livres de um dia para um serviço de `minutes` minutos.
     busy = [{date,time,minutes}] só dos agendamentos confirmados. now = {date, min} em Israel. */
  function freeSlots(s, busy, date, minutes, now) {
    if (!parseDate(date) || !(minutes > 0)) return [];
    var dd = diffDays(now.date, date);
    if (dd < 0 || dd >= s.horizonDays) return [];
    var earliest = now.min + s.minNoticeMin - dd * 1440;
    var taken = [];
    busy.forEach(function (b) { if (b.date === date) { var t = toMin(b.time); taken.push([t, t + (+b.minutes || 0)]); } });
    s.blocks.forEach(function (b) { if (b.date === date) taken.push([toMin(b.from), toMin(b.to)]); });
    var out = [], have = {};
    (s.hours[weekday(date)] || []).forEach(function (r) {
      var st = toMin(r[0]), en = toMin(r[1]);
      for (var t = st; t + minutes <= en; t += s.step) {
        if (t < earliest || have[t]) continue;
        var clash = taken.some(function (x) { return t < x[1] && t + minutes > x[0]; });
        if (!clash) { have[t] = 1; out.push(t); }
      }
    });
    return out.sort(function (a, b) { return a - b; }).map(fromMin);
  }

  function overlaps(busy, date, time, minutes, exceptId) {
    var t = toMin(time);
    return busy.some(function (b) {
      if (b.date !== date || (exceptId && b.id === exceptId)) return false;
      var bt = toMin(b.time);
      return t < bt + (+b.minutes || 0) && t + minutes > bt;
    });
  }

  /* Telefone: aceita 05X-XXXXXXX, 972..., +972... e números de outros países com +. */
  function normPhone(p) {
    var raw = String(p || "").trim(), d = raw.replace(/\D/g, "");
    if (/^972\d{8,9}$/.test(d)) d = "0" + d.slice(3);
    if (/^0\d{8,9}$/.test(d)) return d;
    if (raw.charAt(0) === "+" && d.length >= 8 && d.length <= 15) return "+" + d;
    return "";
  }
  function waNumber(p) { var n = normPhone(p); if (!n) return ""; return n.charAt(0) === "+" ? n.slice(1) : "972" + n.slice(1); }

  function confirmed(all) { return all.filter(function (x) { return x.status === "confirmed"; }); }
  function err(code) { return { ok: false, error: code }; }
  function publicSettings(s) {
    return { step: s.step, horizonDays: s.horizonDays, minNoticeMin: s.minNoticeMin, hours: s.hours, services: s.services,
      blocks: s.blocks.map(function (b) { return { date: b.date, from: b.from, to: b.to }; }) };
  }
  function byWhen(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : toMin(a.time) - toMin(b.time); }

  /* O "servidor": a mesma função atende o Apps Script e a demonstração.
     store: now() getSettings() saveSettings(s) listBookings() append(rec) update(id,patch) checkPin(pin) stamp() [notify(rec)] */
  function handle(store, action, b) {
    b = b || {};
    var now = store.now();
    if (action === "public") {
      var ps = store.getSettings(), last = addDays(now.date, ps.horizonDays);
      var busy = confirmed(store.listBookings()).filter(function (x) { return x.date >= now.date && x.date <= last; })
        .map(function (x) { return { date: x.date, time: x.time, minutes: x.minutes }; });
      return { ok: true, open: isOpen(ps), settings: publicSettings(ps), busy: busy, now: now };
    }
    if (action === "book") {
      if (b.website) return { ok: true, booking: {} };            // armadilha para robôs: finge que deu certo
      var s = store.getSettings();
      if (!isOpen(s)) return err("closed");
      var svc = findService(s, b.serviceId);
      if (!svc || !svc.minutes) return err("service");
      var name = str(b.name, 60), phone = normPhone(b.phone);
      if (name.length < 2) return err("name");
      if (!phone) return err("phone");
      var all = store.listBookings();
      // o mesmo pedido enviado de novo (internet caiu na resposta): devolve o horário que já existe, sem duplicar
      var same = confirmed(all).filter(function (x) { return x.phone === phone && x.date === b.date && x.time === b.time && x.serviceId === svc.id; })[0];
      if (same) return { ok: true, booking: { id: same.id, date: same.date, time: same.time, minutes: same.minutes, serviceId: same.serviceId } };
      if (freeSlots(s, confirmed(all), b.date, svc.minutes, now).indexOf(b.time) < 0) return err("taken");
      var mine = confirmed(all).filter(function (x) { return x.phone === phone && x.date >= now.date; }).length;
      if (mine >= 2) return err("limit");
      var rec = { id: newId(), created: store.stamp(), date: b.date, time: b.time, minutes: svc.minutes, serviceId: svc.id,
        service: svc.he, name: name, phone: phone, note: str(b.note, 200), status: "confirmed", lang: b.lang === "en" ? "en" : "he", source: "site" };
      store.append(rec);
      try { if (store.notify) store.notify(rec); } catch (e) { /* o e-mail não pode derrubar o agendamento */ }
      return { ok: true, booking: { id: rec.id, date: rec.date, time: rec.time, minutes: rec.minutes, serviceId: rec.serviceId } };
    }
    if (action.indexOf("admin_") !== 0) return err("bad_action");
    var auth = store.checkPin(b.pin);
    if (auth !== true) return err(auth || "pin");
    if (action === "admin_login") return { ok: true, settings: store.getSettings(), now: now };
    if (action === "admin_list") {
      var from = parseDate(b.from) ? b.from : now.date, to = parseDate(b.to) ? b.to : addDays(from, 30);
      return { ok: true, now: now, bookings: store.listBookings().filter(function (x) { return x.date >= from && x.date <= to; }).sort(byWhen) };
    }
    if (action === "admin_cancel") return store.update(String(b.id || ""), { status: "cancelled" }) ? { ok: true } : err("not_found");
    if (action === "admin_book") {
      var s2 = store.getSettings(), svc2 = findService(s2, b.serviceId);
      var mins = svc2 && svc2.minutes ? svc2.minutes : clampInt(b.minutes, 5, 480, 0);
      var name2 = str(b.name, 60);
      if (!mins) return err("service");
      if (!parseDate(b.date) || !(toMin(b.time) >= 0)) return err("when");
      if (name2.length < 2) return err("name");
      var phone2 = b.phone ? normPhone(b.phone) : "";
      if (b.phone && !phone2) return err("phone");
      if (!b.force && overlaps(confirmed(store.listBookings()), b.date, fromMin(toMin(b.time)), mins)) return err("taken");
      var rec2 = { id: newId(), created: store.stamp(), date: b.date, time: fromMin(toMin(b.time)), minutes: mins, serviceId: svc2 ? svc2.id : "",
        service: svc2 ? svc2.he : str(b.service, 60), name: name2, phone: phone2, note: str(b.note, 200), status: "confirmed", lang: "he", source: "admin" };
      store.append(rec2);
      return { ok: true, booking: rec2 };
    }
    if (action === "admin_settings_save") {
      var ns = normSettings(b.settings);
      store.saveSettings(ns);
      return { ok: true, settings: ns };
    }
    return err("bad_action");
  }

  /* Agora em Israel pelo relógio do aparelho (no site e no painel). */
  function nowIn(tz) {
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz || "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    var g = function (t) { for (var i = 0; i < parts.length; i++) if (parts[i].type === t) return parts[i].value; return "0"; };
    return { date: g("year") + "-" + g("month") + "-" + g("day"), min: (+g("hour") % 24) * 60 + (+g("minute")) };
  }

  return { TZ: "Asia/Jerusalem", toMin: toMin, fromMin: fromMin, parseDate: parseDate, addDays: addDays, weekday: weekday, diffDays: diffDays,
    normSettings: normSettings, isOpen: isOpen, bookable: bookable, findService: findService, freeSlots: freeSlots, overlaps: overlaps,
    normPhone: normPhone, waNumber: waNumber, handle: handle, newId: newId, nowIn: nowIn };
})();

/* ===== Servidor do agendamento (Google Apps Script, ligado à planilha) =====
   Propriedades do script (Configurações do projeto → Propriedades do script):
     ADMIN_PIN     código de entrada do painel (obrigatório; quem cria é o barbeiro)
     NOTIFY_EMAIL  e-mail que recebe um aviso a cada horário marcado (opcional)
   A aba "Bookings" é criada sozinha no primeiro uso. */
var TZ = "Asia/Jerusalem";
var SHEET = "Bookings";
var HEAD = ["id", "created", "date", "time", "minutes", "serviceId", "service", "name", "phone", "note", "status", "lang", "source"];

function props_() { return PropertiesService.getScriptProperties(); }

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight("bold");
    sh.getRange("A:M").setNumberFormat("@");          // tudo como texto: datas, horas e telefones com zero na frente
    sh.setFrozenRows(1);
  }
  return sh;
}

function cell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, "yyyy-MM-dd");
  return String(v == null ? "" : v);
}

var STORE = {
  now: function () {
    var d = new Date();
    return { date: Utilities.formatDate(d, TZ, "yyyy-MM-dd"), min: +Utilities.formatDate(d, TZ, "H") * 60 + +Utilities.formatDate(d, TZ, "m") };
  },
  stamp: function () { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm"); },
  getSettings: function () {
    var raw = props_().getProperty("SETTINGS");
    var s = {};
    try { s = raw ? JSON.parse(raw) : {}; } catch (e) { s = {}; }
    return NHAgenda.normSettings(s);
  },
  saveSettings: function (s) { props_().setProperty("SETTINGS", JSON.stringify(s)); },
  listBookings: function () {
    var sh = sheet_(), n = sh.getLastRow() - 1;
    if (n < 1) return [];
    return sh.getRange(2, 1, n, HEAD.length).getValues().map(function (row) {
      var o = {};
      HEAD.forEach(function (k, i) { o[k] = cell_(row[i]); });
      if (/^\d{1,2}:\d{2}/.test(o.time)) o.time = o.time.slice(0, 5);
      o.minutes = Number(o.minutes) || 0;
      return o;
    }).filter(function (o) { return o.id; });
  },
  append: function (rec) {
    var sh = sheet_(), r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, HEAD.length).setNumberFormat("@").setValues([HEAD.map(function (k) { return cell_(rec[k]); })]);
  },
  update: function (id, patch) {
    var sh = sheet_(), n = sh.getLastRow() - 1;
    if (n < 1 || !id) return false;
    var ids = sh.getRange(2, 1, n, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === id) {
        Object.keys(patch).forEach(function (k) {
          var c = HEAD.indexOf(k);
          if (c >= 0) sh.getRange(i + 2, c + 1).setNumberFormat("@").setValue(cell_(patch[k]));
        });
        return true;
      }
    }
    return false;
  },
  checkPin: function (pin) {
    var real = props_().getProperty("ADMIN_PIN");
    if (!real) return "no_pin";
    var cache = CacheService.getScriptCache(), fails = +(cache.get("pin_fails") || 0);
    if (fails >= 8) return "locked";                    // 8 erros seguidos: painel trava por 15 minutos
    if (String(pin || "") === String(real)) { cache.remove("pin_fails"); return true; }
    cache.put("pin_fails", String(fails + 1), 900);
    return "pin";
  },
  notify: function (rec) {
    var to = props_().getProperty("NOTIFY_EMAIL");
    if (!to) return;
    var dm = rec.date.slice(8, 10) + "/" + rec.date.slice(5, 7);
    MailApp.sendEmail(to, "תור חדש: " + rec.name + " · " + dm + " · " + rec.time,
      "נקבע תור חדש באתר.\n\n" +
      "שם: " + rec.name + "\n" +
      "טלפון: " + rec.phone + "\n" +
      "שירות: " + rec.service + " (" + rec.minutes + " דק׳)\n" +
      "תאריך: " + dm + "/" + rec.date.slice(0, 4) + "\n" +
      "שעה: " + rec.time + "\n" +
      (rec.note ? "הערה: " + rec.note + "\n" : ""));
  }
};

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || "public";
  if (action !== "public") return json_({ ok: false, error: "bad_action" });
  try { return json_(NHAgenda.handle(STORE, "public", {})); } catch (x) { return json_({ ok: false, error: "server" }); }
}

function doPost(e) {
  var b;
  try { b = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (x) { return json_({ ok: false, error: "bad_json" }); }
  var action = String(b.action || "");
  var write = /^(book|admin_book|admin_cancel|admin_settings_save)$/.test(action);
  var lock = null;
  if (write) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return json_({ ok: false, error: "busy" });
  }
  try { return json_(NHAgenda.handle(STORE, action, b)); }
  catch (x) { return json_({ ok: false, error: "server" }); }
  finally {
    if (lock) {
      SpreadsheetApp.flush();   // grava na planilha ANTES de soltar a trava: o próximo pedido já vê este horário ocupado
      lock.releaseLock();
    }
  }
}

/* Rodar uma vez pelo editor (▶ Executar) para autorizar a planilha e o e-mail. */
function autorizar() {
  sheet_();
  MailApp.getRemainingDailyQuota();
  Logger.log("Pronto. Agora: Implantar → Nova implantação → App da Web.");
}
