import { redirect } from "next/navigation";

export default function BankaRedirect() {
  redirect("/modul/finans?tab=banka");
}
