import { Activity, Cpu, Gauge, Wifi } from "lucide-react";
import YapimAsamasinda from "./YapimAsamasinda";

const FEATURES = [
  { icon: Gauge, label: "Spindle devri" },
  { icon: Cpu, label: "Parça sayacı" },
  { icon: Wifi, label: "Canlı durum" },
] as const;

export default function TezgahlarComingSoon() {
  return (
    <YapimAsamasinda
      icon={Activity}
      baslik="Endüstri 4.0: Canlı Tezgah İzleme"
      aciklama="Çok yakında CNC makinelerimizin anlık çalışma verileri, parça sayıları ve canlı durumları doğrudan bu ekrana yansıyacaktır. Atölyenin kalbini ofisinizden canlı izlemeye hazır olun!"
      ozellikler={FEATURES}
      altYazi="Mitsubishi M70 · IoT Protokol Entegrasyonu"
    />
  );
}
