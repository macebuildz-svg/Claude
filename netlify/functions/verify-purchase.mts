import type { Context, Config } from "@netlify/functions";
import { PRICE_USD_CENTS } from "./_shared/config.mjs";
import { recordPurchase } from "./_shared/students.mjs";

// Checkout is a Stripe-dashboard Payment Link, not a session this codebase creates —
// so there's no custom metadata to check. Verify by price instead: exactly $497.00 USD.
// If the Payment Link's price ever changes, update PRICE_USD_CENTS in _shared/config.mjs.
const EXPECTED_CURRENCY = "usd";

export default async (req: Request, context: Context) => {
  const sessionId = new URL(req.url).searchParams.get("session_id");
  if (!sessionId) {
    return new Response(JSON.stringify({ error: "Missing session_id." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const secretKey = Netlify.env.get("STRIPE_SECRET_KEY");
  if (!secretKey) {
    return new Response(JSON.stringify({ error: "Server isn't configured yet." }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  let stripeRes: Response;
  try {
    stripeRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${secretKey}` } }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Could not reach Stripe." }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  }

  const session = await stripeRes.json();

  const paid = stripeRes.ok && session.payment_status === "paid";
  const rightAmount = session.amount_total === PRICE_USD_CENTS && session.currency === EXPECTED_CURRENCY;
  const email = session.customer_details?.email || session.customer_email || null;
  if (!paid || !rightAmount || !email) {
    return new Response(JSON.stringify({ error: "Payment not verified." }), {
      status: 402,
      headers: { "content-type": "application/json" },
    });
  }

  // Access is account-based now (Netlify Identity), not a bearer token — this just
  // records the purchase so a matching logged-in email can be recognized later.
  // Safe to call more than once for the same session: recordPurchase never erases
  // progress that already exists.
  await recordPurchase(email, { stripeSessionId: sessionId });

  return new Response(JSON.stringify({ email }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

export const config: Config = {
  path: "/api/verify-purchase",
};
