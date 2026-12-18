/** Comprimento em caracteres visíveis, contando um emoji como um caractere. */
export function textLength(text: string): number {
  return [...text].length;
}

/**
 * Limpa um texto digitado: tira caracteres de controle, junta espaços repetidos
 * e remove espaços das pontas.
 */
export function cleanText(input: string): string {
  return input
    .normalize('NFC')
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Limpa um texto de várias linhas (as perguntas): mantém as quebras de linha que
 * a pessoa digitou, troca outros caracteres de controle por espaço, tira os espaços
 * do fim de cada linha e das pontas do texto, e junta linhas em branco repetidas.
 */
export function cleanMultilineText(input: string): string {
  return (
    input
      .normalize('NFC')
      .replace(/\r\n?/g, '\n')
      .replace(/[^\S\n]*\n/g, '\n')
      // Caracteres de controle, menos a quebra de linha: removê-los é exatamente a intenção.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

/** Chave para comparar nomes: "João", "joao" e " JOÃO " viram a mesma chave. */
export function nameKey(name: string): string {
  return cleanText(name).normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}
