"use client";

import { useTransition } from "react";
import { toggleApproved } from "./actions";

export default function ApproveToggle({
  id,
  approved,
}: {
  id: string;
  approved: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await toggleApproved(id, !approved);
        });
      }}
      className={`rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-50 ${
        approved
          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
          : "bg-amber-100 text-amber-700 hover:bg-amber-200"
      }`}
    >
      {approved ? "Onaylı" : "Onay Bekliyor"}
    </button>
  );
}
