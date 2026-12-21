# Duas profissionais no mesmo espaço: login individual e nome em cada lançamento — 21/12/2026

Pedido da clínica (Rodney, 21/12/2026): a Ana passa a dividir o espaço com outra profissional. Cada uma
atende no seu horário e recebe o seu. É preciso mais um login, sem misturar o dinheiro, e a ideia foi
colocar o nome de quem fez na frente de cada lançamento, para não precisar separar os dados.

## O que foi decidido

Uma clínica só, compartilhada: pacientes, agenda, catálogo, estoque, documentos e fichas continuam os
mesmos para as duas. O que é individual:

- **o login** — cada pessoa entra com a própria conta, a própria senha e o próprio autenticador;
- **o dinheiro** — cada cobrança, recebimento, despesa e pagamento mostra de quem é.

Nada foi separado nem copiado. Os lançamentos antigos (sem nome) ficam com a profissional principal.

## Como o aplicativo sabe quem está usando

O aplicativo lê o vínculo oficial que já existia em **Conta e suporte › Configurar contas e documentos
clínicos › Conta da profissional** (o mesmo que autoriza concluir atendimentos). Conta ligada a um nome da
equipe → os lançamentos novos saem com esse nome. O topo da tela mostra **Você: Fulana**.

O cadastro da profissional na equipe **não é alterado** por esta entrega: a conclusão clínica compara esse
cadastro com a cópia guardada no vínculo, e qualquer campo a mais bloquearia a conclusão dos atendimentos.

Conta sem vínculo (por exemplo, uma conta só administrativa) continua funcionando: nada é carimbado sozinho
e o aplicativo pergunta de quem é cada lançamento.

## O que aparece no Financeiro

As novidades só aparecem quando há **mais de uma profissional ativa** em Clínica › Equipe. Com uma só, a
tela fica igual à de antes.

- Etiqueta com o nome na frente de cada cobrança, recebimento, despesa e pagamento.
- **Mostrar lançamentos de:** Todas · cada profissional · Clínica (dividida). Os totais, o CSV e o
  relatório seguem o filtro.
- **Resumo por profissional** e **Acerto entre as profissionais**: se uma recebeu o dinheiro de um
  atendimento da outra, ou pagou uma despesa que é da outra, o aplicativo mostra quem repassa quanto para
  quem (as duas direções são compensadas). Estornos não entram.
- Despesa pode ser de uma profissional ou da **Clínica (dividida)** — aluguel, luz, internet. O aplicativo
  mostra quem pagou, mas não inventa a divisão: ela é combinada entre as duas.
- Nova cobrança avulsa pergunta **De quem é esta cobrança?**; o recebimento pergunta **Quem recebeu o
  dinheiro?**; o pagamento de despesa pergunta **Quem pagou?**. Tudo já vem preenchido com quem está usando.

De quem é a cobrança de um atendimento: da profissional do atendimento (a mesma da agenda). Orçamento
aprovado fica com quem aprovou.

## Primeiro acesso de uma conta nova

A tela de entrada do aplicativo passou a ter as duas etapas que antes só existiam no painel aposentado:

1. **Crie a sua senha** (mínimo de 12 caracteres) — quando a pessoa chega por convite ou link de nova senha;
2. **Ligue o seu autenticador** — QR code para o Google Authenticator ou similar, e o código de 6 números.

Só depois das duas etapas os dados da clínica são pedidos ao servidor. Em **Conta e suporte › Minha conta**
há **Trocar minha senha**, útil para quem recebeu uma senha provisória. Links antigos de convite que
apontam para `/painel/` ou `/app/` agora chegam ao aplicativo com os dados de acesso.

## Passo a passo para incluir uma pessoa

1. Criar a conta dela no serviço de login da clínica (Supabase › Authentication › Users), com o e-mail dela.
2. Autorizar a conta na clínica (tabela `clinic_members`, papel `owner`, situação `active`, com o nome).
3. Ela abre `anamariajacob.com.br/app/`, entra, cria a senha (ou troca a provisória) e liga o autenticador.
4. Em **Clínica › Equipe**, cadastrar o nome dela como profissional ativa.
5. Em **Conta e suporte › Configurar contas e documentos clínicos › Conta da profissional**, ligar a conta
   dela ao nome dela.

