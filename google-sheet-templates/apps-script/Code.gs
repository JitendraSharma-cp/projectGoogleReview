/**
 * CreatPix Feedback Engine: Google Sheets two-way sync (Apps Script web app).
 *
 * SETUP
 * 1. Paste your WEBHOOK_SECRET value (the same one you put in the app's env vars)
 *    between the quotes below. Use a long random string. Do NOT share this file
 *    publicly after pasting the secret.
 * 2. Set APP_URL to your DEPLOYED app (Apps Script cannot reach localhost).
 * 3. Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 * 4. Copy the /exec URL into GOOGLE_SHEETS_WEBAPP_URL.
 * 5. Run installTrigger() ONCE from the editor (select it in the function
 *    dropdown > Run) and approve the permissions. This makes edits you type into
 *    the sheet (for example Invoice_Status = Paid) reach the app.
 * 6. After ANY edit to this file: Deploy > Manage deployments > pencil icon >
 *    Version: New version > Deploy. (Saving alone does not update the live URL.)
 *
 * Apps Script cannot read custom HTTP headers, so the secret travels inside the
 * JSON body as {"secret": "..."} in both directions.
 *
 * WhatsApp_Opt_In (column H): type Yes only for clients who agreed to receive WhatsApp
 * messages. The app sends nothing to a client unless this is Yes.
 */
var SHARED_SECRET = "PASTE_YOUR_WEBHOOK_SECRET_HERE"; // <-- paste WEBHOOK_SECRET here
var APP_URL = "https://your-app.vercel.app"; // <-- your deployed app, no trailing slash

var CLIENT_SHEET = "1_Client_Deliveries";
var ESCALATION_SHEET = "2_Private_Escalations";
var STATS_SHEET = "3_Daily_Stats"; // created automatically
var MAX_ROWS = 500;

var CLIENT_HEADERS = [
  "Project_ID", "Client_Name", "WhatsApp_Number", "Service_Delivered",
  "Invoice_Status", "Feedback_Link", "Status_Updated_At", "WhatsApp_Opt_In",
  "Google_Opened_At", "Private_Opened_At"
];
var ESCALATION_HEADERS = [
  "Timestamp", "Project_ID", "Client_Name", "WhatsApp_Number", "Issue_Chips",
  "Note", "AI_Summary", "Urgency", "Suggested_Reply", "Founder_Alert_Sent"
];
var STATS_HEADERS = ["Date", "Messages_Sent", "Google_Opened", "Review_Total"];

function doGet() {
  // Health check only. Never returns sheet data.
  return json_({ ok: true, service: "creatpix-feedback-engine" });
}

