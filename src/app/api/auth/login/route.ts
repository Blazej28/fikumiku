import { localLogin } from "@/lib/auth";
import { fail, json } from "@/lib/api";

export async function POST(req: Request) {
  const { email, password } = await req.json();
  const error = await localLogin(String(email ?? ""), String(password ?? ""));
  return error ? fail(error, 401) : json({ ok: true });
}
