import { redirect } from "next/navigation";
import { kurulumGerekli } from "@/lib/kurulum";

export const dynamic = "force-dynamic";

export default async function GirisLayout({ children }: { children: React.ReactNode }) {
  if (await kurulumGerekli()) redirect("/kurulum");
  return children;
}
