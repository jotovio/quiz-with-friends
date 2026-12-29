import { useEffect } from 'react';
import type { ThemeId } from '../../../../shared/game/types';

/*
 * Tema visual aplicado à página inteira pelo atributo data-theme do <html> (as cores ficam em
 * styles.css). O último tema usado fica guardado no aparelho, para a página já abrir com ele
 * antes de a sala responder.
 */

const KEY = 'qwf:theme';
const THEME_IDS: readonly ThemeId[] = ['notebook', 'chalkboard', 'kraft', 'blueprint'];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** Último tema usado neste aparelho (o caderno, se nenhum). */
export function lastTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(KEY);
    return isThemeId(saved) ? saved : 'notebook';
  } catch {
    return 'notebook';
  }
}

export function applyTheme(theme: ThemeId): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Sem armazenamento (modo privado restrito): o tema vale só nesta página.
  }
}

/** Aplica o tema da sala (ou da tela) enquanto o componente estiver na tela. */
export function useTheme(theme: ThemeId | null | undefined): void {
  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);
}

/** Nome e descrição de cada tema, para a escolha na criação da sala. */
export const THEME_INFO: Record<ThemeId, { name: string; description: string }> = {
  notebook: { name: 'Caderno', description: 'A folha pautada de sempre, com margem vermelha.' },
  chalkboard: { name: 'Quadro-negro', description: 'Lousa verde, giz e bilhetes presos nela.' },
  kraft: { name: 'Papel Kraft', description: 'Papel pardo, folhas brancas e tinta escura.' },
  blueprint: { name: 'Planta Azul', description: 'Azul de projeto com grade quadriculada.' },
};

export const THEME_LIST: readonly ThemeId[] = THEME_IDS;
