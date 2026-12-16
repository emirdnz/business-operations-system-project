import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  requiredMark?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", label, error, helperText, requiredMark, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    const stateClasses = error
      ? "border-rose-400 focus:border-rose-500 focus:shadow-[0_0_0_3px_color-mix(in_srgb,#f43f5e_18%,transparent)]"
      : "";

    const inputEl = (
      <input
        ref={ref}
        id={inputId}
        className={`erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition ${stateClasses}`}
        {...props}
      />
    );

    return (
      <div className={`flex flex-col gap-1.5 ${className}`}>
        {label ? (
          <label htmlFor={inputId} className="erp-form-label">
            <span>
              {label}
              {requiredMark && <span className="erp-form-required"> *</span>}
            </span>
            {inputEl}
          </label>
        ) : (
          inputEl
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
Input.displayName = "Input";
