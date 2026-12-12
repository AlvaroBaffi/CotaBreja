# Especificação do Projeto — Cotar Cerveja

> Documento técnico e funcional evoluído a partir de [`INITIAL-PROJECT.md`](./INITIAL-PROJECT.md).

## 1. Visão Geral

**Cotar Cerveja** é uma aplicação web de **página única (100% client-side)** para registrar, comparar e ranquear preços de cerveja em diferentes estabelecimentos (mercados presenciais e aplicativos de entrega), ajudando o consumidor a descobrir rapidamente qual opção entrega o **menor custo por volume (`R$/ml` e `R$/L`)**.

O sistema foi desenhado com foco em **simplicidade máxima** e uso **mobile-first** (ideal para consultar no corredor do supermercado ou ao planejar uma compra/churrasco): abre instantaneamente, não exige cadastro e salva tudo localmente no navegador.

---

## 2. Escopo Negativo (O que NÃO faz parte do projeto)

Para preservar a leveza e a proposta original:
- **Sem cadastro, login ou autenticação.**
- **Sem backend, API ou banco de dados remoto.**
- **Sem frameworks pesados ou etapa obrigatória de build** (HTML + CSS + JS puro).
- **Sem coleta automática (scraping) de preços** em sites ou apps externos.

---

## 3. Stack Técnica e Arquitetura

| Camada | Escolha | Motivação |
| :--- | :--- | :--- |
| Marcação | HTML5 semântico | Acessibilidade, leveza e compatibilidade total |
| Estilização | CSS3 (Custom Properties, Grid, Flexbox) | Responsivo mobile-first sem dependências externas |
| Lógica | JavaScript puro (ES6+) | Zero build; funciona tanto em servidor estático quanto abrindo `index.html` diretamente (`file://`) |
| Persistência | `localStorage` | Armazenamento local persistente entre sessões do navegador |

> **Nota técnica sobre `file://`:** Como o navegador bloqueia ES Modules (`<script type="module">`) por CORS quando o arquivo é aberto localmente sem servidor HTTP, os scripts devem ser carregados como scripts clássicos com `defer` organizados em um namespace global limpo (ex.: `window.CotarCerveja`), garantindo funcionamento imediato com um duplo clique em `index.html` e também em hospedagem estática (GitHub Pages, Netlify, Vercel).

### Estrutura de Arquivos Sugerida

```text
cotar-cerveja/
├── INITIAL-PROJECT.md   # Ideia original (histórico)
├── SPEC.md              # Esta especificação
├── index.html           # Página única
├── css/
│   └── styles.css       # Estilos, variáveis de tema e responsividade
└── js/
    ├── calculator.js    # Funções puras de cálculo (R$/ml, R$/L, rateio de frete, ranking)
    ├── storage.js       # Leitura/escrita no localStorage, migração, export/import JSON
    └── app.js           # Estado da UI, formulários, filtros, simulador e renderização DOM
```

---

## 4. Modelo de Dados e Persistência

A ideia original menciona salvar os registros no "cache do navegador". Tecnicamente, o mecanismo adequado é o **`localStorage`** (persistente mesmo ao fechar o navegador e síncrono para listas de centenas de itens).

Chave versionada no `localStorage`: `cotar_cerveja:v1`.

### 4.1 Estrutura Armazenada

```json
{
  "version": 1,
  "simulator": {
    "mode": "liters",
    "targetValue": 5,
    "defaultDeliveryFee": 9.9
  },
  "quotes": [
    {
      "id": "q_1733611200000_a1b2",
      "establishment": "Atacadão",
      "brand": "Heineken",
      "model": "Lata 350ml",
      "volumeMl": 350,
      "packQuantity": 12,
      "price": 4.99,
      "isDelivery": false,
      "deliveryFee": null,
      "notes": "Fardo com 12",
      "createdAt": "2026-12-07T22:00:00.000Z",
      "updatedAt": "2026-12-07T22:00:00.000Z"
    }
  ]
}
```

### 4.2 Campos do Registro (`Quote`)

| Campo | Tipo | Obrigatório | Descrição |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Sim | Identificador único gerado localmente |
| `establishment` | `string` | Sim | Nome do mercado, depósito ou app (ex.: "Zé Delivery", "Assaí") |
| `brand` | `string` | Sim | Marca/estilo da cerveja (ex.: "Heineken", "Brahma Duplo Malte") |
| `model` | `string` | Sim | Nome da embalagem (preset ou personalizada) |
| `volumeMl` | `number` | Sim | Volume de **1 unidade** em mililitros (`> 0`) |
| `packQuantity` | `number` | Sim | Quantidade de unidades no pacote/fardo (padrão `1`; ex.: `12` para fardo) |
| `price` | `number` | Sim | **Preço por unidade** em `R$` (`> 0`) |
| `isDelivery` | `boolean` | Sim | Indica se o registro é de aplicativo de entrega (padrão `false`) |
| `deliveryFee` | `number \| null` | Não | Taxa de entrega/serviço específica deste item (`>= 0`). Se `null` e `isDelivery` for `true`, herda o **Valor X global** |
| `notes` | `string` | Não | Observação curta (ex.: "Gelada", "Retornável", "Clube de desconto") |
| `createdAt` | `string` | Sim | Data/hora de criação (ISO 8601) |
| `updatedAt` | `string` | Sim | Data/hora da última edição (ISO 8601) |

