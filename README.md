# Amzaleg Barbershop — site (prévia)

Landing page estática para a barbearia do Nehorai, em hebraico (da direita para a esquerda) com versão em inglês. É um HTML único, com CSS e JS dentro dele, sem build: as imagens ficam em `img/`.

- **Ver as marcações de revisão:** acrescentar `?review=1` ao endereço.
- **Ver em inglês:** acrescentar `?lang=en`.
- **Preencher os dados:** bloco `CONFIG`, no começo do `<script>` em `index.html` (WhatsApp, cidade, endereço, horários, serviços e preços, fotos dos cortes, parágrafo sobre ele). O que estiver vazio aparece como campo tracejado `[ ]`.

## Agendamento no site

- **Cliente:** os botões "לקבוע תור" abrem um painel em três passos: serviço, depois dia e hora livres, depois nome e telefone. No fim aparece a confirmação, com um botão para adicionar à agenda do celular.
- **Barbeiro:** [`admin.html`](admin.html) (link "ניהול" no rodapé). Entra com um código e tem duas abas:
  - **יומן** (agenda): os horários marcados de cada dia, com botões para WhatsApp, ligar e cancelar. Também dá para marcar um horário à mão.
  - **הגדרות** (configurações): horários de funcionamento com pausa, serviços com duração e preço, folgas e bloqueios.
- **Onde ficam os dados:** numa planilha Google, por meio do Apps Script. O passo a passo para ligar está em [`apps-script/LEIAME.md`](apps-script/LEIAME.md). Enquanto não estiver ligada, o site continua marcando pelo WhatsApp.
- **Testar agora, sem planilha:** `?demo=1`, por exemplo `index.html?demo=1` e `admin.html?demo=1`. No modo demonstração qualquer código entra e tudo fica só no navegador.
- **Arquivos:**
  - `agenda-core.js`: regras de horário, usadas pelo site, pelo painel e pela planilha.
  - `agenda-config.js`: endereço da planilha.
  - `agenda-demo.js`: modo demonstração.
  - `apps-script/Code.gs`: o código que vai na planilha.

## Antes de virar o site oficial

- Trocar as fotos de clima (geradas por IA: capa, ferramentas, cadeira, pentes) por fotos reais do Nehorai e da barbearia.
- Preencher todos os campos marcados com `[ ]` e confirmar os serviços (`confirmed: true`).
- Tirar a linha `<meta name="robots" content="noindex">` do `index.html` para o Google poder indexar a página.
