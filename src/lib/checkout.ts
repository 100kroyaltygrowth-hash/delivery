import type { CartLine } from "./types";

export type CheckoutPayload = {
  items: { name: string; description?: string; unitAmount: number; quantity: number }[];
  customer: { email: string; name: string; phone: string };
  metadata?: Record<string, string>;
};

export async function startStripeCheckout(payload: CheckoutPayload): Promise<string> {
  const resp = await fetch("/.netlify/functions/create-checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({ error: "Checkout failed" }));
    throw new Error(data.error || "Checkout failed");
  }
  const data = await resp.json();
  if (!data.url) throw new Error("No checkout URL returned");
  return data.url as string;
}

export function buildLineItems(lines: CartLine[], deliveryFeeCents: number) {
  const items = lines.map((l) => ({
    name: l.sizeLabel ? `${l.name} (${l.sizeLabel})` : l.name,
    description: [
      l.addOns.length ? `Add-ons: ${l.addOns.map((a) => a.name).join(", ")}` : "",
      l.notes || "",
    ]
      .filter(Boolean)
      .join(" • "),
    unitAmount: l.unitPriceCents,
    quantity: l.quantity,
  }));
  if (deliveryFeeCents > 0) {
    items.push({
      name: "Delivery",
      description: "Delivery fee",
      unitAmount: deliveryFeeCents,
      quantity: 1,
    });
  }
  return items;
}