// ---------------------------------------------------------------------------
// App -> Sheet (and Sheet -> App reads): web app endpoint
// ---------------------------------------------------------------------------
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    if (!SHARED_SECRET || SHARED_SECRET.indexOf("PASTE_") === 0) {
      return json_({ ok: false, error: "Secret not configured in Code.gs" });
    }
    if (body.secret !== SHARED_SECRET) {
      return json_({ ok: false, error: "Unauthorized" });
    }

    lock.waitLock(20000);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    switch (body.action) {
      case "upsert_client":
        upsertClient_(getSheet_(ss, CLIENT_SHEET, CLIENT_HEADERS), body.row || {});
        return json_({ ok: true });
      case "upsert_clients":
        var sheet = getSheet_(ss, CLIENT_SHEET, CLIENT_HEADERS);
        (body.rows || []).slice(0, 100).forEach(function (r) { upsertClient_(sheet, r); });
        return json_({ ok: true });
      case "append_escalation":
        appendRow_(getSheet_(ss, ESCALATION_SHEET, ESCALATION_HEADERS), ESCALATION_HEADERS, body.row || {});
        return json_({ ok: true });
      case "append_escalations":
        var esc = getSheet_(ss, ESCALATION_SHEET, ESCALATION_HEADERS);
        (body.rows || []).slice(0, 100).forEach(function (r) { appendRow_(esc, ESCALATION_HEADERS, r); });
        return json_({ ok: true });
      case "reset_sheets":
        resetSheet_(getSheet_(ss, CLIENT_SHEET, CLIENT_HEADERS), CLIENT_HEADERS.length);
        resetSheet_(getSheet_(ss, ESCALATION_SHEET, ESCALATION_HEADERS), ESCALATION_HEADERS.length);
        var fresh = getSheet_(ss, CLIENT_SHEET, CLIENT_HEADERS);
        (body.rows || []).slice(0, 100).forEach(function (r) { upsertClient_(fresh, r); });
        return json_({ ok: true });
      case "list_clients":
        return json_({ ok: true, rows: readRows_(getSheet_(ss, CLIENT_SHEET, CLIENT_HEADERS), CLIENT_HEADERS) });
      case "list_escalations":
        return json_({ ok: true, rows: readRows_(getSheet_(ss, ESCALATION_SHEET, ESCALATION_HEADERS), ESCALATION_HEADERS) });
      case "bump_stat":
        if (body.field !== "Messages_Sent" && body.field !== "Google_Opened") {
          return json_({ ok: false, error: "Unknown field" });
        }
        writeStat_(getSheet_(ss, STATS_SHEET, STATS_HEADERS), body.date, body.field, function (old) { return old + 1; });
        return json_({ ok: true });
      case "set_review_total":
        writeStat_(getSheet_(ss, STATS_SHEET, STATS_HEADERS), body.date, "Review_Total", function () { return Number(body.total); });
        return json_({ ok: true });
      case "list_stats":
        return json_({ ok: true, rows: readRows_(getSheet_(ss, STATS_SHEET, STATS_HEADERS), STATS_HEADERS) });
      default:
        return json_({ ok: false, error: "Unknown action" });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

// ---------------------------------------------------------------------------
// Sheet -> App: installable edit trigger
// ---------------------------------------------------------------------------

/** Run this ONCE from the editor. Safe to re-run (it replaces the old trigger). */
function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "onSheetEdit") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("onSheetEdit").forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
}

/**
 * Fires when a person edits the sheet. Rows in 1_Client_Deliveries are sent to
 * the app. Edits made by the app itself (setValues) do not fire this trigger,
 * so there is no loop.
 */
function onSheetEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== CLIENT_SHEET) return;

  var first = Math.max(e.range.getRow(), 2);
  var last = Math.min(e.range.getLastRow(), first + 49);
  if (last < first) return;

  var lock = LockService.getScriptLock();
  var rows = [];
  var changed = [];
  // Hold the lock only while touching the sheet. The app calls doPost() while we
  // wait for its answer, so the lock must be free by then.
  lock.waitLock(20000);
  try {
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    var col = {};
    headers.forEach(function (h, i) { col[h] = i + 1; });
    if (!col.Project_ID || !col.Client_Name) return;

    for (var r = first; r <= last; r++) {
      var values = sheet.getRange(r, 1, 1, headers.length).getValues()[0];
      var obj = {};
      headers.forEach(function (h, i) { obj[h] = cellText_(values[i]); });
      if (!obj.Client_Name) continue;

      if (!obj.Project_ID) {
        obj.Project_ID = nextProjectId_(sheet, col.Project_ID);
        sheet.getRange(r, col.Project_ID).setNumberFormat("@").setValue(obj.Project_ID);
      }
      if (!obj.Invoice_Status && col.Invoice_Status) {
        obj.Invoice_Status = "Pending";
        sheet.getRange(r, col.Invoice_Status).setValue("Pending");
      }
      if (col.Status_Updated_At && e.range.getColumn() !== col.Status_Updated_At) {
        obj.Status_Updated_At = new Date().toISOString();
        sheet.getRange(r, col.Status_Updated_At).setNumberFormat("@").setValue(obj.Status_Updated_At);
      }
      rows.push(obj);
    }
    for (var c = e.range.getColumn(); c <= e.range.getLastColumn(); c++) {
      if (headers[c - 1]) changed.push(headers[c - 1]);
    }
  } finally {
    lock.releaseLock();
  }

  rows.forEach(function (obj) {
    try {
      var res = UrlFetchApp.fetch(APP_URL.replace(/\/+$/, "") + "/api/sheet-hook", {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify({ secret: SHARED_SECRET, changed: changed, row: obj }),
        muteHttpExceptions: true
      });
      console.log(obj.Project_ID + " -> HTTP " + res.getResponseCode() + " " + res.getContentText().slice(0, 200));
    } catch (err) {
      console.error("Could not reach app: " + err);
    }
  });
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
function getSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else {
    // Older sheets: fill in any header that is still empty (for example the new WhatsApp_Opt_In column).
    var have = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    for (var i = 0; i < headers.length; i++) {
      if (String(have[i]).trim() === "") sheet.getRange(1, i + 1).setValue(headers[i]);
    }
  }
  return sheet;
}

