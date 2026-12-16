import { Building2, Camera, DoorOpen, Factory } from "lucide-react";
import YapimAsamasinda from "@/components/iot/YapimAsamasinda";

export const metadata = {
  title: "Kameralar | Canlı İzleme",
};

const CAMERAS = [
  { id: "cam-01", label: "Dış Cephe — Ana Giriş", code: "CAM-01" },
  { id: "cam-02", label: "Atölye — CNC Torna 1", code: "CAM-02" },
  { id: "cam-03", label: "Atölye — CNC Torna 2", code: "CAM-03" },
  { id: "cam-04", label: "Atölye — CNC Freze", code: "CAM-04" },
  { id: "cam-05", label: "Atölye — Genel Görünüm", code: "CAM-05" },
  { id: "cam-06", label: "Yönetim — Üst Kat 1", code: "CAM-06" },
  { id: "cam-07", label: "Yönetim — Üst Kat 2", code: "CAM-07" },
  { id: "cam-08", label: "Kamera-8", code: "CAM-08" },
  { id: "cam-09", label: "Kamera-9", code: "CAM-09" },
] as const;

const NOKTALAR = [
  { icon: Factory, label: "Atölye tezgahları" },
  { icon: DoorOpen, label: "Dış cephe" },
  { icon: Building2, label: "Yönetim katı" },
] as const;

export default function CanliIzlemePage() {
  return (
    <YapimAsamasinda
      icon={Camera}
      baslik="Canlı Kamera İzleme"
      aciklama="Çok yakında atölyedeki tezgahların, dış cephenin ve yönetim katının kamera görüntüleri doğrudan bu ekrana yansıyacaktır. Tesisi ofisinizden anlık izlemeye hazır olun!"
      ozellikler={NOKTALAR}
      altYazi={`${CAMERAS.length} kamera noktası · Canlı Yayın Entegrasyonu`}
    />
  );
}
