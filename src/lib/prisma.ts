import { PrismaClient, Prisma } from "@prisma/client";
import { SOFT_DELETE_MODELS } from "@/lib/soft-delete";
import { getAuditActor } from "@/lib/audit-context";
import { capAuditDetails } from "@/lib/audit-policy";

type ExtendedPrisma = ReturnType<typeof buildPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrisma | undefined;
};

function softDeleteModel(model: string): boolean {
  return SOFT_DELETE_MODELS.includes(model as (typeof SOFT_DELETE_MODELS)[number]);
}

type IliskiBilgisi = {
  tip: string;
  whereKabulEder: boolean;
};

const ILISKI_HARITASI: Record<string, Record<string, IliskiBilgisi>> = (() => {
  const harita: Record<string, Record<string, IliskiBilgisi>> = {};
  for (const m of Prisma.dmmf.datamodel.models) {
    const alanlar: Record<string, IliskiBilgisi> = {};
    for (const f of m.fields) {
      if (f.kind === "object") {
        alanlar[f.name] = {
          tip: f.type,
          whereKabulEder: f.isList || !f.isRequired,
        };
      }
    }
    harita[m.name] = alanlar;
  }
  return harita;
})();

function elleBelirtilmis(where: unknown): boolean {
  return !!where && typeof where === "object" && "deletedAt" in (where as object);
}

function iliskileriFiltrele(model: string, dugum: unknown): unknown {
  if (!dugum || typeof dugum !== "object" || Array.isArray(dugum)) return dugum;

  const alanlar = ILISKI_HARITASI[model];
  if (!alanlar) return dugum;

  const kaynak = dugum as Record<string, unknown>;
  const sonuc: Record<string, unknown> = { ...kaynak };

  for (const [ad, deger] of Object.entries(kaynak)) {
    if (ad === "_count") {
      if (deger && typeof deger === "object" && "select" in (deger as object)) {
        sonuc._count = {
          ...(deger as object),
          select: iliskileriFiltrele(model, (deger as { select: unknown }).select),
        };
      }
      continue;
    }

    const iliski = alanlar[ad];
    if (!iliski) continue;

    const hedefModel = iliski.tip;
    const filtreli = softDeleteModel(hedefModel) && iliski.whereKabulEder;

    if (deger === true) {
      if (filtreli) sonuc[ad] = { where: { deletedAt: null } };
      continue;
    }

    if (deger && typeof deger === "object") {
      const alt = deger as Record<string, unknown>;
      const yeniAlt: Record<string, unknown> = { ...alt };

      if (filtreli && !elleBelirtilmis(alt.where)) {
        yeniAlt.where = { ...(alt.where as object | undefined), deletedAt: null };
      }
      if (alt.include) yeniAlt.include = iliskileriFiltrele(hedefModel, alt.include);
      if (alt.select) yeniAlt.select = iliskileriFiltrele(hedefModel, alt.select);

      sonuc[ad] = yeniAlt;
    }
  }

  return sonuc;
}

function withSoftDelete<T extends { where?: Record<string, unknown> }>(model: string, args: T): T {
  const girdi = args as T & { include?: unknown; select?: unknown };
  const cikti: Record<string, unknown> = { ...girdi };

  if (softDeleteModel(model)) {
    cikti.where = { ...args.where, deletedAt: args.where?.deletedAt ?? null };
  }
  if (girdi.include) cikti.include = iliskileriFiltrele(model, girdi.include);
  if (girdi.select) cikti.select = iliskileriFiltrele(model, girdi.select);

  return cikti as T;
}

function deleteAction(data: unknown): "SOFT_DELETE" | "RESTORE" | null {
  if (!data || typeof data !== "object") return null;
  if (!("deletedAt" in data)) return null;
  const v = (data as { deletedAt: unknown }).deletedAt;
  return v === null ? "RESTORE" : "SOFT_DELETE";
}

async function writeAuditLog(
  base: PrismaClient,
  model: string,
  action: "SOFT_DELETE" | "RESTORE",
  ids: string[],
  data: unknown,
) {
  const actor = getAuditActor();
  if (!actor || ids.length === 0) return;
  try {
    await base.auditLog.createMany({
      data: ids.map((resourceId) => ({
        userId: actor.id,
        userName: actor.name ?? null,
        userRole: actor.role,
        action,
        resource: model,
        resourceId,
        details: capAuditDetails({ data }) as never,
        isDemo: actor.isDemo,
      })),
    });
  } catch (err) {
    console.warn(`[audit] ${model}.${action} kaydedilemedi:`, err);
  }
}

async function affectedIds(
  base: PrismaClient,
  model: string,
  where: unknown,
): Promise<string[]> {
  try {
    const delegate = (base as unknown as Record<string, { findMany?: (a: unknown) => Promise<{ id: string }[]> }>)[
      model.charAt(0).toLowerCase() + model.slice(1)
    ];
    if (!delegate?.findMany) return [];
    const rows = await delegate.findMany({ where, select: { id: true } });
    return rows.map((r) => r.id);
  } catch {
    return [];
  }
}

function buildPrismaClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  return base.$extends({
    query: {
      $allModels: {
        async findMany({ model, args, query }) {
          return query(withSoftDelete(model, args));
        },
        async findFirst({ model, args, query }) {
          return query(withSoftDelete(model, args));
        },
        async findUnique({ model, args, query }) {
          return query(withSoftDelete(model, args));
        },
        async count({ model, args, query }) {
          return query(withSoftDelete(model, args));
        },
        async update({ model, args, query }) {
          const action = deleteAction(args.data);
          const result = await query(args);
          if (action) {
            const id = (result as { id?: string } | null)?.id;
            await writeAuditLog(base, model, action, id ? [id] : [], args.data);
          }
          return result;
        },
        async updateMany({ model, args, query }) {
          const action = deleteAction(args.data);
          const ids = action ? await affectedIds(base, model, args.where) : [];
          const result = await query(args);
          if (action) await writeAuditLog(base, model, action, ids, args.data);
          return result;
        },
        async delete({ model, args, query }) {
          const result = await query(args);
          const id = (result as { id?: string } | null)?.id;
          await writeAuditLog(base, model, "SOFT_DELETE", id ? [id] : [], {
            uyari: "HARD_DELETE — fiziksel silme yapıldı",
          });
          return result;
        },
      },
    },
  });
}

function hasCapacityModels(client: ExtendedPrisma | undefined): client is ExtendedPrisma {
  return Boolean(
    client &&
      typeof client.factoryCalendar?.findUnique === "function" &&
      typeof client.shiftTemplate?.findMany === "function",
  );
}

function getPrismaClient(): ExtendedPrisma {
  const cached = globalForPrisma.prisma;
  if (hasCapacityModels(cached)) return cached;

  const client = buildPrismaClient();
  if (!hasCapacityModels(client)) {
    throw new Error(
      "Prisma client güncel değil. Lütfen `npx prisma generate` çalıştırıp dev sunucusunu yeniden başlatın.",
    );
  }

  globalForPrisma.prisma = client;

  return client;
}

export const prisma = new Proxy({} as ExtendedPrisma, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});

export type PrismaClientX = typeof prisma;
