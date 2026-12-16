import React from "react";
import { ChevronDown } from "lucide-react";

export interface SelectOption {
  label: string;
  value: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  helperText?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = "", label, options, placeholder, error, helperText, id, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;

    const stateClasses = error
      ? "border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_3px_color-mix(in_srgb,#f43f5e_18%,transparent)]"
      : "";

    const selectEl = (
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          className={`erp-field w-full appearance-none rounded-lg px-3 py-2 pr-10 text-sm outline-none transition ${stateClasses}`}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[var(--color-text-secondary)]">
          <ChevronDown className="h-4 w-4" />
        </div>
      </div>
    );

    return (
      <div className={`flex flex-col gap-1.5 ${className}`}>
        {label ? (
          <label htmlFor={selectId} className="erp-form-label">
            {label}
            {selectEl}
          </label>
        ) : (
          selectEl
        )}
        {(error || helperText) && (
          <p
            className={`text-xs ${error ? "text-rose-500 dark:text-rose-400" : "text-[var(--color-text-secondary)]"}`}
          >
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
