import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/role-flags";
import { validatePhone, normalizePhone } from "@/lib/phone";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (!canEdit(session.role, "crm")) {
    return NextResponse.json({ error: "Cariye yetkili ekleme izniniz yok." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { customerId, supplierId, name, title, phone, email, isDefault } = body;

    if (!name || (!customerId && !supplierId)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const phoneErr = validatePhone(phone);
    if (phoneErr) return NextResponse.json({ error: phoneErr }, { status: 400 });

    if (isDefault) {
      if (customerId) {
        await prisma.customerContact.updateMany({
          where: { customerId },
          data: { isDefault: false }
        });
      } else if (supplierId) {
        await prisma.customerContact.updateMany({
          where: { supplierId },
          data: { isDefault: false }
        });
      }
    }

    const contact = await prisma.customerContact.create({
      data: {
        customerId,
        supplierId,
        name,
        title,
        phone: normalizePhone(phone) ?? null,
        email,
        isDefault
      }
    });

    return NextResponse.json(contact);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
