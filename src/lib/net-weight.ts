export type StepShape = "ROUND" | "HEX" | "SQUARE" | "FLATS";

export type Step = {
  id: number;
  shape: StepShape;
  size: number;
  flat: number;
  length: number;
  thread: string;
  chamferL: number;
  chamferR: number;
};

export type HoleEnd = "L" | "R";

export type AxialHole = {
  id: number;
  kind: "AXIAL";
  end: HoleEnd;
  start: number;
  diameter: number;
  thread: string;
  depth: number;
  through: boolean;
  drillTip: boolean;
};

export type CrossHole = {
  id: number;
  kind: "CROSS";
  position: number;
  diameter: number;
  thread: string;
  through: boolean;
  depth: number;
};

export type ConeHole = {
  id: number;
  kind: "CONE";
  end: HoleEnd;
  diameter: number;
  depth: number;
};

export type MouthChamfer = {
  id: number;
  kind: "MOUTH";
  end: HoleEnd;
  chamfer: number;
};

export type Hole = AxialHole | CrossHole | ConeHole | MouthChamfer;

export type ThreadMode = "REAL" | "DRAWING";

export type NetWeightCalcState = {
  steps: Step[];
  holes: Hole[];
  density: number;
  mode: ThreadMode;
};

const METRIC_COARSE: Record<number, number> = {
  1: 0.25, 1.2: 0.25, 1.6: 0.35, 2: 0.4, 2.5: 0.45, 3: 0.5, 3.5: 0.6, 4: 0.7, 5: 0.8, 6: 1, 7: 1, 8: 1.25,
  10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5, 24: 3, 27: 3, 30: 3.5, 33: 3.5, 36: 4, 42: 4.5,
  48: 5,
};

const BSP: Record<string, [number, number]> = {
  "1/16": [7.723, 0.907], "1/8": [9.728, 0.907], "1/4": [13.157, 1.337], "3/8": [16.662, 1.337],
  "1/2": [20.955, 1.814], "5/8": [22.911, 1.814], "3/4": [26.441, 1.814], "7/8": [30.201, 1.814],
  "1": [33.249, 2.309], "1 1/4": [41.91, 2.309], "1 1/2": [47.803, 2.309], "2": [59.614, 2.309],
};

export type ThreadSpec = { major: number; pitch: number; label: string };

