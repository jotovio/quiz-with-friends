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

/** Chave para comparar nomes: "João", "joao" e " JOÃO " viram a mesma chave. */
export function nameKey(name: string): string {
  return cleanText(name).normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}