// Prevent spreadsheet formula injection from user-provided text.
function safe_(v) {
  var s = v === null || v === undefined ? "" : String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function cellText_(v) {
  if (v === null || v === undefined) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") return v.toISOString();
  return String(v).trim();
}

function toRow_(headers, row) {
  return headers.map(function (h) { return safe_(row[h]); });
}

function appendRow_(sheet, headers, row) {
  var values = toRow_(headers, row);
  var next = sheet.getLastRow() + 1;
  var range = sheet.getRange(next, 1, 1, headers.length);
  range.setNumberFormat("@"); // keep phone numbers and timestamps as plain text
  range.setValues([values]);
}

function upsertClient_(sheet, row) {
  var id = String(row.Project_ID || "");
  if (!id) throw new Error("Project_ID required");
  var values = toRow_(CLIENT_HEADERS, row);
  var last = sheet.getLastRow();
  var target = 0;
  if (last > 1) {
    var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === id) { target = i + 2; break; }
    }
  }
  if (!target) target = last + 1;
  var range = sheet.getRange(target, 1, 1, CLIENT_HEADERS.length);
  range.setNumberFormat("@");
  range.setValues([values]);
}

// One row per day. Finds (or adds) the row for the date and updates one column.
function writeStat_(sheet, date, field, update) {
  date = String(date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Bad date");
  var last = sheet.getLastRow();
  var target = 0;
  if (last > 1) {
    var dates = sheet.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < dates.length; i++) {
      if (cellText_(dates[i][0]) === date) { target = i + 2; break; }
    }
  }
  if (!target) {
    target = last + 1;
    sheet.getRange(target, 1).setNumberFormat("@").setValue(date);
  }
  var cell = sheet.getRange(target, STATS_HEADERS.indexOf(field) + 1);
  cell.setValue(update(Number(cell.getValue()) || 0));
}

// Removes every data row below the header (keeps the header and formatting of row 1).
function resetSheet_(sheet, width) {
  var last = sheet.getLastRow();
  if (last > 1) sheet.getRange(2, 1, last - 1, Math.max(width, sheet.getLastColumn())).clearContent();
}

function readRows_(sheet, headers) {
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var count = Math.min(last - 1, MAX_ROWS);
  var data = sheet.getRange(2, 1, count, headers.length).getValues();
  return data
    .map(function (vals) {
      var o = {};
      headers.forEach(function (h, i) { o[h] = cellText_(vals[i]); });
      return o;
    })
    .filter(function (o) { return o[headers[0]] || o[headers[1]]; });
}

function nextProjectId_(sheet, idCol) {
  var max = 207; // app seed data uses CPX-204..207
  var last = sheet.getLastRow();
  if (last > 1) {
    sheet.getRange(2, idCol, last - 1, 1).getValues().forEach(function (r) {
      var m = /^CPX-(\d+)$/.exec(String(r[0]).trim());
      if (m) max = Math.max(max, Number(m[1]));
    });
  }
  return "CPX-" + (max + 1);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
