import { COMPANY_TYPE_GROUPS, COMPANY_TYPE_OTHER } from "@/lib/company-type";

export default function CompanyTypeOptions() {
  return (
    <>
      <option value="">—</option>
      {COMPANY_TYPE_GROUPS.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
      ))}
      <option value={COMPANY_TYPE_OTHER.value}>{COMPANY_TYPE_OTHER.label}</option>
    </>
  );
}
