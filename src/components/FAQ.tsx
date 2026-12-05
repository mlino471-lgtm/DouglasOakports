import { useState } from "react";

const FAQS = [
  {
    q: "Como identifico o modelo do meu óculos Oakley ou Ray-Ban?",
    a: "A referência costuma estar gravada na parte interna da haste, próxima à dobradiça. Modelos Oakley começam com 'OO' (ex: OO9102) e Ray-Ban com 'RB' (ex: RB2140). Temos um guia visual completo na página Identificar Modelo — ou mande uma foto no nosso WhatsApp que identificamos para você.",
  },
  {
    q: "Os óculos e lentes são originais?",
    a: "Sim. Trabalhamos apenas com produtos 100% originais Oakley, Ray-Ban e demais marcas oficiais. Toda compra acompanha nota fiscal e certificado de autenticidade.",
  },
  {
    q: "Qual o prazo de entrega?",
    a: "Em Ribeirão Preto e região: 1 a 3 dias úteis. Capitais: 2 a 5 dias úteis. Demais cidades do Brasil: 4 a 10 dias úteis. Você recebe o código de rastreio assim que o pedido é despachado.",
  },
  {
    q: "Como funciona a política de troca e devolução?",
    a: "Você tem até 30 dias após o recebimento para solicitar troca ou devolução, desde que o produto esteja em perfeito estado, sem uso e na embalagem original. Reembolso ou troca por outro modelo à sua escolha.",
  },
  {
    q: "Vocês fazem manutenção em qualquer modelo?",
    a: "Sim. Atendemos manutenção em Oakley, Ray-Ban e principais marcas: troca de lentes, borrachas, parafusos, reforma de pintura e soldas. Envie fotos pelo WhatsApp para orçamento sem compromisso.",
  },
  {
    q: "Quais formas de pagamento são aceitas?",
    a: "Pix (com desconto), cartões Visa, Master, Elo, Amex e Hipercard em até 12x sem juros, boleto bancário e transferência.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-16 md:px-8">
      <div className="mb-8 text-center">
        <p className="text-xs uppercase tracking-widest text-primary">Dúvidas frequentes</p>
        <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">Perguntas frequentes</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Tudo o que você precisa saber antes de comprar
        </p>
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {FAQS.map((item, i) => {
          const isOpen = open === i;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-background/50"
              >
                <span className="font-display text-base font-semibold text-foreground md:text-lg">
                  {item.q}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-primary transition-transform ${
                    isOpen ? "rotate-45" : ""
                  }`}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </button>
              {isOpen && (
                <div className="px-5 pb-5 text-sm leading-7 text-muted-foreground">{item.a}</div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
