type FaturaTarafBilgisi = {
  type: string;
  customerId?: string | null;
  customer?: unknown;
};

export const MUSTERI_FATURA_TIPLERI = ["SATIS", "IADE", "FASON_TEVKIFAT"];
export const TEDARIKCI_FATURA_TIPLERI = ["ALIS", "IADE", "FASON_TEVKIFAT"];
export const TEDARIKCI_BORC_TIPLERI = ["ALIS", "FASON_TEVKIFAT"];

export function musteriTarafi(inv: FaturaTarafBilgisi): boolean {
  if (inv.type === "SATIS") return true;
  if (inv.type === "ALIS") return false;
  return Boolean(inv.customerId ?? inv.customer);
}

export function cariIsareti(type: string): 1 | -1 {
  return type === "IADE" ? -1 : 1;
}

export function odemeYonu(inv: FaturaTarafBilgisi): "GELIR" | "GIDER" {
  const musteri = musteriTarafi(inv);
  const artirir = cariIsareti(inv.type) === 1;
  return musteri === artirir ? "GELIR" : "GIDER";
}

export function faturaTipEtiketi(inv: FaturaTarafBilgisi): string {
  const musteri = musteriTarafi(inv);
  switch (inv.type) {
    case "SATIS":
      return "Satış";
    case "ALIS":
      return "Alış";
    case "IADE":
      return musteri ? "Satış iadesi" : "Alış iadesi";
    case "FASON_TEVKIFAT":
      return musteri ? "Tevkifatlı satış" : "Tevkifatlı alış";
    default:
      return inv.type;
  }
}
