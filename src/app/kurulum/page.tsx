import { kurulumKontrol } from "./actions";
import KurulumForm from "./KurulumForm";

export const dynamic = "force-dynamic";

export default async function KurulumPage() {
  await kurulumKontrol();
  return <KurulumForm />;
}
