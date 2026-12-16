"use client";

import { useCallback } from "react";
import OrderHistoryModal from "../siparis/OrderHistoryModal";
import { getCariHistory } from "./actions";

export default function CariHistoryButton({
  kind,
  id,
  name,
}: {
  kind: "customer" | "supplier";
  id: string;
  name: string;
}) {
  const load = useCallback(() => getCariHistory(kind, id), [kind, id]);
  return (
    <OrderHistoryModal
      historyJson={[]}
      orderNo={name}
      title={kind === "customer" ? "Cari Geçmişi" : "Tedarikçi Geçmişi"}
      loadHistory={load}
    />
  );
}
