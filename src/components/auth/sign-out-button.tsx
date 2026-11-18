"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function SignOutButton({
  endpoint = "/api/auth/logout",
  redirectTo = "/",
  label = "Sign out",
}: {
  endpoint?: string;
  redirectTo?: string;
  label?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(false);

  async function signOut() {
    setLoading(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Sign out failed");
      router.push(redirectTo);
      router.refresh();
    } catch {
      toast({
        title: "Could not sign out",
        description: "Please check your connection and try again.",
        variant: "error",
      });
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" loading={loading} onClick={signOut}>
      <LogOut aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
