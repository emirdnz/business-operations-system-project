"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";
import { newDraftId } from "@/lib/form-drafts";
import { FORM_DRAFTS, type FormDraft, type FormDraftBody, type FormDraftKind } from "@/lib/form-draft-kinds";

export function useFormDraft({
  kind,
  open,
  setOpen,
  body,
  onRestore,
  page = false,
  enabled = true,
}: {
  kind: FormDraftKind;
  open: boolean;
  setOpen: (v: boolean) => void;
  body: FormDraftBody | null;
  onRestore: (d: FormDraft) => void;
  page?: boolean;
  enabled?: boolean;
}) {
  const { store, param, discard: discardText } = FORM_DRAFTS[kind];
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const draftParam = enabled ? searchParams.get(param) : null;

  const [draftId, setDraftId] = useState<string | null>(null);
  const [info, setInfo] = useState<{ savedAt: string } | null>(null);
  const [warn, setWarn] = useState(false);
  const pendingRef = useRef<FormDraft | null>(null);
  const originRef = useRef("");

  const flush = useCallback(() => {
    const d = pendingRef.current;
    pendingRef.current = null;
    if (!d) return;
    setWarn(store.write(d) !== "ok");
  }, [store]);

  const dropParam = useCallback(() => {
    if (page || !searchParams.get(param)) return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete(param);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [page, searchParams, param, router, pathname]);

  const release = useCallback(() => {
    setDraftId(null);
    setInfo(null);
    setWarn(false);
    originRef.current = "";
  }, []);

  const bodyJson = body ? JSON.stringify(body) : "";

  useEffect(() => {
    if (!enabled || !open || !draftId) return;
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
      ...(JSON.parse(bodyJson) as FormDraftBody),
    };
    const t = window.setTimeout(flush, 300);
    return () => window.clearTimeout(t);
  }, [enabled, open, draftId, bodyJson, flush, store]);

  useEffect(() => {
    if (!draftParam) return;
    const d = store.read(draftParam);
    if (!d) {
      showToast("Yarım kayıt bulunamadı — silinmiş ya da başka bilgisayarda olabilir.", "error");
      dropParam();
      if (page) setDraftId(newDraftId());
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
    if (page && enabled && !draftParam) setDraftId(newDraftId());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const startNew = useCallback(() => {
    if (!enabled) return;
    originRef.current = "";
    setInfo(null);
    setWarn(false);
    setDraftId(newDraftId());
  }, [enabled]);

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