### 4.3 Presets de Embalagens (Padrão Brasil)

O formulário deve oferecer seleção rápida de embalagens comuns que preenchem automaticamente o campo `volumeMl`:

| Embalagem (`model`) | Volume (`volumeMl`) |
| :--- | ---: |
| Lata Mini (Piriguete) | 269 ml |
| Litrinho (Garrafa) | 300 ml |
| Long Neck 330ml | 330 ml |
| Lata 350ml | 350 ml |
| Long Neck 355ml | 355 ml |
| Latão 473ml | 473 ml |
| Mega Lata 550ml | 550 ml |
| Garrafa 600ml | 600 ml |
| Litrão 1L | 1000 ml |
| Barril 5L | 5000 ml |
| Personalizado | Informado pelo usuário (`ml`) |

### 4.4 Portabilidade e Resiliência do Armazenamento Local

Como dados em `localStorage` são apagados se o usuário limpar os dados do navegador ou trocar de dispositivo:
- Leitura/escrita protegidas por `try/catch` (tratando modo privado/quota excedida sem quebrar a página).
- **Exportar JSON** e **Importar JSON** (com validação básica de estrutura) para backup manual.
- **Copiar resumo do ranking** em texto simples (formatado para colar no WhatsApp).

---

## 5. Regras de Negócio, Simulador de Delivery e Fórmulas

### 5.1 Cálculo Base (Sem Frete)

Para cada registro:
- **Volume do pacote cadastrado:**
  $$\text{volumePackMl} = \text{volumeMl} \times \text{packQuantity}$$
- **Preço total do pacote:**
  $$\text{packTotalPrice} = \text{price} \times \text{packQuantity}$$
- **Preço base por ml (sem frete):**
  $$\text{precoBasePorMl} = \frac{\text{price}}{\text{volumeMl}}$$
- **Preço base por litro:**
  $$\text{precoBasePorLitro} = \text{precoBasePorMl} \times 1000$$

### 5.2 Regra do "Valor X" (Taxa de Entrega) + Simulador de Quantidade

Para comparar justamente um mercado presencial contra um app de entrega, o frete precisa ser **rateado pela quantidade que o usuário pretende comprar** (ex.: R$ 9,90 de frete pesa muito em 1 lata, mas quase nada em 24 latas).

**Precedência do frete aplicado (`freteAplicado`):**
1. Se `isDelivery === false`: `freteAplicado = 0`.
2. Se `isDelivery === true` e `deliveryFee !== null`: usa `deliveryFee` do próprio item.
3. Se `isDelivery === true` e `deliveryFee === null`: usa `simulator.defaultDeliveryFee` (**Valor X** informado no painel do simulador).

**Modos do Simulador de Compra (`simulator.mode`):**
1. **Por litros desejados (`liters`) — *Padrão* (ex.: `5 L`):**
   - Volume alvo: `alvoMl = targetValue * 1000`
   - Pacotes necessários (arredondado para cima, pois não se compra fração de garrafa/pack):
     $$\text{packsNecessarios} = \max\left(1,\; \lceil \text{alvoMl} / \text{volumePackMl} \rceil\right)$$
   - Volume total real comprado: `volumeTotalMl = packsNecessarios * volumePackMl`
   - Custo total estimado: `custoTotal = (packsNecessarios * packTotalPrice) + freteAplicado`
2. **Por unidades desejadas (`units`) (ex.: `12 unidades`):**
   - Pacotes necessários:
     $$\text{packsNecessarios} = \max\left(1,\; \lceil \text{targetValue} / \text{packQuantity} \rceil\right)$$
   - Volume total real comprado: `volumeTotalMl = packsNecessarios * volumePackMl`
   - Custo total estimado: `custoTotal = (packsNecessarios * packTotalPrice) + freteAplicado`
3. **Sem simulação / 1 pacote cadastrado (`single`):**
   - `packsNecessarios = 1`
   - `volumeTotalMl = volumePackMl`
   - `custoTotal = packTotalPrice + freteAplicado`