## Limites que precisam ser conhecidos

- **A nova pessoa vê tudo.** O servidor só admite o papel `owner`; não existe hoje um acesso que esconda
  pacientes ou o financeiro da outra. O nome em cada lançamento organiza, não restringe.
- **O nome de um lançamento gravado não pode ser trocado.** O servidor preserva cobranças e recebimentos.
  Lançou no nome errado: cancele ou estorne e lance de novo.
- Se o nome ou o papel de alguém for alterado em Clínica › Equipe, o vínculo da conta precisa ser refeito
  (regra que já existia para a conclusão dos atendimentos).
- A senha de cada uma é pessoal. Não compartilhar senha nem autenticador.

## Peças

- `painel/piloto-simples/current-account.mjs` — conta da sessão (só em memória).
- `painel/piloto-simples/team-identity.mjs` — quem é quem na equipe, a partir do vínculo oficial.
- `painel/piloto-simples/authorship.mjs` — carimbo automático nos lançamentos novos.
- `painel/piloto-simples/finance-team.mjs` — dona de cada lançamento, filtro, resumo e acerto.
- `painel/piloto-simples/first-access.mjs` — telas de senha, autenticador e troca de senha.
- Ajustes em `app.mjs`, `connected-bootstrap.mjs`, `finance-domain.mjs`, `finance-ui.mjs`, `clinic-ui.mjs`,
  `integration/errors.mjs`, estilos e nos redirecionamentos `app/abrir.js` e `painel/index.html`.

Campos novos, todos opcionais: `bill.professionalId`, `payment.receivedBy`, `expense.professionalId`,
`expensePayment.paidBy`. **O servidor não foi alterado nem republicado**: as regras atuais já aceitam esses
campos, e isso está coberto por teste com o próprio código do servidor.

## Verificação

- Testes novos: `tests/team-finance.test.mjs` (19) e `tests/first-access.test.mjs` (6), incluindo gravações
  completas pelo código do servidor e ida e volta pela cópia de segurança.
- Suíte do aplicativo: 891 testes, 882 aprovados. As 8 falhas são as mesmas que já existiam antes desta
  entrega (mapa de marcações, biblioteca de documentos, impressão e um teste de estoque que depende da data).
- Suíte do servidor: inalterada (119 testes, as mesmas 6 falhas anteriores).
- Navegador real (Chromium), com login falso e banco em memória, no endereço oficial interceptado: 36
  conferências — entrada da Ana, cadastro e vínculo da colega, primeiro acesso com QR code, lançamentos de
  cada uma, filtro, acerto, troca de senha e links de convite.
- Não verificado: e-mail de convite real do serviço de login e leitura do QR code por um celular de verdade.
  Nenhum dado real da clínica foi lido ou gravado nos testes.

## Como desfazer

Reverter o commit desta entrega. Lançamentos já gravados com os campos novos continuam válidos: a versão
anterior do aplicativo simplesmente não mostra os nomes.

## Registro — 21/12/2026: publicação e conta da segunda profissional

- Publicado no `main` o commit `a46f15d`. Os arquivos no ar foram comparados com os do commit e a tela de entrada abriu normalmente.
- A conta da segunda profissional foi criada a pedido e com autorização expressa do responsável, diretamente nas tabelas de login (`auth.users` e `auth.identities`), copiando o formato das contas existentes (que nasceram por convite). O caminho normal continua sendo Supabase › Authentication › Users.
- A senha provisória foi gerada fora do banco; só o hash (bcrypt, custo 10) foi gravado. Ela deve ser trocada no primeiro acesso, em **Conta e suporte › Minha conta**.
- A autorização foi gravada em `clinic_members` (papel `owner`, situação `active`).
- Conferido no serviço de login real: senha errada recusada; senha certa aceita com nível `aal1`; nenhum autenticador cadastrado; `app-workspace` recusa os dados sem autenticador (403); sessão de teste encerrada, sem sessões abertas.
- Fica com as próprias usuárias, dentro do aplicativo: primeiro acesso com autenticador, cadastro em **Clínica › Equipe** e ligação em **Conta da profissional**.
- Para desfazer: suspender em `clinic_members` (`status = 'suspended'`) ou apagar a conta em `auth.users`, que remove identidade e autorização em cascata.
