/**
 * CreatPix Feedback Engine: Google Sheets receiver (Apps Script web app).
 *
 * SETUP
 * 1. Paste your WEBHOOK_SECRET value (the same one you put in the app's env vars)
 *    between the quotes below. Use a long random string. Do NOT share this file
 *    publicly after pasting the secret.
 * 2. Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 * 3. Copy the /exec URL into GOOGLE_SHEETS_WEBAPP_URL.
 * 4. After ANY edit to this file: Deploy > Manage deployments > pencil icon >
 *    Version: New version > Deploy. (Saving alone does not update the live URL.)
 *
 * Apps Script cannot read custom HTTP headers, so the app sends the secret
 * inside the JSON body as {"secret": "..."}.
 */
var SHARED_SECRET = "PASTE_YOUR_WEBHOOK_SECRET_HERE"; // <-- paste WEBHOOK_SECRET here

var CLIENT_SHEET = "1_Client_Deliveries";
var ESCALATION_SHEET = "2_Private_Escalations";

var CLIENT_HEADERS = [
  "Project_ID", "Client_Name", "WhatsApp_Number", "Service_Delivered",
  "Invoice_Status", "Feedback_Link", "Status_Updated_At"
];
var ESCALATION_HEADERS = [
  "Timestamp", "Project_ID", "Client_Name", "WhatsApp_Number", "Issue_Chips",
  "Note", "AI_Summary", "Urgency", "Suggested_Reply", "Founder_Alert_Sent"
];

function doGet() {
  // Health check only. Never returns sheet data.
  return json_({ ok: true, service: "creatpix-feedback-engine" });
}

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

    if (body.action === "upsert_client") {
      upsertClient_(getSheet_(ss, CLIENT_SHEET, CLIENT_HEADERS), body.row || {});
      return json_({ ok: true });
    }
    if (body.action === "append_escalation") {
      appendRow_(getSheet_(ss, ESCALATION_SHEET, ESCALATION_HEADERS), ESCALATION_HEADERS, body.row || {});
      return json_({ ok: true });
    }
    return json_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function getSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Prevent spreadsheet formula injection from user-provided text.
function safe_(v) {
  var s = v === null || v === undefined ? "" : String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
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
      if (String(ids[i][0]) === id) { target = i + 2; break; }
    }
  }
  if (!target) target = last + 1;
  var range = sheet.getRange(target, 1, 1, CLIENT_HEADERS.length);
  range.setNumberFormat("@");
  range.setValues([values]);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
