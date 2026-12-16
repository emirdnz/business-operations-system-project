"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { DEFAULT_NOTE_TAGS, uniqueNoteTags } from "@/lib/note-tags";

const RECENT = 300;

export async function getNoteTagSuggestions(): Promise<string[]> {
  const session = await getSession();
  if (!session) return [];
  const { isDemo } = demoFilter(session);
  const where = { isDemo, deletedAt: null, noteTags: { isEmpty: false } };
  const [quotes, orders] = await Promise.all([
    prisma.quote.findMany({ where, select: { noteTags: true }, orderBy: { createdAt: "desc" }, take: RECENT }),
    prisma.order.findMany({ where, select: { noteTags: true }, orderBy: { createdAt: "desc" }, take: RECENT }),
  ]);
  const count = new Map<string, { tag: string; n: number }>();
  for (const row of [...quotes, ...orders]) {
    for (const tag of uniqueNoteTags(row.noteTags)) {
      const key = tag.toLocaleLowerCase("tr-TR");
      const cur = count.get(key);
      if (cur) cur.n++;
      else count.set(key, { tag, n: 1 });
    }
  }
  const used = [...count.values()].sort((a, b) => b.n - a.n).map((x) => x.tag);
  return uniqueNoteTags([...DEFAULT_NOTE_TAGS, ...used]);
}
