// Netlify serverless function: creates a Stripe Checkout Session
// POST /.netlify/functions/create-checkout
// Body: { items: [{ name, unitAmount, quantity, description? }], customer: { email, name, phone }, metadata?: {...} }

const STRIPE_API = "https://api.stripe.com/v1";

function formEncode(obj, prefix = "") {
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (typeof item === "object" && item !== null) {
          parts.push(formEncode(item, `${key}[${i}]`));
        } else {
          parts.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(item)}`);
        }
      });
    } else if (typeof v === "object") {
      parts.push(formEncode(v, key));
    } else {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
    }
  }
  return parts.filter(Boolean).join("&");
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    return new Response(
      JSON.stringify({ error: "Stripe is not configured. Set STRIPE_SECRET_KEY." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { items = [], customer = {}, metadata = {} } = body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return new Response(JSON.stringify({ error: "No items" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const origin = req.headers.get("origin") || "";
  const successUrl =
    process.env.STRIPE_SUCCESS_URL ||
    `${origin}/delivery?status=success&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = process.env.STRIPE_CANCEL_URL || `${origin}/delivery?status=cancel`;

  const payload = {
    mode: "payment",
    success_url: successUrl,
    cancel_url: cancelUrl,
    customer_email: customer.email || undefined,
    line_items: items.map((it) => ({
      quantity: it.quantity || 1,
      price_data: {
        currency: it.currency || "usd",
        unit_amount: Math.round(it.unitAmount),
        product_data: {
          name: it.name,
          description: it.description || undefined,
        },
      },
    })),
    metadata: {
      customer_name: customer.name || "",
      customer_phone: customer.phone || "",
      ...metadata,
    },
  };

  try {
    const resp = await fetch(`${STRIPE_API}/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formEncode(payload),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return new Response(
        JSON.stringify({ error: data?.error?.message || "Stripe error" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ url: data.url, id: data.id }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
