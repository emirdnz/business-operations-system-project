"use server";
import { redirect } from "next/navigation";

export async function dummy() {
  redirect("/modul/finans?tab=banka");
}
