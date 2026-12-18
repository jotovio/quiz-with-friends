import { describe, expect, it } from 'vitest';
import { cleanMultilineText, cleanText } from '../../../shared/game/text';
import { act, host, newGame } from './helpers';

describe('textos das perguntas', () => {
  it('mantém as quebras de linha digitadas', () => {
    expect(cleanMultilineText('Primeira linha\nSegunda linha')).toBe(
      'Primeira linha\nSegunda linha',
    );
  });

  it('normaliza quebras do Windows, tira espaços do fim das linhas e junta linhas vazias', () => {
    expect(cleanMultilineText('  Um   \r\nDois\r\n\r\n\r\n\r\nTrês  ')).toBe('Um\nDois\n\nTrês');
  });

  it('troca outros caracteres de controle por espaço', () => {
    expect(cleanMultilineText('a\tb\u0007c')).toBe('a b c');
  });

  it('respostas e apelidos continuam em uma linha só', () => {
    expect(cleanText('linha\num')).toBe('linha um');
  });

  it('a pergunta criada ou editada na sala guarda as quebras de linha', () => {
    let state = newGame(1);
    state = act(state, host, {
      type: 'edit_question',
      questionId: 'q1',
      text: 'Complete a frase:\n"Eu nunca..."',
    });
    expect(state.questions[0]?.text).toBe('Complete a frase:\n"Eu nunca..."');
  });
});