export function parseThread(raw: string): ThreadSpec | null {
  const s = raw.trim().toUpperCase().replace(/\s+/g, " ").replace(",", ".");
  if (!s) return null;
  const m = s.match(/^M\s*(\d+(?:\.\d+)?)\s*(?:[X×*]\s*(\d+(?:\.\d+)?))?$/);
  if (m) {
    const major = Number(m[1]);
    const pitch = m[2] ? Number(m[2]) : METRIC_COARSE[major];
    if (!(major > 0) || !(pitch > 0)) return null;
    return { major, pitch, label: `M${major}×${pitch}`.replace(".", ",") };
  }
  const g = s.match(/^(?:G|R|RP|RC|BSP)\s*([\d/ ]+)"?$/);
  if (g) {
    const key = g[1].trim();
    const row = BSP[key];
    if (row) return { major: row[0], pitch: row[1], label: `G${key}` };
  }
  return null;
}

export function threadDiameter(t: ThreadSpec, internal: boolean, mode: ThreadMode) {
  if (mode === "REAL") return t.major - 0.6495 * t.pitch;
  return internal ? t.major - 1.0825 * t.pitch : t.major;
}

function circleSegment(r: number, h: number) {
  if (h >= r) return 0;
  return r * r * Math.acos(h / r) - h * Math.sqrt(r * r - h * h);
}

export function isRoundish(s: Step) {
  return s.shape === "ROUND" || s.shape === "FLATS";
}

export function stepThread(s: Step) {
  return isRoundish(s) && s.thread ? parseThread(s.thread) : null;
}

export function stepSize(s: Step, mode: ThreadMode) {
  const t = stepThread(s);
  return t ? threadDiameter(t, false, mode) : s.size;
}

function innerRadius(s: Step, mode: ThreadMode) {
  const d = stepSize(s, mode);
  if (s.shape === "FLATS" && s.flat > 0 && s.flat < d) return s.flat / 2;
  return d / 2;
}

export function sectionArea(s: Step, mode: ThreadMode) {
  const d = stepSize(s, mode);
  if (!(d > 0)) return 0;
  switch (s.shape) {
    case "HEX":
      return (Math.sqrt(3) / 2) * d * d;
    case "SQUARE":
      return d * d;
    case "FLATS": {
      const r = d / 2;
      const area = Math.PI * r * r;
      return s.flat > 0 && s.flat < d ? area - 2 * circleSegment(r, s.flat / 2) : area;
    }
    default:
      return (Math.PI / 4) * d * d;
  }
}

function bodyRadius(s: Step, mode: ThreadMode) {
  return stepSize(s, mode) / 2;
}

function chamferVolume(r: number, c: number, len: number) {
  if (!(c > 0) || !(r > 0) || !(len > 0)) return 0;
  const cc = Math.min(c, r, len);
  return Math.PI * cc * cc * (r - cc / 3);
}

export type Span = { x0: number; x1: number; r: number };

export function holeDiameter(h: AxialHole | CrossHole, mode: ThreadMode) {
  const t = h.thread ? parseThread(h.thread) : null;
  return t ? threadDiameter(t, true, mode) : h.diameter;
}

export function axialRange(h: AxialHole, total: number): [number, number] {
  if (h.through) return [0, total];
  const a = Math.max(0, h.start);
  const b = Math.min(total, a + Math.max(0, h.depth));
  return h.end === "L" ? [a, b] : [total - b, total - a];
}

export function boreProfile(holes: AxialHole[], total: number, mode: ThreadMode): Span[] {
  const ranges = holes
    .map((h) => ({ rg: axialRange(h, total), r: holeDiameter(h, mode) / 2 }))
    .filter((x) => x.r > 0 && x.rg[1] > x.rg[0]);
  const cuts = Array.from(new Set(ranges.flatMap((x) => x.rg))).sort((a, b) => a - b);
  const spans: Span[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    const r = Math.max(0, ...ranges.filter((x) => x.rg[0] <= mid && mid <= x.rg[1]).map((x) => x.r));
    if (r > 0) spans.push({ x0: cuts[i], x1: cuts[i + 1], r });
  }
  return spans;
}

function boreRadiusAt(spans: Span[], x: number) {
  return Math.max(0, ...spans.filter((s) => s.x0 <= x && x <= s.x1).map((s) => s.r));
}

export function stepAt(steps: Step[], x: number) {
  let acc = 0;
  for (const s of steps) {
    if (x <= acc + s.length) return s;
    acc += s.length;
  }
  return steps[steps.length - 1];
}

function crossIntersection(a: number, R: number) {
  const m = Math.min(a, R);
  if (!(m > 0)) return 0;
  const n = 200;
  const f = (x: number) => Math.sqrt(Math.max(0, a * a - x * x)) * Math.sqrt(Math.max(0, R * R - x * x));
  const h = m / n;
  let s = f(0) + f(m);
  for (let i = 1; i < n; i++) s += f(i * h) * (i % 2 ? 4 : 2);
  return 8 * (s * h) / 3;
}

export type VolumeBreakdown = {
  totalLength: number;
  outer: number;
  chamfers: number;
  axial: number;
  cross: number;
  cones: number;
  net: number;
  perHole: Record<number, number>;
  perStep: Record<number, number>;
  bore: Span[];
  warnings: string[];
};

const num = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
const holeName = (h: AxialHole | CrossHole, r: number) => {
  const t = h.thread ? parseThread(h.thread) : null;
  return t ? t.label : `Ø${num(r * 2)}`;
};

function coneRemoval(bore: Span[], x0: number, dir: 1 | -1, R: number, h: number) {
  if (!(R > 0) || !(h > 0)) return 0;
  const n = 100;
  const dz = h / n;
  let v = 0;
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * dz;
    const rho = R * (1 - z / h);
    const rb = boreRadiusAt(bore, x0 + dir * z);
    if (rho > rb) v += Math.PI * (rho * rho - rb * rb) * dz;
  }
  return v;
}

