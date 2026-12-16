"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";
import { newDraftId } from "@/lib/form-drafts";
import { CRM_DRAFTS, type CrmDraft, type CrmDraftBody, type CrmKind } from "./crm-drafts";

export function useCrmDraft({
  kind,
  open,
  setOpen,
  body,
  onRestore,
}: {
  kind: CrmKind;
  open: boolean;
  setOpen: (v: boolean) => void;
  body: CrmDraftBody | null;
  onRestore: (d: CrmDraft) => void;
}) {
  const { store, param, discard: discardText } = CRM_DRAFTS[kind];
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const draftParam = searchParams.get(param);

  const [draftId, setDraftId] = useState<string | null>(null);
  const [info, setInfo] = useState<{ savedAt: string } | null>(null);
  const [warn, setWarn] = useState(false);
  const pendingRef = useRef<CrmDraft | null>(null);
  const originRef = useRef("");

  const flush = useCallback(() => {
    const d = pendingRef.current;
    pendingRef.current = null;
    if (!d) return;
    setWarn(store.write(d) !== "ok");
  }, [store]);

  const dropParam = useCallback(() => {
    if (!searchParams.get(param)) return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete(param);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [searchParams, param, router, pathname]);

  const release = useCallback(() => {
    setDraftId(null);
    setInfo(null);
    setWarn(false);
    originRef.current = "";
  }, []);

  const bodyJson = body ? JSON.stringify(body) : "";

  useEffect(() => {
    if (!open || !draftId) return;
    if (!bodyJson) {
      pendingRef.current = null;
      store.remove(draftId);
      return;
    }
    const now = new Date().toISOString();
    if (!originRef.current) originRef.current = now;
    pendingRef.current = {
      id: draftId,
      savedAt: now,
      createdAt: originRef.current,
      ...(JSON.parse(bodyJson) as CrmDraftBody),
    };
    const t = window.setTimeout(flush, 300);
    return () => window.clearTimeout(t);
  }, [open, draftId, bodyJson, flush, store]);

  useEffect(() => {
    if (!draftParam) return;
    const d = store.read(draftParam);
    if (!d) {
      showToast("Yarım kayıt bulunamadı — silinmiş ya da başka bilgisayarda olabilir.", "error");
      dropParam();
      return;
    }
    onRestore(d);
    originRef.current = d.createdAt || d.savedAt;
    setDraftId(d.id);
    setInfo({ savedAt: d.savedAt });
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftParam]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const startNew = useCallback(() => {
    originRef.current = "";
    setInfo(null);
    setWarn(false);
    setDraftId(newDraftId());
  }, []);

  const close = useCallback(() => {
    flush();
    release();
    dropParam();
  }, [flush, release, dropParam]);

  const clear = useCallback(() => {
    pendingRef.current = null;
    if (draftId) store.remove(draftId);
    release();
    dropParam();
  }, [draftId, store, release, dropParam]);

  const discard = useCallback(async () => {
    const ok = await confirm({ ...discardText, tone: "danger" });
    if (!ok) return false;
    clear();
    return true;
  }, [confirm, discardText, clear]);

  return { info, warn, startNew, close, clear, discard };
}
