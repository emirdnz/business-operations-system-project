"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { nextOrderNo } from "@/lib/sequences";

async function nextDemoLeadCustomerCode(): Promise<string> {
  const count = await prisma.customer.count({ where: { isDemo: true, code: { startsWith: "DEMO-LEAD-" } } });
  return `DEMO-LEAD-${String(count + 1).padStart(4, "0")}`;
}

export async function createLead(formData: FormData) {
  if (!(await getSession())) return { ok: false, error: "Oturum gerekli." };
  const companyName = String(formData.get("companyName") ?? "").trim();
  const contactName = String(formData.get("contactName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const projectDesc = String(formData.get("projectDesc") ?? "").trim();
  const quantity = Number(formData.get("quantity") ?? 0) || 0;

  if (!companyName || !projectDesc) {
    return { ok: false, error: "Firma adı ve proje açıklaması zorunludur." };
  }

  let customer = email
    ? await prisma.customer.findFirst({
        where: { email, isDemo: true, deletedAt: null },
      })
    : null;

  if (!customer) {
    customer = await prisma.customer.create({
      data: {
        code: await nextDemoLeadCustomerCode(),
        companyName,
        contactName: contactName || null,
        email: email || null,
        phone: phone || null,
        status: "POTANSIYEL",
        notes: "Web sitesi /upload-model — demo lead (onay bekliyor).",
        isDemo: true,
      },
    });
  }

  const orderNo = await nextOrderNo();
  await prisma.order.create({
    data: {
      orderNo,
      customerId: customer.id,
      status: "ALINDI",
      source: "PORTAL",
      priority: "NORMAL",
      financialStatus: "BEKLIYOR",
      notes: `[ONAY BEKLİYOR — Web Lead]\n${projectDesc}`,
      isDemo: true,
      items: {
        create: [
          {
            description: projectDesc,
            quantity: quantity > 0 ? quantity : 1,
            unitPrice: 0,
          },
        ],
      },
    },
  });

  await prisma.notification.create({
    data: {
      type: "YENI_LEAD",
      title: "Yeni web talebi (demo lead)",
      message: `${companyName} firmasından onay bekleyen aday sipariş (${orderNo}).`,
      channel: "UYGULAMA",
      isDemo: true,
    },
  });

  revalidatePath("/modul/web-entegrasyonu");
  revalidatePath("/modul/siparis");
  revalidatePath("/modul/crm");
  revalidatePath("/");
  return { ok: true, orderNo };
}
