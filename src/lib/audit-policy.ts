export const AUDIT_RETENTION_MONTHS = 24;

export const AUDIT_DETAILS_MAX_BYTES = 8 * 1024;

export function capAuditDetails(value: unknown): unknown {
  let json: string;
  try {
    json = JSON.stringify(value);
  } catch {
    return { kirpildi: true, sebep: "JSON'a çevrilemedi" };
  }
  if (json === undefined) return null;

  const bytes = Buffer.byteLength(json, "utf8");
  if (bytes <= AUDIT_DETAILS_MAX_BYTES) return JSON.parse(json);

  return {
    kirpildi: true,
    sebep: `Anlık görüntü ${bytes} bayt — sınır ${AUDIT_DETAILS_MAX_BYTES} bayt`,
    onizleme: json.slice(0, 500),
  };
}

export function auditArchiveCutoff(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setMonth(d.getMonth() - AUDIT_RETENTION_MONTHS);
  return d;
}
