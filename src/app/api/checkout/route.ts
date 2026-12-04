import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { weddingConfig } from "@/config/wedding";
import { getEnabledGifts } from "@/data/gifts";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";
import { getSiteUrl } from "@/lib/site";

const INFINITEPAY_LINKS_URL = "https://api.checkout.infinitepay.io/links";

/**
 * Creates an InfinitePay hosted checkout link (PIX or card) for one gift.
 *
 * The price always comes from src/data/gifts.ts - never from the client.
 * Only the public InfiniteTag is sent; no API key is needed to create links.
 */
export async function POST(request: Request) {
  const infinitePay = weddingConfig.payment.infinitePay;
  if (!weddingConfig.payment.enabled || !infinitePay?.enabled) {
    return fail("O pagamento online não está disponível no momento.", 503);
  }

  const rate = checkRateLimit(`checkout:${getClientKey(request)}`);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: "Muitas tentativas. Aguarde um momento e tente novamente.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
    );
  }

  let giftId: unknown;
  try {
    ({ giftId } = (await request.json()) as { giftId?: unknown });
  } catch {
    return fail("Payload inválido.", 400);
  }

  const gift = getEnabledGifts().find((item) => item.id === giftId);
  if (!gift || typeof gift.amount !== "number" || gift.fromPrice) {
    return fail("Presente não encontrado.", 404);
  }

  const priceInCents = Math.round(gift.amount * 100);
  const origin = getSiteUrl() ?? new URL(request.url).origin;

  try {
    const upstream = await fetch(INFINITEPAY_LINKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle: infinitePay.handle,
        order_nsu: `${gift.id}-${randomUUID()}`,
        redirect_url: `${origin}/obrigado`,
        items: [
          { quantity: 1, price: priceInCents, description: gift.title },
        ],
      }),
      cache: "no-store",
    });

    const data: unknown = await upstream.json().catch(() => null);
    const url = upstream.ok ? extractCheckoutUrl(data) : undefined;

    if (!url) {
      console.error("InfinitePay checkout failed", upstream.status, data);
      return fail(
        "Não foi possível abrir o pagamento agora. Tente novamente ou use a chave PIX abaixo.",
        502,
      );
    }

    return NextResponse.json({ ok: true, url });
  } catch (error) {
    console.error("InfinitePay checkout error", error);
    return fail(
      "Não foi possível abrir o pagamento agora. Tente novamente ou use a chave PIX abaixo.",
      502,
    );
  }
}

function fail(message: string, status: number) {
  return NextResponse.json({ ok: false, message }, { status });
}

/** Response shape: { "url": "https://checkout.infinitepay.io/<handle>?lenc=..." } */
function extractCheckoutUrl(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const { url } = data as { url?: unknown };
  return typeof url === "string" && isInfinitePayUrl(url) ? url : undefined;
}

function isInfinitePayUrl(value: string): boolean {
  try {
    const { protocol, hostname } = new URL(value);
    return (
      protocol === "https:" &&
      (hostname === "infinitepay.io" ||
        hostname.endsWith(".infinitepay.io") ||
        hostname.endsWith(".infinitepay.com.br"))
    );
  } catch {
    return false;
  }
}
