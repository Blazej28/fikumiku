import { Suspense } from "react";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import Fiku from "@/components/Fiku";
import LoginForm from "./LoginForm";
import { getUser } from "@/lib/auth";

export default async function LoginPage() {
  if (await getUser()) redirect("/panel");
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4 py-10">
      <div className="flex items-end justify-between">
        <Logo className="h-20" />
        <Fiku size={70} />
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="text-center text-sm text-muted">Konto zakłada rodzic. Dzieci korzystają z Fikumiku w swoim profilu, bez własnego hasła.</p>
    </main>
  );
}
