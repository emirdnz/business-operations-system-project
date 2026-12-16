export const getPlaceholderLogo = (isDarkBg: boolean = false): { dataUrl: string; rawBase64: string } => {
  if (typeof window === "undefined") {
    return { dataUrl: "", rawBase64: "" };
  }
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl: "", rawBase64: "" };

  const cx = 80;
  const cy = 80;

  ctx.clearRect(0, 0, 160, 160);

  ctx.beginPath();
  ctx.ellipse(cx, cy, 70, 50, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "#2E86C1";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, 60, 42, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#0D1B2A";
  ctx.fill();

  ctx.font = "bold 58px 'Segoe UI', Roboto, 'Inter', sans-serif";
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("E", cx, cy - 3);

  const dataUrl = canvas.toDataURL("image/png");
  const rawBase64 = dataUrl.split(",")[1];
  return { dataUrl, rawBase64 };
};

export const resolveLogo = async (
  logoSetting: string | null | undefined,
  isDark: boolean
): Promise<{ dataUrl: string; rawBase64: string }> => {
  if (logoSetting && logoSetting.startsWith("data:image")) {
    try {
      const rawBase64 = logoSetting.split(",")[1];
      if (rawBase64) {
        return { dataUrl: logoSetting, rawBase64 };
      }
    } catch (e) {
      console.error("Failed to parse logo base64:", e);
    }
  }

  const getBase64ImageFromUrl = async (url: string): Promise<{ dataUrl: string; rawBase64: string } | null> => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(null);
        reader.onload = () => {
          const dataUrl = reader.result as string;
          const rawBase64 = dataUrl.split(",")[1];
          if (rawBase64) {
            resolve({ dataUrl, rawBase64 });
          } else {
            reject(null);
          }
        };
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      return null;
    }
  };

  if (logoSetting && !logoSetting.startsWith("data:image")) {
    const fetched = await getBase64ImageFromUrl(logoSetting);
    if (fetched) return fetched;
  }

  const fetchedApi = await getBase64ImageFromUrl("/api/settings/logo");
  if (fetchedApi) return fetchedApi;

  return getPlaceholderLogo(isDark);
};
