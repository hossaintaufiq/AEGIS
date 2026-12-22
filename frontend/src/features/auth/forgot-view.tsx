"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Logo, DemoLabel } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { Card, FieldError, Input, Label } from "@/components/ui/primitives";

const schema = z.object({ email: z.string().email("Enter a valid email address.") });

export function ForgotView() {
  const [sent, setSent] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({ resolver: zodResolver(schema) });
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm space-y-5">
        <Logo /><DemoLabel />
        <Card className="p-5">
          <h1 className="text-lg font-semibold">Reset your password</h1>
          {sent ? (
            <div className="mt-3 space-y-3 text-sm" role="status">
              <p>If an account exists for <strong>{sent}</strong>, a reset link would be sent. This is a simulation, so no email leaves your browser.</p>
              <Button asChild className="w-full"><Link href="/login">Back to sign in</Link></Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit((v) => setSent(v.email))} className="mt-4 space-y-4" noValidate>
              <div><Label htmlFor="email">Work email</Label><Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} /><FieldError>{errors.email?.message}</FieldError></div>
              <Button type="submit" variant="primary" className="w-full">Send reset link</Button>
              <Link href="/login" className="block text-center text-sm text-muted hover:text-fg">Back to sign in</Link>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
