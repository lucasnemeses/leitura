import type { BookColor } from "@/types";

export const BOOK_COLORS: BookColor[] = [
  "red-400","orange-400","amber-400","yellow-400","lime-400","green-400","emerald-400","teal-400","cyan-400","sky-400","blue-400","indigo-400","violet-400","purple-400","fuchsia-400","pink-400","rose-400","slate-400","gray-400",
];

export function colorBgClass(color: string): string {
  return `bg-${color}`;
}
export function colorBgLightClass(color: string): string {
  // e.g. amber-400 -> amber-100
  const base = color.replace(/-\d+$/, "");
  return `bg-${base}-100`;
}
export function colorTextClass(color: string): string {
  const base = color.replace(/-\d+$/, "");
  return `text-${base}-700`;
}
export function colorBorderClass(color: string): string {
  return `border-${color}`;
}

export function colorLabel(color: string): string {
  return color;
}
