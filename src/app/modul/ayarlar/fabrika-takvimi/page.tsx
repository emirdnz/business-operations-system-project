import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import FactoryCalendarForm from "./FactoryCalendarForm";
import ShiftTemplatesPanel from "./ShiftTemplatesPanel";
import CalendarExceptionsPanel from "./CalendarExceptionsPanel";

export const dynamic = "force-dynamic";

export default async function FabrikaTakvimiPage() {
  await requirePageAccess(["ADMIN"]);

  const [calendar, templates, schedules, exceptions] = await Promise.all([
    prisma.factoryCalendar.findUnique({ where: { id: "default" } }),
    prisma.shiftTemplate.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: { breaks: true },
    }),
    prisma.shiftSchedule.findMany(),
    prisma.calendarException.findMany({ orderBy: { date: "asc" } }),
  ]);

  const cal = calendar ?? {
    timezone: "Europe/Istanbul",
    saturdayWorking: false,
    sundayWorking: false,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/modul/ayarlar"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Ayarlara Dön
      </Link>

      <header className="mb-8 flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-zinc-100 shadow-sm dark:shadow-none">
          <CalendarDays className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Fabrika Takvimi & Vardiya Ayarları
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Vardiya şablonları, haftalık çalışma planı, tatiller ve kapasite motoru kuralları.
          </p>
        </div>
      </header>

      <div className="space-y-8">
        <FactoryCalendarForm calendar={cal} />
        <ShiftTemplatesPanel templates={templates} schedules={schedules} />
        <CalendarExceptionsPanel exceptions={exceptions} />
      </div>
    </div>
  );
}
