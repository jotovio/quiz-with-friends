# ADR 0005 — Exportar e importar a sala (`.quizpack`)

- **Status:** aceita
- **Data:** 2026-12-18

## Contexto

O administrador quer preparar as perguntas antes da festa e reaproveitar a mesma sala depois.
Como nada é guardado no servidor (ADR 0001), a configuração precisa sair num arquivo.

## Decisão

**Formato.** O `.quizpack` é um JSON com `format: "quizpack"`, `version`, `metadata`
(`application`, `appVersion`, `exportedAt`) e `room` (`name`, `hostName`, `settings` e
`questions` com `order` e `text`). Jogadores, respostas, votos, pontos e tokens nunca vão no
arquivo. O código fica em `shared/quizpack/quizpack.ts`.

**Textos idênticos.** Exportar e importar não corrige nem reformata nada: espaços, acentos, emoji
e quebras de linha voltam exatamente como foram escritos. A limpeza acontece só ao criar a sala,
como em qualquer pergunta digitada.

**Arquivo não confiável.** A leitura segue esta ordem e para no primeiro problema:

1. tamanho máximo de 256 KB, conferido antes de ler o conteúdo;
2. `JSON.parse` com recusa das chaves `__proto__`, `constructor` e `prototype`;
3. `format` e `version` (versão mais nova que a do jogo é recusada com aviso para atualizar);
4. migrações em sequência, da versão do arquivo até a atual;
5. esquema Zod estrito em todos os níveis: campo a mais, tipo errado, limite do jogo excedido,
   ordem com lacunas ou caracteres de controle recusam o arquivo inteiro.

O nome e a extensão do arquivo não são considerados. Nada é executado nem interpretado como HTML:
o React mostra os textos como texto puro.

**Importação atômica.** O arquivo é lido e validado por inteiro antes de qualquer mudança. O
administrador vê um resumo e, se o editor já tiver algo escrito, um aviso de que será
substituído. Só depois da confirmação o rascunho é trocado de uma vez. Importar nunca cria sala.

**Versões.** Hoje o formato está na versão 1. Quando um campo novo entrar (por exemplo, o tempo
para responder), a versão sobe e uma migração preenche o valor padrão nos arquivos antigos.
