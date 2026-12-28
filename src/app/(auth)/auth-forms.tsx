"use client";

// Sign in and create account (screen design page 1): the mark, email and password, a black
// pill button, Continue with Google, and the way to the other form underneath.
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff } from "lucide-react";
import { signIn, signUp, type AuthState } from "@/app/actions/auth";
import { Field, buttonClass } from "@/components/ui";
import { useKeptForm } from "@/lib/use-kept-form";

// The password field, with an eye that shows or hides what was typed.
function PasswordField({ autoComplete }: { autoComplete: string }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Field label="Your password" name="password" type={shown ? "text" : "password"} autoComplete={autoComplete} required minLength={8}
        style={{ paddingRight: "3.5rem" }} />
      <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide password" : "Show password"} title={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-3 my-auto flex size-10 items-center justify-center rounded-full text-muted hover:text-ink">
        <Icon className="size-5" strokeWidth={1.75} />
      </button>
    </div>
  );
}

// The form's own error, or one Google or Apple sent back (`?error=google`).
const OUTSIDE_ERRORS: Record<string, string> = {
  google: "Signing in with Google didn't go through. Please try again.",
  "google-setup": "Sign in with Google isn't switched on yet.",
  apple: "Signing in with Apple didn't go through. Please try again.",
};

function FormError({ state }: { state: AuthState }) {
  const fromOutside = OUTSIDE_ERRORS[useSearchParams().get("error") ?? ""];
  const error = state?.error ?? fromOutside;
  return error ? <p role="alert" className="text-center text-sm text-alert">{error}</p> : null;
}

// A plain link, not <Link>: /auth/google is a route that leaves the site for Google.
function GoogleButton({ next }: { next: string }) {
  return (
    <a href={`/auth/google?next=${encodeURIComponent(next)}`} className={buttonClass("outline", "w-full gap-3 uppercase tracking-[0.08em]")}>
      <svg viewBox="0 0 48 48" aria-hidden className="size-5 shrink-0">
        <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
      </svg>
      Continue with Google
    </a>
  );
}

// Shown once Sign in with Apple is set up (APPLE_SERVICE_ID).
function AppleButton({ next }: { next: string }) {
  return (
    <a href={`/auth/apple?next=${encodeURIComponent(next)}`} className={buttonClass("outline", "w-full gap-3 uppercase tracking-[0.08em]")}>
      <svg viewBox="0 0 384 512" aria-hidden className="h-5 shrink-0" fill="currentColor">
        <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
      </svg>
      Continue with Apple
    </a>
  );
}

// Posting is for people who agreed to the rules (Apple asks for this of any app with posts).
function Agreement() {
  return (
    <p className="text-center text-xs text-muted">
      By creating an account you agree to the <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
    </p>
  );
}

// The email field of the design, with its green check once the address looks complete.
function EmailField({ defaultValue }: { defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
  return (
    <div className="relative">
      <Field label="Email" name="email" type="email" autoComplete="email" required value={value} onChange={(e) => setValue(e.target.value)} />
      {valid && (
        <span aria-hidden className="absolute inset-y-0 right-4 my-auto flex size-7 items-center justify-center rounded-md bg-gradient-to-b from-[#7fd58b] to-[#4fba5f] text-ink">
          <Check className="size-4" strokeWidth={2.5} />
        </span>
      )}
    </div>
  );
}

export function SignInForm({ apple }: { apple: boolean }) {
  const next = useSearchParams().get("next") ?? "/";
  const { state, pending, form } = useKeptForm(signIn);
  return (
    <form {...form} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <EmailField key={state?.fields?.email} defaultValue={state?.fields?.email} />
      <PasswordField autoComplete="current-password" />
      <FormError state={state} />
      <button disabled={pending} className={buttonClass("black", "w-full tracking-[0.2em] uppercase")}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center"><Link href="/reset-password" className="text-xs font-semibold uppercase tracking-[0.15em] text-muted underline-offset-4 hover:underline">Forgot details?</Link></p>
      <p className="py-1 text-center text-xs text-muted">OR</p>
      <GoogleButton next={next} />
      {apple && <AppleButton next={next} />}
      <Link href={`/signup?next=${encodeURIComponent(next)}`} className={buttonClass("outline", "w-full uppercase tracking-[0.2em]")}>
        Create account
      </Link>
    </form>
  );
}

export function SignUpForm({ apple }: { apple: boolean }) {
  const next = useSearchParams().get("next") ?? "/";
  const { state, pending, form } = useKeptForm(signUp);
  return (
    <form {...form} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <EmailField key={state?.fields?.email} defaultValue={state?.fields?.email} />
      <PasswordField autoComplete="new-password" />
      <FormError state={state} />
      <button disabled={pending} className={buttonClass("black", "w-full tracking-[0.2em] uppercase")}>
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="py-1 text-center text-xs text-muted">OR</p>
      <GoogleButton next={next} />
      {apple && <AppleButton next={next} />}
      <p className="text-center text-sm">
        Already have an account? <Link href={`/signin?next=${encodeURIComponent(next)}`} className="font-semibold underline">Sign in</Link>
      </p>
      <Agreement />
    </form>
  );
}
