import { withUser, fail } from "@/lib/api";
import { projectPdf } from "@/lib/projectPdf";

export const maxDuration = 60;

export const GET = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const out = await projectPdf(store, id);
  if ("error" in out) return fail(out.error, out.status);
  return new Response(Buffer.from(out.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="fikumiku.pdf"; filename*=UTF-8''${encodeURIComponent(out.fileName)}`,
    },
  });
});
