import type { Metadata } from "next";
import Link from "next/link";
import { weddingConfig } from "@/config/wedding";

export const metadata: Metadata = {
  title: `Obrigado! | ${weddingConfig.seo.title}`,
  robots: { index: false, follow: false },
};

type ThankYouPageProps = {
  searchParams: Promise<{ receipt_url?: string | string[] }>;
};

/** InfinitePay sends buyers here after paying (redirect_url). */
export default async function ThankYouPage({ searchParams }: ThankYouPageProps) {
  const { receipt_url } = await searchParams;
  const receiptUrl = getSafeReceiptUrl(receipt_url);
  const { partnerOne, partnerTwo } = weddingConfig.couple;

  return (
    <main
      id="conteudo"
      className="flex min-h-dvh items-center bg-[linear-gradient(180deg,var(--color-warm-white)_0%,color-mix(in_srgb,var(--color-serenity)_18%,var(--color-warm-white))_100%)] px-6 py-16"
    >
      <div className="mx-auto max-w-xl text-center">
        <p className="eyebrow">Presente recebido</p>
        <h1 className="mt-5 font-display normal-case text-5xl leading-snug text-deep sm:text-6xl">
          Muito obrigado!
        </h1>
        <div className="gold-rule mx-auto mt-8" aria-hidden="true" />
        <p className="mt-8 body-copy">
          Ficamos muito felizes com o seu carinho. Cada presente nos ajuda a
          começar essa nova fase, e mal podemos esperar para celebrar com você.
        </p>
        <p className="mt-8 font-display normal-case text-3xl text-royal sm:text-4xl">
          {partnerOne.firstName}
          <span className="mx-1.5">&amp;</span>
          {partnerTwo.firstName}
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {receiptUrl ? (
            <a
              href={receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              Ver comprovante
            </a>
          ) : null}
          <Link href="/" className="btn-primary">
            Voltar ao site
          </Link>
        </div>
      </div>
    </main>
  );
}

/** Only link receipts hosted by InfinitePay - the query string is user-controlled. */
function getSafeReceiptUrl(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    const trusted =
      url.hostname === "infinitepay.io" ||
      url.hostname.endsWith(".infinitepay.io") ||
      url.hostname.endsWith(".infinitepay.com.br");
    return url.protocol === "https:" && trusted ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
