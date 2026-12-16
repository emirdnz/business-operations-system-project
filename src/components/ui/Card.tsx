import React from "react";

type CardVariant = "default" | "inset" | "interactive";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: "none" | "sm" | "md" | "lg";
  rounded?: "xl" | "2xl";
}

const paddingMap = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

const roundedMap = {
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
};

export function Card({
  className = "",
  variant = "default",
  padding = "md",
  rounded = "2xl",
  children,
  ...props
}: CardProps) {
  const base =
    variant === "inset"
      ? "erp-inset"
      : variant === "interactive"
        ? "erp-card erp-card-interactive"
        : "erp-card";

  return (
    <div
      className={`${base} ${roundedMap[rounded]} ${paddingMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
