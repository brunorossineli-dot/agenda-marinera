/**
 * Agenda Marinera — puente entre el Google Sheet y la app.
 * GET  → devuelve todas las pestañas del Sheet (tal como se ven) en JSON.
 * POST → escribe cambios hechos desde la app (protegido con PIN).
 *
 * Cambia el PIN aquí abajo (solo números). Quien no tenga el PIN solo puede ver.
 */
var EDIT_PIN = "2026";
var SHEET_ID = "1vt6heSolHtKuq5FWg84Zg_gS3U-Ozmm2M4LvZsCrw50";

function book_() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID);
}

function snapshot_() {
  var tabs = {};
  book_().getSheets().forEach(function (sh) {
    tabs[sh.getName()] = sh.getDataRange().getDisplayValues();
  });
  return { updated: new Date().toISOString(), tabs: tabs };
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_(snapshot_());
}

/**
 * Cuerpo esperado: {pin, action:"check"} o
 * {pin, action:"set", tab, insertBefore?, cells:[{r, c, v, old?}]}  (r y c empiezan en 1)
 * Si "old" viene, se verifica que la celda siga igual antes de escribir (evita pisar cambios).
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (String(b.pin || "") !== String(EDIT_PIN)) return json_({ ok: false, error: "pin" });
    if (b.action === "check") return json_({ ok: true });
    if (b.action !== "set") return json_({ ok: false, error: "action" });

    var sh = book_().getSheetByName(b.tab);
    if (!sh) return json_({ ok: false, error: "tab" });
    var cells = b.cells || [];

    if (b.insertBefore) sh.insertRowBefore(Number(b.insertBefore));

    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      if (c.old === undefined || c.old === null) continue;
      var cur = sh.getRange(c.r, c.c).getDisplayValue();
      if (String(cur).trim() !== String(c.old).trim()) {
        return json_({ ok: false, error: "conflict", r: c.r, c: c.c, cur: cur });
      }
    }
    cells.forEach(function (c) {
      var rg = sh.getRange(c.r, c.c);
      rg.setNumberFormat("@");
      rg.setValue(c.v == null ? "" : String(c.v));
    });
    SpreadsheetApp.flush();
    var out = snapshot_();
    out.ok = true;
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: "server", msg: String(err) });
  } finally {
    lock.releaseLock();
  }
}
