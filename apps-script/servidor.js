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
