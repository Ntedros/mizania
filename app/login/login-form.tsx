"use client";
import { useActionState } from "react";
import { loginAction } from "@/lib/login-action";
import { Button, Field, Input } from "@/components/ui";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="PIN" htmlFor="pin" error={state?.error}>
        <Input id="pin" name="pin" type="password" inputMode="numeric" autoComplete="current-password" required autoFocus className="h-12 text-lg tracking-[0.3em]" aria-invalid={Boolean(state?.error)} />
      </Field>
      <Button type="submit" size="lg" className="w-full rounded-full" disabled={pending}>
        {pending ? "Checking…" : "Sign in"}
      </Button>
    </form>
  );
}