export function computeVolume(steps: Step[], holes: Hole[], mode: ThreadMode): VolumeBreakdown {
  const totalLength = steps.reduce((s, x) => s + (x.length || 0), 0);
  const perStep: Record<number, number> = {};
  const perHole: Record<number, number> = {};
  const warnings: string[] = [];

  let outer = 0;
  let chamfers = 0;
  for (const s of steps) {
    const len = s.length || 0;
    const v = sectionArea(s, mode) * len;
    const r = bodyRadius(s, mode);
    const c = isRoundish(s) ? chamferVolume(r, s.chamferL, len) + chamferVolume(r, s.chamferR, len) : 0;
    outer += v;
    chamfers += c;
    perStep[s.id] = v - c;
    if (isRoundish(s) && s.thread.trim() && !stepThread(s)) warnings.push(`"${s.thread.trim()}" dişi anlaşılmadı — çap kutusu kullanıldı.`);
  }

  const axialHoles = holes.filter((h): h is AxialHole => h.kind === "AXIAL");
  const bore = boreProfile(axialHoles, totalLength, mode);

  let acc = 0;
  const stepSpans = steps.map((s) => {
    const x0 = acc;
    acc += s.length || 0;
    return { x0, x1: acc, rIn: innerRadius(s, mode), area: sectionArea(s, mode) };
  });
  let axial = 0;
  for (const sp of bore) {
    for (const st of stepSpans) {
      const overlap = Math.min(sp.x1, st.x1) - Math.max(sp.x0, st.x0);
      if (overlap > 1e-9) axial += Math.min(Math.PI * sp.r * sp.r, st.area) * overlap;
    }
  }

  for (const h of axialHoles) {
    const [a, b] = axialRange(h, totalLength);
    const r = holeDiameter(h, mode) / 2;
    let v = 0;
    for (const sp of bore) {
      const x0 = Math.max(a, sp.x0);
      const x1 = Math.min(b, sp.x1);
      if (x1 > x0 && Math.abs(sp.r - r) < 1e-9) v += Math.PI * r * r * (x1 - x0);
    }
    perHole[h.id] = v;
    if (!h.through && totalLength > 0 && Math.max(0, h.start) + Math.max(0, h.depth) > totalLength + 1e-9) {
      warnings.push(`${holeName(h, r)} iç delik parça boyunu (${num(totalLength)} mm) aşıyor — "Boydan boya" mı olmalı?`);
    }
  }

  for (const sp of bore) {
    for (const st of stepSpans) {
      const overlap = Math.min(sp.x1, st.x1) - Math.max(sp.x0, st.x0);
      if (overlap > 1e-9 && st.rIn > 0 && sp.r >= st.rIn) {
        warnings.push(`Ø${num(sp.r * 2)} iç delik, ${num(Math.max(sp.x0, st.x0))}–${num(Math.min(sp.x1, st.x1))} mm arasında gövdeden büyük — ölçüleri kontrol et.`);
        break;
      }
    }
  }

  for (const h of axialHoles) {
    if (h.through || !h.drillTip || !(h.depth > 0)) continue;
    const d = holeDiameter(h, mode);
    if (!(d > 0)) continue;
    const ht = d / 2 / Math.tan((59 * Math.PI) / 180);
    const [a, b] = axialRange(h, totalLength);
    const tip = h.end === "L" ? coneRemoval(bore, b, 1, d / 2, Math.min(ht, totalLength - b)) : coneRemoval(bore, a, -1, d / 2, Math.min(ht, a));
    axial += tip;
    perHole[h.id] = (perHole[h.id] || 0) + tip;
  }

  let cones = 0;
  for (const h of holes) {
    if (h.kind !== "CONE" && h.kind !== "MOUTH") continue;
    const x0 = h.end === "L" ? 0 : totalLength;
    const dir = h.end === "L" ? 1 : -1;
    let v = 0;
    if (h.kind === "CONE") {
      v = coneRemoval(bore, x0, dir, h.diameter / 2, h.depth);
    } else if (h.chamfer > 0) {
      const rb = boreRadiusAt(bore, x0 + dir * 1e-6);
      if (rb > 0) {
        const R = rb + h.chamfer;
        v = coneRemoval(bore, x0, dir, R, R);
      } else {
        warnings.push(`${h.end === "L" ? "Sol" : "Sağ"} uçta iç delik yok — delik ağzı pahı hesaba girmedi.`);
      }
    }
    cones += v;
    perHole[h.id] = v;
  }

  let cross = 0;
  for (const h of holes) {
    if (h.kind !== "CROSS") continue;
    perHole[h.id] = 0;
    const a = holeDiameter(h, mode) / 2;
    if (!(a > 0) || steps.length === 0) continue;
    if (!(h.position > 0) || h.position >= totalLength) {
      if (h.position >= totalLength && totalLength > 0) warnings.push(`Çapraz delik konumu (${num(h.position)} mm) parçanın dışında.`);
      continue;
    }
    const step = stepAt(steps, h.position);
    const R = bodyRadius(step, mode);
    if (a >= R) warnings.push(`${holeName(h, a)} çapraz delik, geçtiği kademeden (Ø${num(R * 2)}) büyük.`);
    const rb = boreRadiusAt(bore, h.position);
    let v: number;
    if (h.through) {
      v = crossIntersection(a, R) - crossIntersection(a, rb);
    } else {
      const reach = Math.min(Math.max(0, h.depth), Math.max(0, R - rb));
      v = Math.PI * a * a * reach;
    }
    v = Math.max(0, v);
    cross += v;
    perHole[h.id] = v;
  }

  const net = Math.max(0, outer - chamfers - axial - cross - cones);
  return { totalLength, outer, chamfers, axial, cross, cones, net, perHole, perStep, bore, warnings };
}

