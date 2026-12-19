"use client";

import { cn } from "@/lib/utils";
import type { ReactNode, SelectHTMLAttributes } from "react";

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function SubjectSelect({
  subjects,
  value,
  onChange,
  disabled,
}: {
  subjects: { slug: string; name: string }[];
  value: string;
  onChange: (slug: string) => void;
  disabled?: boolean;
}) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      <option value="" disabled>
        Choose a subject
      </option>
      {subjects.map((subject) => (
        <option key={subject.slug} value={subject.slug}>
          {subject.name}
        </option>
      ))}
    </Select>
  );
}
