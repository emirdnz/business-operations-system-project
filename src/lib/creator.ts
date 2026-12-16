export function creatorLabel(session: { fullName: string; role: string } | null | undefined): string | null {
  return session ? `${session.fullName} (${session.role})` : null;
}

export function creatorDisplayName(label: string | null | undefined): string | null {
  return label ? label.split(" (")[0] : null;
}