**Métricas Efetivas (usadas no Ranking):**
- **Preço efetivo por ml (chave principal do ranking):**
  $$\text{precoEfetivoPorMl} = \frac{\text{custoTotal}}{\text{volumeTotalMl}}$$
- **Preço efetivo por litro (exibição principal ao humano):**
  $$\text{precoEfetivoPorLitro} = \text{precoEfetivoPorMl} \times 1000$$
- **Equivalente por lata 350ml (referência intuitiva):**
  $$\text{equivalenteLata350} = \text{precoEfetivoPorMl} \times 350$$

> **Por que exibir `R$/L` junto de `R$/ml`?**
> O ranking é calculado com precisão total em `R$/ml`, mas valores como `R$ 0,0114/ml` vs `R$ 0,0128/ml` são difíceis de comparar de relance. Mostrar **`R$ 11,40/L`** em destaque acompanhado de **`R$ 0,0114/ml`** (4 casas decimais) e **`≈ R$ 3,99 / 350ml`** mantém o rigor por ml e torna a leitura instantânea.

### 5.3 Ordenação e Indicadores do Ranking

- **Ordenação padrão:** crescente por `precoEfetivoPorMl`.
- **Critérios de desempate:**
  1. Menor `custoTotal` na simulação atual;
  2. Registro mais recente (`updatedAt` decrescente).
