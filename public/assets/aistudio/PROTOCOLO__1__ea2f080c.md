# PROTOCOLO DE DESENVOLVIMENTO

> Fusão do que funcionou na Torre Vermelha (disciplina de evidência) com o que
> funcionou no Mito Eve (arquitetura limpa). Cada regra aqui existe porque a
> sua ausência custou tempo real nesta sessão.

---

## 1. Princípios

1. **Compilar não é concluir.** `tsc` limpo e `vite build` OK são pré-requisitos,
   não entrega. A entrega é comportamento medido em jogo real.
2. **Não inventar regra de design.** Se falta uma regra que muda o resultado
   (número, texto, condição, balanceamento), **parar e perguntar**. Nunca
   preencher a lacuna com um palpite.
3. **Uma fase por vez.** Não pular, não juntar. Se uma fase falha no teste,
   parar nela e reportar — não avançar escondendo a falha.
4. **Evidência numérica ou não aconteceu.** "Funciona" não é evidência.
   "Modal 676 px, botão 737/779, fonte 14 px, 0 erros JS" é evidência.
5. **Nunca deixar o trabalho só local.** Commit e push ao fim de cada fase.

---

## 2. Ciclo de uma fase

```
1. Ler o estado atual do código-alvo (não assumir)
2. Se faltar regra de design → PARAR e perguntar
3. Implementar em módulo separado (não inchar o orquestrador)
4. npx tsc --noEmit        → deve dar 0 erros
5. npx vite build          → deve passar
6. Teste Playwright nos 3 viewports obrigatórios
7. Reportar: feito / evidência com números / pendente e por quê
8. Atualizar NOTAS.md e FICHA.md
9. git commit + git push
```

**Viewports obrigatórios:** `412×915` (retrato), `360×640` (retrato pequeno),
`844×390` (paisagem). Um layout que passa nos três passa em qualquer celular.

---

## 3. Documentação — três arquivos, três funções

| Arquivo | Função | Quem lê |
|---|---|---|
| `NOTAS.md` | **Diário**: o que foi feito, com números, fase por fase | O próximo chat |
| `FICHA.md` | **Regras**: o jogo como ele é, não como foi feito | Quem decide design |
| `ESTADO.md` | **Transferência**: o que existe, onde, em que estado | Chat novo, primeiro |

Regra: `NOTAS.md` cresce (nunca apaga histórico). `FICHA.md` é reescrito
quando uma regra muda. `ESTADO.md` é atualizado ao fim de cada fase.

---

## 4. Regras de código

- **Sistemas novos nascem em módulo separado.** `main.ts` orquestra; não
  implementa. Se um arquivo passa de ~300 linhas, dividir.
- **Pastas por domínio**, não por tipo: `core/`, `world/`, `entities/`,
  `combat/`, `ui/`, `input/`.
- **Sem alocação durante a luta.** Projéteis, partículas e números de dano
  saem de pool (`core/pool.ts`).
- **Colisão por AABB no plano XZ**, resolvida por **penetração mínima**
  (empurra pelo eixo de menor penetração). Nunca empurrar pelo eixo errado:
  isso teleporta a entidade através da parede.
- **Sem sombra dinâmica.** Sombra do personagem é círculo escuro no chão.
- **No máximo 1 luz dinâmica.** O resto é cor/emissive nos materiais.
- **Resolução interna dinâmica** (540p–720p), escalando por FPS.
- **Nada de asset externo** nesta fase: geometria e textura procedural.

---

## 5. Regras de teste

- Playwright com `--use-gl=angle --use-angle=swiftshader
  --enable-unsafe-swiftshader`.
- **SwiftShader roda a ~5–15 FPS e o tempo simulado anda devagar.** Um teste
  que espera 1 s pode não ver nada acontecer. Esperar 3–5 s por observação, ou
  forçar o estado pelo hook de debug.
- **Hook de debug exposto** (`window.__tv`, `window.__mito`) com getters para
  estado, entidades e ações. Sem ele, não há como testar combate de forma
  determinística.
- **Verificar nomes de campo antes de escrever o teste.** `vida`/`vidaMax`, não
  `hp`. `grupo.position`, não `malha.position`. Um teste com nome errado falha
  por motivo falso e queima uma rodada inteira.
- **Testar o caminho real**, não um atalho. Spawnar pelo motor (`spawnTimer = 0`)
  em vez de chamar a função interna direto — senão o teste prova a função, não
  a integração.

---

## 6. Regras de git

- Branch `main`. Um commit por fase, mensagem `feat: <o que a fase entregou>`.
- `.gitignore` com `node_modules`, `dist`, `*.local`.
- **Tempo real é regra do usuário.** Commit **e push ao fim de cada etapa
  verificável** — não ao fim da fase, ao fim de cada passo. Nada fica só na
  máquina.
- **Push confirmado, não presumido.** Ler a saída do comando antes de declarar
  a etapa salva. "Deve ter subido" não é evidência.
- **Nunca pedir senha ou token no chat.** Se o push pedir autenticação, parar e
  pedir para o usuário conectar o GitHub pelo app. Autenticação pendente é
  bloqueio de trabalho, não detalhe a resolver depois.
- Se o repositório não existir, dizer exatamente o que criar (nome, público,
  sem README inicial) e continuar o trabalho local enquanto isso.

---

## 7. Anti-padrões — o que custou tempo aqui

| Anti-padrão | O que aconteceu | Regra que resolve |
|---|---|---|
| `str.replace` sem verificar se casou | Edição "aplicada" que não mudou nada; descoberta só no teste | **Sempre conferir** o retorno do replace ou usar `assert` |
| `get x() { return this.y }` dentro de objeto literal | `this` aponta para o objeto, não para a classe → `undefined` | Usar arrow function: `x: () => this.y` |
| Atribuição solta no corpo da classe | `window.__tv = {...}` fora de método → erro de sintaxe | Toda atribuição vive dentro de um método |
| Processo antigo ocupando a porta | Teste conectou num servidor velho e viu código sem as mudanças | `pkill` antes, ou usar porta nova e confirmar |
| HMR não aplica mudança estrutural | Classe reescrita, navegador com a versão antiga | Reiniciar o servidor após mudança em `main.ts` |
| `write_file` falhando (`path invalid_type`) | Ferramenta indisponível no meio do trabalho | Criar arquivo via `bash` com heredoc |
| Teste com seletor que não existe | `getElementById('start-btn')` → `null` | Procurar por texto: `find(b => b.textContent.includes('Iniciar'))` |
| Escopo crescendo sem decisão | 7 fases → 10 fases → fusão de projetos | Toda expansão de escopo é **pergunta**, não inferência |

---

## 8. Ordem de trabalho recomendada

1. **Decidir a direção** (A/B/C/D em `VIABILIDADE-NARRATIVA.md`).
2. **Desbloquear o push** do projeto-base (repo + auth).
3. **Portar 1 sistema por vez**, testando cada um antes do próximo.
4. Nunca portar 12 mil linhas de uma vez.

---

## 9. Definição de pronto

Uma fase está pronta quando:

- [ ] `tsc --noEmit` com 0 erros
- [ ] `vite build` passando
- [ ] Playwright nos 3 viewports com **0 erros JS**
- [ ] Evidência numérica do comportamento novo (não só "abriu")
- [ ] `NOTAS.md` e `FICHA.md` atualizados
- [ ] Commit feito **e push confirmado**
