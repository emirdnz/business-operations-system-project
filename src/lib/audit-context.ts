import { AsyncLocalStorage } from "node:async_hooks";

export type AuditActor = {
  id: string;
  name?: string | null;
  role: string;
  isDemo: boolean;
};

const storage = new AsyncLocalStorage<AuditActor>();

export function runWithAuditActor<T>(actor: AuditActor, fn: () => T): T {
  return storage.run(actor, fn);
}

export function setAuditActor(actor: AuditActor): void {
  storage.enterWith(actor);
}

export function getAuditActor(): AuditActor | undefined {
  return storage.getStore();
}
