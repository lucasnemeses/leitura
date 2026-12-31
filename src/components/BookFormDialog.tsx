import { useEffect, useMemo, useState } from "react";
import EmojiPicker, {
  type EmojiClickData,
  type PickerLabels,
} from "emoji-picker-react";
import ptEmojiData from "emoji-picker-react/data/emojis-pt";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBook, updateBook } from "@/lib/db";
import type { Theme } from "@/lib/theme";
import { BOOK_COLORS, type BookWithStats } from "@/types";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: BookWithStats | null; // null = create
  notice?: string | null;
  theme: Theme;
  onSaved: () => void;
};

type FormState = {
  title: string;
  author: string;
  totalPages: string;
  emoji: string;
  color: string;
};

const empty: FormState = {
  title: "",
  author: "",
  totalPages: "",
  emoji: "",
  color: "",
};

const EMOJI_LABELS_PT: Partial<PickerLabels> = {
  searchPlaceholder: "Buscar emoji",
  searchLabel: "Digite para buscar um emoji",
  searchClear: "Limpar busca",
  searchResultsNone: "Nenhum resultado encontrado",
  searchResultsOne: "1 resultado encontrado. Use as setas para navegar.",
  searchResultsMany: "%n resultados encontrados. Use as setas para navegar.",
  searchResults: "Resultados da busca",
  categoryNavigation: "Navegação de categorias",
  reactions: "Reações",
  expandReactions: "Mostrar todos os emojis",
  loading: "Carregando…",
  loadingError: "Não foi possível carregar os emojis.",
  retryLoading: "Tentar novamente",
  skinToneNeutral: "Tom de pele neutro",
  skinToneLight: "Tom de pele claro",
  skinToneMediumLight: "Tom de pele médio claro",
  skinToneMedium: "Tom de pele médio",
  skinToneMediumDark: "Tom de pele médio escuro",
  skinToneDark: "Tom de pele escuro",
};

const COLOR_NAMES_PT: Record<string, string> = {
  "red-400": "Vermelho",
  "orange-400": "Laranja",
  "amber-400": "Âmbar",
  "yellow-400": "Amarelo",
  "lime-400": "Lima",
  "green-400": "Verde",
  "emerald-400": "Esmeralda",
  "teal-400": "Verde-azulado",
  "cyan-400": "Ciano",
  "sky-400": "Céu",
  "blue-400": "Azul",
  "indigo-400": "Índigo",
  "violet-400": "Violeta",
  "purple-400": "Roxo",
  "fuchsia-400": "Fúcsia",
  "pink-400": "Rosa",
  "rose-400": "Rosé",
  "slate-400": "Ardósia",
  "gray-400": "Cinza",
};

function colorDisplayName(token: string): string {
  return COLOR_NAMES_PT[token] ?? token;
}

function isSingleEmoji(value: string): boolean {
  if (!value) return false;
  // Use Intl.Segmenter when available to count grapheme clusters
  const Seg = (Intl as any).Segmenter;
  if (Seg) {
    const seg = new Seg("pt-BR", { granularity: "grapheme" });
    const clusters = Array.from(seg.segment(value), (x: any) => x.segment);
    if (clusters.length !== 1) return false;
    // basic emoji check: has Extended_Pictographic or regional indicator / emoji presentation
    return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value);
  }
  // fallback
  return (
    /\p{Extended_Pictographic}/u.test(value) && Array.from(value).length <= 8
  );
}

