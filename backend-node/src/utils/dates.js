/** Conversions entre ISO 8601 (JS / JSON renvoyé au frontend) et DATETIME MySQL (UTC, sans fuseau). */

function nowIso() {
  return new Date().toISOString();
}

function isoToMysql(iso) {
  // "2026-11-28T10:20:30.123Z" -> "2026-11-28 10:20:30"
  return new Date(iso).toISOString().slice(0, 19).replace('T', ' ');
}

function mysqlToIso(value) {
  if (!value) return value;
  if (value instanceof Date) return value.toISOString();
  // "2026-11-28 10:20:30" -> "2026-11-28T10:20:30.000Z"
  return `${String(value).replace(' ', 'T')}.000Z`;
}

function addHoursIso(iso, hours) {
  const d = new Date(iso);
  d.setUTCHours(d.getUTCHours() + hours);
  return d.toISOString();
}

module.exports = { nowIso, isoToMysql, mysqlToIso, addHoursIso };