export const DENSITIES = [
  { key: "CUZN39PB3", label: "Pirinç CuZn39Pb3", value: 8.47 },
  { key: "STEEL", label: "Çelik", value: 7.85 },
  { key: "STAINLESS", label: "Paslanmaz", value: 7.93 },
  { key: "ALU", label: "Alüminyum", value: 2.7 },
  { key: "POM", label: "Derlin (POM)", value: 1.41 },
] as const;

const MATERIAL_DENSITY: Record<string, (typeof DENSITIES)[number]["key"]> = {
  PIRINC: "CUZN39PB3",
  OTOMAT: "STEEL",
  PASLANMAZ: "STAINLESS",
  ALUMINYUM: "ALU",
  DERLIN: "POM",
};

export function densityForMaterial(materialType: string | null | undefined): number | null {
  const key = materialType ? MATERIAL_DENSITY[materialType] : undefined;
  return key ? (DENSITIES.find((d) => d.key === key)?.value ?? null) : null;
}

export type BarShape = "ROUND" | "HEX" | "SQUARE";

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function chartFromSection(shape: BarShape, sizeMm: number, density: number) {
  if (!Number.isFinite(sizeMm) || !(sizeMm > 0) || !Number.isFinite(density) || !(density > 0)) {
    return { area: 0, chart: 0 };
  }
  const area = sectionArea(
    { id: 0, shape, size: sizeMm, flat: 0, length: 0, thread: "", chamferL: 0, chamferR: 0 },
    "REAL",
  );
  return { area, chart: round3((area * density) / 1000) };
}

export function chartFromBarWeight(kg: number, barLengthMm: number) {
  if (!Number.isFinite(kg) || !(kg > 0) || !Number.isFinite(barLengthMm) || !(barLengthMm > 0)) return 0;
  return round3(kg / (barLengthMm / 1000));
}

export function chartFromCatalog(kgPerM: number) {
  return Number.isFinite(kgPerM) && kgPerM > 0 ? round3(kgPerM) : 0;
}
