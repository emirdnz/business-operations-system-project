export const TR_SAAT_FARKI = 3;

export function gunBasiUtc(tarih: Date | string, ekleGun = 0): Date {
  const d = typeof tarih === "string" ? new Date(tarih) : tarih;
  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + ekleGun,
      -TR_SAAT_FARKI,
      0,
      0,
      0,
    ),
  );
}

export function gunAraligi(
  from?: string | null,
  to?: string | null,
): { gte?: Date; lt?: Date } | undefined {
  const aralik: { gte?: Date; lt?: Date } = {};
  if (from) aralik.gte = gunBasiUtc(from);
  if (to) aralik.lt = gunBasiUtc(to, 1);
  return aralik.gte || aralik.lt ? aralik : undefined;
}
