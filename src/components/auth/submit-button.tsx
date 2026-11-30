"use client";

import { useFormStatus } from "react-dom";
import { SpinnerIcon } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";

export function SubmitButton({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" aria-disabled={pending} disabled={pending} {...props}>
      {pending && <SpinnerIcon />}
      {children}
    </Button>
  );
}