- **Comparativo contra o líder (`#1`):**
  - Item `#1` recebe selo **"Melhor custo-benefício"**.
  - Demais itens exibem a diferença percentual em relação ao `#1`:
    $$\Delta\% = \left(\frac{\text{precoEfetivoPorMl}_{\text{item}}}{\text{precoEfetivoPorMl}_{\#1}} - 1\right) \times 100$$
  - Quando em modo de simulação (`liters` ou `units`), exibir também o **custo total estimado** (ex.: `R$ 69,78 por 5,25L (15 un.)`, indicando se inclui frete).

---

## 6. Interface e Experiência do Usuário (Página Única)

### 6.1 Organização das Seções (de cima para baixo)

1. **Cabeçalho / Apresentação Curta (Hero compacto):**
   - Nome do sistema + descrição em 1–2 frases do que ele faz.
   - Indicador discreto: *"Seus dados ficam salvos apenas neste navegador"*.
2. **Bloco de Cadastro Rápido de Preço:**
   - Campos: Estabelecimento, Marca, Embalagem (select com presets + campo ml se "Personalizado"), Qtd. no pacote (padrão `1`), Preço (`R$`), Toggle **"App de entrega (Delivery)"** e campo opcional **"Taxa de entrega deste app (R$)"** (exibido apenas quando Delivery estiver ativo), além de Observação (opcional).
   - Autocomplete nativo (`<datalist>`) populado dinamicamente com marcas e estabelecimentos já cadastrados para agilizar novos registros e evitar erros de digitação.
   - Pré-visualização instantânea do `R$/L` e `R$/ml` enquanto o usuário digita.
   - Suporte ao mesmo formulário em **modo Edição** (com botão "Cancelar edição").
3. **Painel do Simulador de Compra & Delivery (Valor X):**
   - Campo **Taxa de entrega padrão — Valor X (`R$`)**: altera em tempo real o custo efetivo de todos os itens marcados como Delivery que usam o frete padrão.
   - Seletor de **Como comparar**: `Por litros` (com atalhos rápidos ex.: `2L`, `5L`, `10L`, `20L` + input livre), `Por unidades` ou `1 pacote/un.`.
   - Explicação curta de 1 linha mostrando como o frete está sendo rateado.
4. **Barra de Filtros, Busca e Utilidades:**
   - Busca textual (filtra por marca, estabelecimento ou observação).
   - Filtro por canal: `Todos` | `Presencial` | `Delivery`.
   - Filtro por Marca (dinâmico) e por Embalagem (dinâmico).
   - Seletor de ordenação: `Melhor R$/ml (Ranking)`, `Menor custo total`, `Mais recente`.
   - Menu/ações secundárias: **Copiar resumo**, **Exportar JSON**, **Importar JSON**, **Limpar tudo** (com confirmação).
5. **Lista / Ranking de Cotações:**
   - Cards responsivos ordenados (no desktop com layout em grade/linha limpa; no mobile empilhados com leitura vertical rápida).
   - Destaque visual no pódio (`#1` em destaque âmbar/verde, `#2` e `#3` sutis).
   - Cada card mostra:
     - Posição (`#1`), Marca, Estabelecimento e selo `Delivery` (com indicação do frete aplicado, ex.: `+ R$ 9,90 frete`) ou `Presencial`.
     - Embalagem e detalhe do preço cadastrado (ex.: `Fardo 12 × Lata 350ml (4,2L) — R$ 59,88`).
     - Métricas principais: **`R$/L`** em destaque, **`R$/ml`** (4 casas) e **`≈ R$/lata 350ml`**.
     - Resultado da simulação (ex.: `Para 5L: 2 packs (8,4L) • Total R$ 119,76`) + variação vs `#1` (`+12,4%`).
     - Observação (se houver) e data/hora relativa ou formatada da cotação.
     - Ações: **Editar**, **Duplicar** (pré-preenche o formulário para cadastrar outra embalagem da mesma marca/local) e **Excluir** (com toast de **"Desfazer"** por 5 segundos).
6. **Estado Vazio (Empty State):**
   - Quando não houver registros, exibir mensagem orientando o usuário a adicionar o primeiro preço.

---

## 7. Validações, Segurança e Casos de Borda

- **Entrada numérica `pt-BR`:** aceitar tanto vírgula quanto ponto (`4,50` e `4.50`), sanitizando espaços e caracteres inválidos.
- **Formatação monetária:** usar `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` (e 4 casas decimais para `R$/ml`).
- **Validações obrigatórias:**
  - `establishment` e `brand`: não vazios após `.trim()` (máx. 60 caracteres).
  - `volumeMl`: número finito `> 0` (máx. 100.000 ml).
  - `packQuantity`: inteiro `>= 1` (máx. 1.000).
  - `price`: número finito `> 0`.
  - `deliveryFee` / `defaultDeliveryFee`: número finito `>= 0`.
  - `targetValue`: número finito `> 0`.
- **Prevenção contra XSS:** nunca injetar dados do usuário diretamente via `innerHTML` sem sanitização; preferir criação de elementos DOM e `textContent`.
- **Importação de JSON:** validar schema/tipos dos registros antes de substituir ou mesclar com o estado atual, exibindo feedback claro em caso de arquivo inválido.

---

## 8. Diretrizes de Design e Acessibilidade

- **Identidade visual:** paleta moderna inspirada em cerveja artesanal — tons quentes de âmbar/dourado (`#D97706` / `#F59E0B`) como cor de destaque, neutros limpos de alto contraste para leitura confortável sob luz forte (ex.: no supermercado), e verde esmeralda para indicar o `#1` melhor preço.
- **Mobile-first:** largura mínima de `320px`, inputs com `inputmode="decimal"` / `inputmode="numeric"` para abrir teclado numérico no celular, botões com área de toque mínima de `44×44px`.
- **Acessibilidade:** `<label>` associados a todos os inputs, foco visível para navegação por teclado, `aria-live="polite"` para notificações (toast) e atualização de contagem de resultados.

---

## 9. Critérios de Aceite (Checklist de Pronto)

- [ ] A página abre diretamente via `index.html` sem servidor, sem erros no console e sem dependências obrigatórias.
- [ ] Apresentação curta visível no topo sem empurrar o conteúdo principal para longe no mobile.
- [ ] É possível cadastrar, editar, duplicar e excluir cotações (com "Desfazer" na exclusão).
- [ ] Suporte a unidades avulsas e packs/fardos, além de presets de embalagem e volume personalizado em `ml`.
- [ ] Ranking ordena corretamente pelo menor `R$/ml` efetivo, exibindo `R$/L`, `R$/ml` e equivalente por lata 350ml.
- [ ] Campo **Valor X (taxa de entrega padrão)** e taxa específica de item recalculam em tempo real o ranking conforme a quantidade/litros definidos no simulador.
- [ ] Filtros (busca, canal, marca, embalagem) e ordenação funcionam combinados sem perder o estado salvo.
- [ ] Dados persistem após recarregar ou fechar/reabrir o navegador via `localStorage`.
- [ ] Copiar resumo e persistência após recarregar funcionam corretamente.
- [ ] Layout responsivo e usável em celular (`375px`) e desktop (`1280px+`).

---

## 10. Plano de Desenvolvimento Sugerido

1. **Fase 1 — Fundação e Motor de Cálculo (`calculator.js`):** implementar fórmulas puras de `R$/ml`, `R$/L`, rateio de frete nos 3 modos de simulação e ordenação do ranking.
2. **Fase 2 — Persistência (`storage.js`):** implementar leitura/escrita versionada em `localStorage`, dados de exemplo, exportar/importar JSON e formatação de resumo.
3. **Fase 3 — Interface e Interações (`index.html`, `styles.css`, `app.js`):** construir layout mobile-first, formulário com presets/autocomplete, painel do simulador (Valor X), lista ranqueada, filtros e toasts de feedback.
4. **Fase 4 — Validação e Polimento:** testar casos de borda (vírgula decimal, empate de preços, frete zero vs. frete alto, mobile vs. desktop, persistência ao recarregar).
