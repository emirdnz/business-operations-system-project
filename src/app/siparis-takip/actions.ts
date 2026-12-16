"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { orderStatus } from "@/lib/constants";
import { getCompanySettings } from "@/lib/settings-service";

async function contactLine(): Promise<string> {
  const s = await getCompanySettings(false);
  const ok = (v?: string | null) => {
    const t = String(v ?? "").trim();
    return t && t !== "—" && t !== "-" ? t : "";
  };
  const parts = [ok(s?.email), ok(s?.landline) || ok(s?.phone)].filter(Boolean);
  return parts.length ? `Bize ${parts.join(" ya da ")} üzerinden ulaşabilirsiniz.` : "Bizimle iletişime geçebilirsiniz.";
}

export type ChatReply = { answer: string; orderNo?: string; resolved: boolean };

const ORDER_RE = /(SIP-\d{4}-\d{4})/i;

function fmtDate(d: Date | null) {
  if (!d) return "belirtilmemiş";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" }).format(d);
}

export async function askChatbot(question: string): Promise<ChatReply> {
  if (!(await getSession())) return { answer: "Oturum gerekli.", resolved: false };
  const q = question.trim();
  const lower = q.toLocaleLowerCase("tr");
  let reply: ChatReply = { answer: "", resolved: true };

  const match = q.match(ORDER_RE);
  if (match) {
    const orderNo = match[1].toUpperCase();
    const order = await prisma.order.findUnique({
      where: { orderNo },
      include: { customer: { select: { companyName: true } } },
    });
    if (order) {
      const st = orderStatus(order.status);
      const teslim = order.deliveredDate
        ? `${fmtDate(order.deliveredDate)} tarihinde teslim edildi.`
        : order.dueDate
          ? `Tahmini termin: ${fmtDate(order.dueDate)}.`
          : "Termin tarihi henüz belirlenmedi.";
      reply = {
        orderNo,
        resolved: true,
        answer: `${orderNo} numaralı siparişiniz şu an "${st.label}" durumunda. ${teslim}`,
      };
    } else {
      reply = { orderNo, resolved: false, answer: `${orderNo} numaralı bir sipariş bulunamadı. Lütfen numarayı kontrol edin.` };
    }
  } else if (/(merhaba|selam|iyi g[üu]nler)/.test(lower)) {
    reply.answer = "Merhaba, hoş geldiniz! Sipariş durumunuzu öğrenmek için sipariş numaranızı (örn. SIP-2026-0001) yazabilirsiniz.";
  } else if (/(saat|mesai|a[çc][ıi]k)/.test(lower)) {
    reply.answer = `Çalışma saatlerimizi öğrenmek için: ${await contactLine()}`;
  } else if (/(teklif|fiyat|sipari[şs] ver)/.test(lower)) {
    reply.answer = "Teklif için teknik resminizi web sitemizdeki teklif formundan iletebilirsiniz. Ekibimiz en kısa sürede dönüş yapar.";
  } else if (/(iletişim|telefon|adres|mail|e-posta)/.test(lower)) {
    reply.answer = await contactLine();
  } else {
    reply = {
      resolved: false,
      answer: "Bu konuda otomatik yanıt veremedim. Sipariş numaranızı yazarak durum sorgulayabilir veya bizimle iletişime geçebilirsiniz.",
    };
  }

  return reply;
}
