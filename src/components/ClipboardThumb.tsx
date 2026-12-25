import { Image as ImageIcon } from "lucide-react";
import { useClipboardImage } from "../hooks/useClipboardImage";

interface ClipboardThumbProps {
  id: string;
  alt: string;
  variant?: "tab" | "popup";
}

export default function ClipboardThumb({
  id,
  alt,
  variant = "tab",
}: ClipboardThumbProps) {
  const src = useClipboardImage(id);

  if (!src) {
    return (
      <div
        className={
          variant === "popup"
            ? "flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-neutral-500"
            : "flex h-24 w-40 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-500"
        }
      >
        <ImageIcon className={variant === "popup" ? "h-4 w-4" : "h-5 w-5"} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={
        variant === "popup"
          ? "h-12 w-16 shrink-0 rounded-lg border border-black/5 bg-slate-100 object-cover dark:border-white/10 dark:bg-black/30"
          : "max-h-40 max-w-full rounded-xl border border-slate-200/80 bg-slate-100 object-contain dark:border-white/10 dark:bg-[#111113]"
      }
    />
  );
}
