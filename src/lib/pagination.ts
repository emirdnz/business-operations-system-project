import { z } from "zod";
import type { PaginationParams, PaginatedResult } from "@/types";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export function parsePaginationParams(
  searchParams: { page?: string; limit?: string; q?: string }
): PaginationParams {
  const schema = z.object({
    page: z.coerce.number().int().min(1).catch(1),
    limit: z.coerce.number().int().min(1).max(MAX_LIMIT).catch(DEFAULT_LIMIT),
    q: z.string().optional().transform((s) => s?.trim() || undefined),
  });

  const result = schema.parse({
    page: searchParams.page ?? "1",
    limit: searchParams.limit ?? String(DEFAULT_LIMIT),
    q: searchParams.q,
  });

  return result;
}

export function paginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResult<T> {
  return {
    data,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function prismaSkipTake(params: PaginationParams) {
  return {
    skip: (params.page - 1) * params.limit,
    take: params.limit,
  };
}
