/* agenda-demo.js — modo demonstração (?demo=1). Só é carregado quando a planilha ainda não está ligada.
   Usa a mesma lógica do servidor, mas guarda tudo no navegador (localStorage).
   Horários, durações e clientes daqui são EXEMPLOS para testar o fluxo: não são dados do Nehorai. */
var NHDemo = (function () {
  "use strict";
  var KEY = "nh-demo-v1";
  var A = NHAgenda;

  function sample(services) {
    var mins = [30, 45, 20, 30];
    return A.normSettings({
      step: 15, horizonDays: 21, minNoticeMin: 60,
      hours: { 0: [["10:00", "20:00"]], 1: [["10:00", "20:00"]], 2: [["10:00", "20:00"]], 3: [["10:00", "20:00"]], 4: [["10:00", "21:00"]], 5: [["09:00", "14:00"]], 6: [] },
      services: (services || []).map(function (s, i) { return { id: "s" + (i + 1), he: s.he, en: s.en, minutes: mins[i % mins.length], price: null }; })
    });
  }
  function seed(now) {
    var d1 = A.addDays(now.date, 1), d2 = A.addDays(now.date, 2);
    var rows = [
      [d1, "10:30", 30, "s1", "תספורת", "לקוח לדוגמה 1", "0500000001"],
      [d1, "12:00", 45, "s2", "תספורת + זקן", "לקוח לדוגמה 2", "0500000002"],
      [d1, "17:15", 30, "s1", "תספורת", "לקוח לדוגמה 3", "0500000003"],
      [d2, "11:00", 20, "s3", "עיצוב זקן", "לקוח לדוגמה 4", "0500000004"]
    ];
    return rows.map(function (r) {
      return { id: A.newId(), created: now.date + " 09:00", date: r[0], time: r[1], minutes: r[2], serviceId: r[3], service: r[4], name: r[5], phone: r[6], note: "", status: "confirmed", lang: "he", source: "demo" };
    });
  }

  var services0 = [                                  // os mesmos nomes genéricos do site (CONFIG.services)
    { he: "תספורת", en: "Haircut" }, { he: "תספורת + זקן", en: "Haircut + beard" },
    { he: "עיצוב זקן", en: "Beard trim" }, { he: "תספורת ילדים", en: "Kids' haircut" }
  ];
  function load() {
    var db = null;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.settings) {
      db = { settings: sample(services0), bookings: seed(A.nowIn(A.TZ)) };
      save(db);
    }
    return db;
  }
  function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }

  var store = {
    now: function () { return A.nowIn(A.TZ); },
    stamp: function () { var n = A.nowIn(A.TZ); return n.date + " " + A.fromMin(n.min); },
    getSettings: function () { return A.normSettings(load().settings); },
    saveSettings: function (s) { var db = load(); db.settings = s; save(db); },
    listBookings: function () { return load().bookings.slice(); },
    append: function (rec) { var db = load(); db.bookings.push(rec); save(db); },
    update: function (id, patch) {
      var db = load(), hit = false;
      db.bookings.forEach(function (b) { if (b.id === id) { Object.keys(patch).forEach(function (k) { b[k] = patch[k]; }); hit = true; } });
      save(db); return hit;
    },
    checkPin: function () { return true; }   // na demonstração qualquer código entra
  };

  return {
    init: function (services) { if (services && services.length) services0 = services; },
    call: function (action, body) {
      return new Promise(function (res) {
        setTimeout(function () { res(A.handle(store, action, JSON.parse(JSON.stringify(body || {})))); }, 250);
      });
    },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
})();
