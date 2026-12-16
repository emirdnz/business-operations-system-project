export function bankNameUpper<T extends string | null | undefined>(value: T): T {
  return (typeof value === "string" ? value.toLocaleUpperCase("tr-TR") : value) as T;
}

export function bankCodeUpper<T extends string | null | undefined>(value: T): T {
  return (typeof value === "string" ? value.toUpperCase() : value) as T;
}
