import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { adminListImagesFn, adminUploadImageFn } from "@/lib/api/cms.functions";

type GalleryItem = {
  url: string;
  label: string;
  folder: "studio" | "upload";
};

export function ImagePickerField({
  label,
  value,
  onChange,
  helper,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  helper?: string;
}) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function openGallery() {
    setGalleryOpen((o) => !o);
    if (gallery.length === 0) {
      setLoadingGallery(true);
      try {
        const list = await adminListImagesFn();
        setGallery(list);
      } catch {
        toast.error("Não foi possível carregar a galeria.");
      } finally {
        setLoadingGallery(false);
      }
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Escolha uma imagem menor que 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Falha ao ler arquivo"));
        reader.readAsDataURL(file);
      });
      const res = await adminUploadImageFn({
        data: { filename: file.name, dataUrl },
      });
      onChange(res.url);
      setGallery((prev) => [
        { url: res.url, label: file.name, folder: "upload" },
        ...prev,
      ]);
      toast.success("Foto enviada com sucesso!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar foto.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-background/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-foreground">
            {label}
          </p>
          {helper && <p className="text-[11px] text-muted-foreground">{helper}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-full bg-primary/15 px-3 py-1.5 text-[11px] font-bold uppercase text-primary hover:bg-primary hover:text-primary-foreground transition-colors">
            {uploading ? "Enviando..." : "📤 Enviar foto"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
          <button
            type="button"
            onClick={openGallery}
            className="rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-bold uppercase text-foreground hover:border-primary"
          >
            🖼️ {galleryOpen ? "Fechar galeria" : "Galeria"}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <img
          src={value || "/images/product-holbrook.jpg"}
          alt={label}
          className="h-14 w-20 shrink-0 rounded-lg border border-border object-cover bg-card"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/images/product-holbrook.jpg"
          className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
        />
      </div>

      {galleryOpen && (
        <div className="mt-2 rounded-xl border border-border bg-card p-3">
          {loadingGallery ? (
            <p className="text-xs text-muted-foreground">Carregando imagens...</p>
          ) : (
            <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {gallery.map((img) => {
                const selected = img.url === value;
                return (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => {
                      onChange(img.url);
                      setGalleryOpen(false);
                    }}
                    className={`group overflow-hidden rounded-lg border text-left transition-all ${
                      selected
                        ? "border-primary ring-2 ring-primary/40"
                        : "border-border hover:border-primary/60"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.label}
                      className="h-16 w-full object-cover"
                    />
                    <p className="truncate px-1.5 py-1 text-[10px] font-medium text-muted-foreground">
                      {img.label}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
