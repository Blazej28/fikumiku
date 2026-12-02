import { withUser, json, fail } from "@/lib/api";
import { createBook } from "@/lib/book/server";

export const maxDuration = 60;

// Creates an activity book. Puzzles are generated right away from code (free);
// only an own theme without a word list asks Fiku (AI) for words.
export const POST = withUser(async (req, { store }) => {
  const b = await req.json();
  const out = await createBook(store, b);
  if ("error" in out) return fail(out.error);
  return json(out.project, 201);
});
