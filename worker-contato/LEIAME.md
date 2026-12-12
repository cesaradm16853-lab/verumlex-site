# Formulário de contato — Worker da Cloudflare

O formulário do site envia para `verumlex.com.br/api/contato`. Este Worker recebe
os dados e manda um e-mail para `contato@verumlex.com.br` pelo serviço de e-mail
da própria Cloudflare. Nenhum serviço de terceiros (como o FormSubmit) é usado.

## Publicar (uma vez)

1. Instale o Node.js e, nesta pasta, rode `npx wrangler login` (abre o navegador da Cloudflare).
2. Rode `npx wrangler deploy`.
3. No painel da Cloudflare, confira em Workers & Pages > verumlex-contato que a rota
   `verumlex.com.br/api/contato` foi criada e que o binding de e-mail `EMAIL` aparece.

## Pré-requisitos na Cloudflare

- Email Routing ativo no domínio (já está: MX route*.mx.cloudflare.net).
- O envio por Workers exige o domínio habilitado para envio de e-mail na Cloudflare
  (Email Service). Documentação:
  https://developers.cloudflare.com/email-service/api/send-emails/workers-api/
- Se o envio para contato@ for recusado (`E_RECIPIENT_NOT_ALLOWED`), troque a variável
  `DESTINO` pelo e-mail para onde o contato@ já é redirecionado (endereço verificado).

## Opcional: anti-robô (Turnstile)

Crie um widget Turnstile no painel e rode `npx wrangler secret put TURNSTILE_SECRET`.
Depois é preciso incluir o widget no formulário do site.
