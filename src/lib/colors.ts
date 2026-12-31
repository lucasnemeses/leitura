export function colorBgClass(color: string): string {
  // mesma intensidade (-400) usada na barra de progresso da tabela de livros
  return `bg-${color}`;
}
export function colorTextClass(color: string): string {
  // tom escuro da mesma família para manter contraste sobre o fundo -400
  const base = color.replace(/-\d+$/, "");
  return `text-${base}-900`;
}
export function colorBorderClass(color: string): string {
  return `border-${color}`;
}

export function colorLabel(color: string): string {
  return color;
}
