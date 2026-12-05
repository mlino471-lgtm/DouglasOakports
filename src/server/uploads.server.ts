import fs from "node:fs";
import path from "node:path";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function hasValidMagicBytes(mime: string, buffer: Buffer): boolean {
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mime === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mime === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function saveUploadedImage(params: {
  filename: string;
  dataUrl: string;
}): { url: string } {
  const match = params.dataUrl.match(
    /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) {
    throw new Error("Formato inválido. Envie apenas PNG, JPG ou WEBP.");
  }

  const mime = match[1];
  const base64 = match[2];
  const ext = ALLOWED_MIME[mime] || "jpg";
  const buffer = Buffer.from(base64, "base64");

  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    throw new Error("A imagem deve ter no máximo 5 MB.");
  }

  if (!hasValidMagicBytes(mime, buffer)) {
    throw new Error("O arquivo enviado não é uma imagem válida.");
  }

  const baseName = path
    .basename(params.filename, path.extname(params.filename))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "foto";

  const finalName = `${Date.now()}-${baseName}.${ext}`;
  const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const targetPath = path.resolve(uploadsDir, finalName);
  if (!targetPath.startsWith(uploadsDir + path.sep)) {
    throw new Error("Caminho de upload inválido.");
  }

  fs.writeFileSync(targetPath, buffer);
  return { url: `/uploads/${finalName}` };
}

export function listAvailableImages(): Array<{
  url: string;
  label: string;
  folder: "studio" | "upload";
}> {
  const out: Array<{ url: string; label: string; folder: "studio" | "upload" }> = [];
  const imgExts = new Set([".jpg", ".jpeg", ".png", ".webp"]);

  const studioDir = path.resolve(process.cwd(), "public", "images");
  if (fs.existsSync(studioDir)) {
    for (const file of fs.readdirSync(studioDir).sort()) {
      const ext = path.extname(file).toLowerCase();
      if (!imgExts.has(ext)) continue;
      out.push({
        url: `/images/${file}`,
        label: file.replace(ext, "").replace(/[-_]/g, " "),
        folder: "studio",
      });
    }
  }

  const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
  if (fs.existsSync(uploadsDir)) {
    for (const file of fs.readdirSync(uploadsDir).sort().reverse()) {
      const ext = path.extname(file).toLowerCase();
      if (!imgExts.has(ext)) continue;
      out.push({
        url: `/uploads/${file}`,
        label: file.replace(/^\d+-/, "").replace(ext, "").replace(/[-_]/g, " "),
        folder: "upload",
      });
    }
  }

  return out;
}
