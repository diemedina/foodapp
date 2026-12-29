"use client";

import { useId } from "react";

export function SearchField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        className="h-12 w-full rounded-[18px] border border-ink/10 bg-white/85 px-4 text-base"
      />
    </div>
  );
}
