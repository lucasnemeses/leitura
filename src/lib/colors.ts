export function colorBgClass(color: string): string {
  return `bg-${color}`;
}
export function colorBgLightClass(color: string): string {
  // e.g. amber-400 -> amber-100 (tema claro) / amber-400/35 (tema escuro)
  const base = color.replace(/-\d+$/, "");
  return `bg-${base}-100 dark:bg-${base}-400/35`;
}
export function colorTextClass(color: string): string {
  const base = color.replace(/-\d+$/, "");
  return `text-${base}-700 dark:text-${base}-200`;
}
export function colorBorderClass(color: string): string {
  return `border-${color}`;
}

export function colorLabel(color: string): string {
  return color;
}
