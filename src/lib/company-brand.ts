export function companyNameOf(s: { companyName?: string | null } | null | undefined): string {
  const t = String(s?.companyName ?? "").trim();
  return t && t !== "—" && t !== "-" ? t : "";
}

export function companyInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toLocaleUpperCase("tr-TR");
}