export function BookFormDialog({
  open,
  onOpenChange,
  book,
  notice,
  theme,
  onSaved,
}: Props) {
  const isEdit = !!book;
  const [form, setForm] = useState<FormState>(empty);
  const [errors, setErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (book) {
        setForm({
          title: book.title,
          author: book.author,
          totalPages: String(book.total_pages),
          emoji: book.emoji,
          color: book.color,
        });
      } else {
        setForm(empty);
      }
      setErrors({});
      setSubmitError(null);
      setSaving(false);
    }
  }, [open, book]);

  const initial = useMemo<FormState>(() => {
    if (book) {
      return {
        title: book.title,
        author: book.author,
        totalPages: String(book.total_pages),
        emoji: book.emoji,
        color: book.color,
      };
    }
    return empty;
  }, [book]);

  const dirty = useMemo(() => {
    return (Object.keys(form) as (keyof FormState)[]).some(
      (k) => form[k] !== initial[k],
    );
  }, [form, initial]);

  const validate = (): boolean => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.title.trim()) e.title = "Título é obrigatório.";
    if (!form.author.trim()) e.author = "Autor é obrigatório.";
    const n = Number(form.totalPages);
    if (!form.totalPages.trim() || !Number.isInteger(n) || n <= 0)
      e.totalPages = "Informe um inteiro maior que zero.";
    if (!form.emoji || !isSingleEmoji(form.emoji))
      e.emoji = "Selecione um emoji.";
    if (!form.color) e.color = "Selecione uma cor.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        author: form.author.trim(),
        total_pages: Number(form.totalPages),
        emoji: form.emoji,
        color: form.color,
      };
      if (isEdit && book) {
        await updateBook(book.id, payload);
      } else {
        await createBook(payload);
      }
      onSaved();
    } catch (err: any) {
      setSubmitError(err?.message || "Erro ao salvar livro.");
    } finally {
      setSaving(false);
    }
  };

  const requestClose = () => {
    if (saving) return;
    if (dirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      requestClose();
    } else {
      onOpenChange(true);
    }
  };

  const onEmojiClick = (data: EmojiClickData) => {
    setForm((f) => ({ ...f, emoji: data.emoji }));
    setErrors((e) => ({ ...e, emoji: undefined }));
    setEmojiPickerOpen(false);
  };

  // Enquanto um seletor (emoji/cor) ou a confirmação de descarte estiver aberto,
  // cliques nele são "fora" do modal principal e não devem fechá-lo.
  const subDialogOpen = emojiPickerOpen || colorPickerOpen || confirmDiscardOpen;

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(e) => {
            e.preventDefault();
            if (subDialogOpen) return;
            requestClose();
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            if (emojiPickerOpen) {
              setEmojiPickerOpen(false);
              return;
            }
            if (colorPickerOpen) {
              setColorPickerOpen(false);
              return;
            }
            if (confirmDiscardOpen) return;
            requestClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>{isEdit ? "Editar livro" : "Novo livro"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Atualize os dados do livro."
                : "Cadastre um livro para acompanhar sua leitura."}
            </DialogDescription>
          </DialogHeader>

          {notice && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              {notice}
            </div>
          )}
          {submitError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {submitError}
            </div>
          )}

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="title">Título *</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => {
                  setForm({ ...form, title: e.target.value });
                  setErrors((er) => ({ ...er, title: undefined }));
                }}
                className={cn(
                  errors.title && "border-red-500 focus-visible:ring-red-500",
                )}
                placeholder="Ex.: O Nome do Vento"
                autoFocus
              />
              {errors.title && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="author">Autor *</Label>
              <Input
                id="author"
                value={form.author}
                onChange={(e) => {
                  setForm({ ...form, author: e.target.value });
                  setErrors((er) => ({ ...er, author: undefined }));
                }}
                className={cn(
                  errors.author && "border-red-500 focus-visible:ring-red-500",
                )}
                placeholder="Ex.: Patrick Rothfuss"
              />
              {errors.author && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.author}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalPages">Total de páginas *</Label>
              <Input
                id="totalPages"
                inputMode="numeric"
                value={form.totalPages}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d]/g, "");
                  setForm({ ...form, totalPages: v });
                  setErrors((er) => ({ ...er, totalPages: undefined }));
                }}
                className={cn(
                  errors.totalPages &&
                    "border-red-500 focus-visible:ring-red-500",
                )}
                placeholder="Ex.: 656"
              />
              {errors.totalPages && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.totalPages}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Emoji *</Label>
                <button
                  type="button"
                  onClick={() => setEmojiPickerOpen(true)}
                  className={cn(
                    "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm hover:bg-muted/40 transition-colors",
                    errors.emoji && "border-red-500",
                  )}
                >
                  <span
                    className={cn(
                      "text-lg",
                      !form.emoji && "text-muted-foreground text-sm",
                    )}
                  >
                    {form.emoji || "Selecionar emoji"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Escolher
                  </span>
                </button>
                {errors.emoji && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {errors.emoji}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Cor *</Label>
                <button
                  type="button"
                  onClick={() => setColorPickerOpen(true)}
                  className={cn(
                    "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm hover:bg-muted/40 transition-colors",
                    errors.color && "border-red-500",
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {form.color ? (
                      <>
                        <span
                          className={cn(
                            "h-4 w-4 rounded-sm border border-black/10 dark:border-white/15 shrink-0",
                            `bg-${form.color}`,
                          )}
                        />
                        <span className="truncate">
                          {colorDisplayName(form.color)}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        Selecionar cor
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Escolher
                  </span>
                </button>
                {errors.color && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {errors.color}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={requestClose}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : isEdit ? "Salvar" : "Cadastrar"}
              </Button>
            </DialogFooter>
          </form>

          {/* Seletores aninhados no DialogContent para Radix tratar as camadas corretamente */}
          <Dialog open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
            <DialogContent className="max-w-[420px] p-0 overflow-hidden">
              <DialogHeader className="px-6 pt-6 pb-0">
                <DialogTitle>Escolher emoji</DialogTitle>
                <DialogDescription>
                  Selecione um emoji para o livro.
                </DialogDescription>
              </DialogHeader>
              <div className="px-2 pb-2">
                <EmojiPicker
                  onEmojiClick={onEmojiClick}
                  colorScheme={theme}
                  className="emoji-picker"
                  width="100%"
                  height={380}
                  emojiData={ptEmojiData}
                  labels={EMOJI_LABELS_PT}
                  previewConfig={{ showPreview: false }}
                  lazyLoadEmojis
                />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={colorPickerOpen} onOpenChange={setColorPickerOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Escolher cor</DialogTitle>
                <DialogDescription>
                  Selecione uma cor para identificar o livro.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-5 gap-3 py-2">
                {BOOK_COLORS.map((c) => {
                  const selected = form.color === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setForm((f) => ({ ...f, color: c }));
                        setErrors((e) => ({ ...e, color: undefined }));
                        setColorPickerOpen(false);
                      }}
                      className="flex flex-col items-center gap-1.5 group"
                      title={c}
                    >
                      <span
                        className={cn(
                          "h-10 w-10 rounded-lg border transition-transform group-hover:scale-105",
                          `bg-${c}`,
                          selected
                            ? "ring-2 ring-offset-2 ring-foreground ring-offset-background border-transparent"
                            : "border-black/10 dark:border-white/15",
                        )}
                      />
                      <span className="text-[10px] text-muted-foreground leading-tight text-center">
                        {colorDisplayName(c)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </DialogContent>
          </Dialog>

          <AlertDialog
            open={confirmDiscardOpen}
            onOpenChange={setConfirmDiscardOpen}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
                <AlertDialogDescription>
                  Você tem alterações não salvas. Se sair agora, elas serão
                  perdidas.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Continuar editando</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmDiscardOpen(false);
                    onOpenChange(false);
                  }}
                >
                  Descartar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </DialogContent>
      </Dialog>
    </>
  );
}
