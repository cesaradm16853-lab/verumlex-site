// Worker do formulário de contato da VerumLex.
// Recebe POST em verumlex.com.br/api/contato e envia um e-mail pelo
// Email Service / Email Routing da Cloudflare, sem serviço de terceiros.
// O endereço de destino fica na variável DESTINO (configurada no painel),
// nunca no código do site.

const ORIGENS = ["https://verumlex.com.br", "https://www.verumlex.com.br"];
const LIMITES = { nome: 120, email: 160, perfil: 60, area: 80, mensagem: 5000 };

function resposta(status, corpo, origem) {
  const h = { "content-type": "application/json; charset=utf-8" };
  if (origem) { h["access-control-allow-origin"] = origem; h["vary"] = "Origin"; }
  return new Response(JSON.stringify(corpo), { status, headers: h });
}

const limpa = (v, max) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max);

export default {
  async fetch(request, env) {
    const origem = request.headers.get("origin") || "";
    const permitida = ORIGENS.includes(origem) ? origem : null;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": permitida || ORIGENS[0],
        "access-control-allow-methods": "POST",
        "access-control-allow-headers": "content-type" } });
    }
    if (request.method !== "POST") return resposta(405, { ok: false, erro: "Método não permitido." });
    if (!permitida) return resposta(403, { ok: false, erro: "Origem não permitida." });

    let d;
    try { d = await request.json(); } catch { return resposta(400, { ok: false, erro: "Dados inválidos." }, permitida); }

    // Armadilha para robôs: campo invisível que pessoas não preenchem.
    if (d.site) return resposta(200, { ok: true }, permitida);

    const nome = limpa(d.nome, LIMITES.nome);
    const email = limpa(d.email, LIMITES.email);
    const perfil = limpa(d.perfil, LIMITES.perfil);
    const area = limpa(d.area, LIMITES.area);
    const mensagem = String(d.mensagem ?? "").trim().slice(0, LIMITES.mensagem);

    if (!nome || !mensagem || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return resposta(400, { ok: false, erro: "Preencha nome, e-mail válido e resumo do caso." }, permitida);
    }
    if (d.consentimento !== true) {
      return resposta(400, { ok: false, erro: "É preciso concordar com o uso dos dados para resposta." }, permitida);
    }

    // Verificação opcional do Cloudflare Turnstile (ativa se TURNSTILE_SECRET existir).
    if (env.TURNSTILE_SECRET) {
      const form = new FormData();
      form.append("secret", env.TURNSTILE_SECRET);
      form.append("response", String(d.turnstile || ""));
      form.append("remoteip", request.headers.get("cf-connecting-ip") || "");
      const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form }).then(r => r.json()).catch(() => ({}));
      if (!v.success) return resposta(400, { ok: false, erro: "Falha na verificação anti-robô. Tente novamente." }, permitida);
    }

    const texto = [
      "Nova solicitação pelo site verumlex.com.br",
      "",
      `Nome: ${nome}`,
      `E-mail: ${email}`,
      `Perfil: ${perfil || "-"}`,
      `Área de interesse: ${area || "-"}`,
      "",
      "Resumo do caso:",
      mensagem,
      "",
      `Enviado em: ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
    ].join("\n");

    try {
      await env.EMAIL.send({
        from: { email: env.REMETENTE || "site@verumlex.com.br", name: "Site VerumLex" },
        to: env.DESTINO,
        replyTo: { email, name: nome },
        subject: `Nova solicitação — ${area || "Site VerumLex"} — ${nome}`,
        text: texto,
      });
    } catch (e) {
      console.log("Falha no envio:", e && (e.code || e.message));
      return resposta(502, { ok: false, erro: "Não foi possível enviar agora. Escreva para contato@verumlex.com.br." }, permitida);
    }
    return resposta(200, { ok: true }, permitida);
  },
};
