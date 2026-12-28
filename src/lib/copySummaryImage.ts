import { invoke } from "@tauri-apps/api/core";

const PRINT_SELECTOR = ".year-summary-print";
const PIXEL_RATIO = 2;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

type EmojiSnapshot = {
  text: string;
  rect: DOMRect;
  fontSize: string;
};

/**
 * Gera um PNG da div `.year-summary-print` e grava na área de transferência.
 * Os emojis são ocultados durante a captura DOM e redesenhados no canvas com a
 * fonte de emoji colorida do sistema, pois o WebView2 pode omiti-los no SVG.
 */
export async function copyYearSummaryImage(): Promise<void> {
  const node = document.querySelector<HTMLElement>(PRINT_SELECTOR);
  if (!node) {
    throw new Error("Área do resumo não encontrada.");
  }

  const containerRect = node.getBoundingClientRect();
  if (containerRect.width === 0 || containerRect.height === 0) {
    throw new Error("O resumo não está visível.");
  }

  const { toCanvas } = await import("html-to-image");

  // A imagem segue o tema ativo (claro ou escuro), lendo o fundo das variáveis CSS.
  const isDark = document.documentElement.classList.contains("dark");
  const bgVars = getComputedStyle(document.documentElement)
    .getPropertyValue("--background")
    .trim();
  const backgroundColor = isDark ? `hsl(${bgVars || "240 10% 7%"})` : "#ffffff";

  const hiddenEmojis = hideEmojiText(node);
  let canvas: HTMLCanvasElement;
  try {
    canvas = await toCanvas(node, {
      backgroundColor,
      pixelRatio: PIXEL_RATIO,
      skipFonts: true,
      cacheBust: false,
    });
  } finally {
    hiddenEmojis.restore();
  }

  drawEmojis(canvas, containerRect, hiddenEmojis.items);

  const blob = await canvasToBlob(canvas);
  await writeImageToClipboard(blob);
}

function hideEmojiText(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const t = current as Text;
    if (t.nodeValue && EMOJI_RE.test(t.nodeValue) && t.parentElement) {
      texts.push(t);
    }
  }

  const items: EmojiSnapshot[] = [];
  const restoreFns: Array<() => void> = [];

  for (const text of texts) {
    const parent = text.parentElement;
    if (!parent) continue;

    const range = document.createRange();
    range.selectNodeContents(text);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;

    const placeholder = document.createElement("span");
    placeholder.style.color = "transparent";
    placeholder.textContent = text.nodeValue;
    parent.replaceChild(placeholder, text);

    items.push({
      text: text.nodeValue ?? "",
      rect,
      fontSize: getComputedStyle(placeholder).fontSize,
    });
    restoreFns.push(() => parent.replaceChild(text, placeholder));
  }

  return {
    items,
    restore: () => {
      for (const fn of restoreFns.reverse()) fn();
    },
  };
}

function drawEmojis(
  canvas: HTMLCanvasElement,
  containerRect: DOMRect,
  items: EmojiSnapshot[],
) {
  if (items.length === 0) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const scaleX = canvas.width / containerRect.width;
  const scaleY = canvas.height / containerRect.height;
  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const item of items) {
    ctx.font = `${item.fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    const x = item.rect.left - containerRect.left + item.rect.width / 2;
    const y = item.rect.top - containerRect.top + item.rect.height / 2;
    ctx.fillText(item.text, x, y);
  }
  ctx.restore();
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Falha ao gerar a imagem.")),
      "image/png",
    );
  });
}

async function writeImageToClipboard(blob: Blob): Promise<void> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      return;
    }
  } catch (e) {
    console.warn("Clipboard via WebView indisponível; usando fallback nativo.", e);
  }
  await invoke("copy_image_to_clipboard", { pngBase64: await blobToBase64(blob) });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Falha ao ler a imagem."));
    reader.readAsDataURL(blob);
  });
}
