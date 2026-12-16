export function isMachineRunning(status: string): boolean {
  return status === "AKTIF" || status === "CALISIYOR";
}

export function isMachineDown(status: string): boolean {
  return status === "ARIZALI" || status === "BEKLEMEDE" || status === "BAKIMDA";
}

export function isMachineIdle(status: string): boolean {
  return status === "PASIF" || status === "BEKLEMEDE";
}

export const RUNNING_MACHINE_STATUSES = ["AKTIF", "CALISIYOR"] as const;
export const DOWN_MACHINE_STATUSES = ["ARIZALI", "BEKLEMEDE", "BAKIMDA"] as const;

export const ACTIVE_WORKORDER_STATUSES = ["BEKLIYOR", "URETIMDE"] as const;

export const CLOSED_ORDER_STATUSES = ["IPTAL", "TESLIM"] as const;
