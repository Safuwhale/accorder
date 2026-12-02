import { Logo } from "@/components/Logo";
import { AuthForm } from "./AuthForm";

export default async function LoginPage(props: PageProps<"/login">) {
  const { mode, error } = await props.searchParams;
  const formMode = mode === "signup" ? "signup" : "signin";

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        {error === "link" && (
          <p className="mb-6 w-full max-w-sm rounded-xl border border-line p-4 text-sm text-danger">
            That sign-in link has expired or was already used. Please log in again.
          </p>
        )}
        {/* key resets the form when switching between log in and sign up */}
        <AuthForm key={formMode} mode={formMode} />
      </main>
    </div>
  );
}
