# Nehorai Amzalag — site (prévia)

Landing page estática para a barbearia do Nehorai, em hebraico (da direita para a esquerda) com versão em inglês. É um HTML único, com CSS e JS dentro dele, sem build: as imagens ficam em `img/`.

- **Ver as marcações de revisão:** acrescentar `?review=1` ao endereço.
- **Ver em inglês:** acrescentar `?lang=en`.
- **Preencher os dados:** bloco `CONFIG`, no começo do `<script>` em `index.html` (WhatsApp, cidade, endereço, horários, serviços e preços, fotos dos cortes, parágrafo sobre ele). O que estiver vazio aparece como campo tracejado `[ ]`.

## Antes de virar o site oficial

- Trocar as fotos de clima (geradas por IA: capa, ferramentas, cadeira, pentes) por fotos reais do Nehorai e da barbearia.
- Preencher todos os campos marcados com `[ ]` e confirmar os serviços (`confirmed: true`).
- Tirar a linha `<meta name="robots" content="noindex">` do `index.html` para o Google poder indexar a página.
