export type ActionResult<T = void> = 
  | { ok: true; data?: T }
  | { ok: false; error: string };

export interface PaginationParams {
  page: number;
  limit: number;
  q?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HistoryEntry {
  userName: string;
  userRole: string;
  action: string;
  date: string;
}

export interface SelectOption {
  id: string;
  label: string;
}
