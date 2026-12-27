"use client";
import { toast } from "sonner";

// Keep the existing JSON response contract, including on network and session failures.
export async function workspaceFetch(path: string, init?: RequestInit) {
  try {
    const response = await fetch(path, init);
    if (response.redirected && new URL(response.url).pathname === "/login") {
      window.location.reload();
      throw new Error("Sesioni përfundoi.");
    }
    if (!response.ok) {
      const data = await response
        .clone()
        .json()
        .catch(() => null);
      toast.error(data?.error?.message ?? "Veprimi nuk u krye.");
      if (!data) throw new Error("Përgjigje e pavlefshme.");
    } else if (init?.method && init.method !== "GET") {
      toast.success("U ruajt me sukses.");
    }
    return response;
  } catch {
    const message = "Kontrolloni lidhjen dhe provoni përsëri.";
    toast.error(message);
    return Response.json({ ok: false, error: { message } }, { status: 503 });
  }
}
