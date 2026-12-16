export function orderPartyName(order: {
  partyType?: string;
  customer?: { companyName: string } | null;
  supplier?: { companyName: string } | null;
}): string {
  if (order.partyType === "TEDARIKCI") return order.supplier?.companyName ?? "—";
  return order.customer?.companyName ?? order.supplier?.companyName ?? "—";
}
