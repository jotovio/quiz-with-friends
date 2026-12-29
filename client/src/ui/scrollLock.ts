/*
 * Trava a rolagem da página enquanto há uma janela por cima (modal, quadro de desenho...).
 * Vale para a roda do mouse, o teclado e o arrasto no celular: o corpo da página fica
 * parado no lugar em que estava e, quando a última janela fecha, volta exatamente para lá.
 *
 * Funciona com janelas uma sobre a outra: cada uma pede a trava e devolve ao fechar (ou ao
 * sumir da tela por qualquer motivo); a página só volta a rolar quando todas devolveram.
 */

let holders = 0;
let savedY = 0;
let savedStyle: Partial<CSSStyleDeclaration> = {};

const KEYS = ['position', 'top', 'left', 'right', 'width', 'overflow', 'paddingRight'] as const;

export function lockScroll(): () => void {
  if (typeof document === 'undefined') return () => undefined;
  holders += 1;
  if (holders === 1) {
    const body = document.body.style;
    savedY = window.scrollY;
    savedStyle = Object.fromEntries(KEYS.map((key) => [key, body[key]]));
    // A barra de rolagem some: compensa a largura dela para nada pular para o lado.
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    body.position = 'fixed';
    body.top = `-${savedY}px`;
    body.left = '0';
    body.right = '0';
    body.width = '100%';
    body.overflow = 'hidden';
    if (scrollbar > 0) body.paddingRight = `${scrollbar}px`;
    document.documentElement.dataset.scrollLocked = 'true';
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;
    const body = document.body.style;
    for (const key of KEYS) body[key] = savedStyle[key] ?? '';
    delete document.documentElement.dataset.scrollLocked;
    window.scrollTo({ top: savedY, left: 0, behavior: 'instant' });
  };
}

/** Quantas janelas estão segurando a trava agora (para os testes). */
export function scrollLockHolders(): number {
  return holders;
}
