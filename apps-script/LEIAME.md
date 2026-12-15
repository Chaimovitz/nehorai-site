# Ligar o agendamento a uma planilha Google

O site é estático (GitHub Pages) e não guarda dados sozinho. Os horários marcados ficam numa planilha Google, e quem lê e grava nela é um pequeno programa (Apps Script) que roda na conta Google de quem fizer a configuração. É de graça e não tem servidor para manter.

**Quanto tempo leva:** uns 10 minutos, uma vez só.
**De quem deve ser a conta Google:** do Nehorai, se possível, porque é ele quem vai receber os e-mails e abrir a planilha. Também funciona na conta do Thomas, que depois compartilha a planilha com ele.

## Passo a passo

1. Em [sheets.new](https://sheets.new), crie uma planilha em branco com o nome **Agenda Amzaleg Barbershop**.
2. No menu, abra **Extensões → Apps Script**.
3. Apague o que estiver no editor, cole o conteúdo inteiro de [`Code.gs`](Code.gs) e clique em **Salvar** (ícone de disquete).
4. Na barra lateral, abra **Configurações do projeto** (ícone de engrenagem). Em **Propriedades do script**, crie:
   - `ADMIN_PIN`: o código de entrada do painel. O Nehorai escolhe; use pelo menos 6 dígitos.
   - `NOTIFY_EMAIL`: o e-mail que recebe um aviso a cada horário marcado. É opcional.
5. Volte ao editor, escolha a função **autorizar** e clique em **Executar**. O Google pede permissão para a planilha e para o e-mail. Clique em **Avançado → Acessar** e depois em **Permitir**. O aviso de "app não verificado" é normal, porque o app é seu.
6. Clique em **Implantar → Nova implantação**, escolha o tipo **App da Web** e configure:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa

   Clique em **Implantar** e copie o **URL do app da Web**, que termina em `/exec`.
7. Cole esse endereço em [`agenda-config.js`](../agenda-config.js):

   ```js
   var NH_AGENDA_API = "https://script.google.com/macros/s/…/exec";
   ```

   Suba o arquivo no GitHub. A partir daí, os botões do site abrem o agendamento.
8. Abra `admin.html` no site, entre com o código e preencha em **הגדרות** (Configurações):
   - os horários de cada dia;
   - os serviços, com duração e preço.

   Enquanto não houver pelo menos um serviço com duração e um dia com horário, o site continua marcando pelo WhatsApp.

## Como funciona

- **O que o site vê:** os horários livres. Nome e telefone dos clientes só aparecem no painel, depois do código.
- **Horário duplicado:** o servidor confere de novo antes de gravar. Se duas pessoas tentam o mesmo horário ao mesmo tempo, só a primeira consegue.
- **Limite por telefone:** cada número pode ter no máximo 2 horários futuros.
- **Robôs:** um campo escondido no formulário barra os envios automáticos.
- **Código errado:** depois de 8 tentativas erradas seguidas, o painel trava por 15 minutos.
- **A planilha:** fica na aba **Bookings**. Dá para abrir no celular, mas não apague linhas, porque o cancelamento é feito pelo painel.

## Quando mudar o código

Se você alterar `agenda-core.js` ou `servidor.js`, gere o `Code.gs` de novo, que é a junção dos dois arquivos, e cole no editor.

Depois, em **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar**. O endereço continua o mesmo.

## Testar sem planilha

Abra o site com `?demo=1`, por exemplo `index.html?demo=1` e `admin.html?demo=1`. No modo demonstração:

- os horários e os clientes são exemplos;
- qualquer código entra no painel;
- tudo fica guardado só naquele navegador.
