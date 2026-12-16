import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import TodayDashboard from "@/components/dashboard/TodayDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();

  if (!session) {
    redirect("/giris");
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-8 md:py-8">
      <TodayDashboard session={session} />
    </div>
  );
}
