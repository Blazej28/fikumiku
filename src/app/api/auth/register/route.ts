import { localRegister } from "@/lib/auth";
import { fail, json } from "@/lib/api";

export async function POST(req: Request) {
  const { email, password, name } = await req.json();
  const error = await localRegister(String(email ?? ""), String(password ?? ""), String(name ?? ""));
  return error ? fail(error) : json({ ok: true });
}
