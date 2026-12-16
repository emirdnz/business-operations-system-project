import { notFound, redirect } from "next/navigation";

export default async function PurchaseRequestPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id) notFound();
  redirect(`/api/purchase-requests/${encodeURIComponent(id)}/print`);
}
