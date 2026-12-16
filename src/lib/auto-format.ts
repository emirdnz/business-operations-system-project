export function applyAutoFormat(
  e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  rule: "UPPERCASE" | "LOWERCASE" | "TITLECASE"
) {
  const target = e.target;
  const start = target.selectionStart;
  const end = target.selectionEnd;
  const oldVal = target.value;
  let newVal = oldVal;

  if (rule === "UPPERCASE") {
    newVal = oldVal.toLocaleUpperCase("tr-TR");
  } else if (rule === "LOWERCASE") {
    newVal = oldVal.replace(/İ/g, "i").replace(/I/g, "i").toLowerCase();
  } else if (rule === "TITLECASE") {
    newVal = oldVal
      .split(" ")
      .map((w) => {
        if (!w) return "";
        const harfler = w.replace(/[^\p{L}]/gu, "");
        const tamamiBuyuk =
          harfler.length > 0 && harfler === harfler.toLocaleUpperCase("tr-TR");
        if (tamamiBuyuk && harfler.length <= 4) return w;
        if (tamamiBuyuk && harfler.includes("I")) return w;
        return (
          w.charAt(0).toLocaleUpperCase("tr-TR") +
          w.slice(1).toLocaleLowerCase("tr-TR")
        );
      })
      .join(" ");
  }

  if (oldVal !== newVal) {
    target.value = newVal;
    if (start !== null && end !== null) {
      window.requestAnimationFrame(() => {
        target.setSelectionRange(start, end);
      });
    }
  }
}

export function formatIbanTR(value: string): string {
  const digits = value.replace(/^\s*tr/i, "").replace(/\D/g, "").slice(0, 24);
  if (!digits) {
    return value.trim() === "" ? "" : "TR";
  }
  return ("TR" + digits).match(/.{1,4}/g)!.join(" ");
}

export function applyIbanMask(e: React.ChangeEvent<HTMLInputElement>) {
  e.target.value = formatIbanTR(e.target.value);
}

export function clampNumberInput(
  e: React.ChangeEvent<HTMLInputElement>,
  max: number,
) {
  const raw = e.target.value;
  const num = Number(raw);
  if (raw !== "" && !Number.isNaN(num) && num > max) {
    e.target.value = String(max);
  }
}
