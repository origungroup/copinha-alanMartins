import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Armazenamento de arquivos enviados (edital em PDF).
 * Implementação atual: disco local. Para produção em nuvem (S3, R2, Vercel Blob),
 * crie outra implementação desta interface e selecione-a em `getFileStorage()`.
 */
export interface FileStorage {
  /** Salva o arquivo e devolve a URL pública. */
  save(key: string, data: Uint8Array, contentType: string): Promise<{ url: string }>;
  /** Remove o arquivo a partir da URL devolvida por `save` (ignora se não existir). */
  remove(url: string): Promise<void>;
}

/** Prefixo público dos arquivos servidos pela rota `src/app/arquivos/[...path]`. */
export const LOCAL_FILES_URL_PREFIX = "/arquivos/";

export function getLocalStorageRoot(): string {
  // turbopackIgnore: a pasta de uploads é dado de runtime, não deve entrar no rastreamento do build.
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.LOCAL_STORAGE_DIR ?? "storage/uploads");
}

/** Resolve uma chave relativa dentro da raiz, bloqueando path traversal ("../"). */
export function resolveLocalPath(key: string): string | null {
  const root = getLocalStorageRoot();
  const resolved = path.resolve(/* turbopackIgnore: true */ root, key);
  if (resolved !== root && resolved.startsWith(root + path.sep)) return resolved;
  return null;
}

class LocalFileStorage implements FileStorage {
  async save(key: string, data: Uint8Array): Promise<{ url: string }> {
    const filePath = resolveLocalPath(key);
    if (!filePath) throw new Error("Chave de arquivo inválida.");
    await mkdir(/* turbopackIgnore: true */ path.dirname(filePath), { recursive: true });
    await writeFile(/* turbopackIgnore: true */ filePath, data);
    return { url: `${LOCAL_FILES_URL_PREFIX}${key}` };
  }

  async remove(url: string): Promise<void> {
    if (!url.startsWith(LOCAL_FILES_URL_PREFIX)) return;
    const filePath = resolveLocalPath(url.slice(LOCAL_FILES_URL_PREFIX.length));
    if (filePath) await rm(/* turbopackIgnore: true */ filePath, { force: true });
  }
}

export async function readLocalFile(key: string): Promise<Uint8Array | null> {
  const filePath = resolveLocalPath(key);
  if (!filePath) return null;
  try {
    return await readFile(/* turbopackIgnore: true */ filePath);
  } catch {
    return null;
  }
}

let storage: FileStorage | null = null;

export function getFileStorage(): FileStorage {
  storage ??= new LocalFileStorage();
  return storage;
}

// -----------------------------------------------------------------------------
// Validação do edital
// -----------------------------------------------------------------------------

export const MAX_NOTICE_FILE_BYTES = 10 * 1024 * 1024;

export type PdfValidation = { ok: true } | { ok: false; error: string };

/** Confere tamanho e assinatura real do arquivo ("%PDF-"), não apenas a extensão. */
export function validatePdf(data: Uint8Array): PdfValidation {
  if (data.byteLength === 0) return { ok: false, error: "Selecione um arquivo PDF." };
  if (data.byteLength > MAX_NOTICE_FILE_BYTES) return { ok: false, error: "O arquivo deve ter no máximo 10 MB." };
  const signature = new TextDecoder().decode(data.subarray(0, 5));
  if (signature !== "%PDF-") return { ok: false, error: "O arquivo não é um PDF válido." };
  return { ok: true };
}
