import { readLocalFile } from "@/server/storage/file-storage";

/**
 * Serve os arquivos públicos gravados no armazenamento local (ex.: editais em PDF).
 * Em produção na nuvem, a URL do arquivo aponta direto para o serviço de armazenamento.
 */
export async function GET(_request: Request, { params }: RouteContext<"/arquivos/[...path]">) {
  const { path } = await params;
  const key = path.join("/");
  if (!key.endsWith(".pdf")) return new Response("Não encontrado", { status: 404 });

  const data = await readLocalFile(key);
  if (!data) return new Response("Não encontrado", { status: 404 });

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300",
    },
  });
}
