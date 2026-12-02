import PasswordForm from "./PasswordForm";

export const metadata = { title: "Ustaw hasło" };

export default function SetPassword() {
  return (
    <div className="grid max-w-md gap-5">
      <div>
        <h1 className="text-3xl font-black">Witaj w Fikumiku!</h1>
        <p className="mt-1 text-muted">Ustaw hasło, którym będziesz się logować. Wystarczy raz.</p>
      </div>
      <PasswordForm />
    </div>
  );
}
