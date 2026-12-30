import type { PackId } from '../game/types';

/*
 * Pacotes temáticos do banco de perguntas. Cada pergunta do banco pertence a um ou mais
 * pacotes; o administrador escolhe quais quer usar ao sortear, completar ou criar uma partida
 * rápida. Para criar um pacote novo, basta acrescentar o id em PackId (shared/game/types.ts),
 * uma entrada aqui e as perguntas em shared/questions/pack-questions.ts.
 */

export interface PackInfo {
  id: PackId;
  name: string;
  /** Uma frase para a escolha dos pacotes. */
  description: string;
}

export const PACKS: readonly PackInfo[] = [
  {
    id: 'geral',
    name: 'Geral',
    description: 'O banco clássico: humor leve e absurdos para qualquer roda.',
  },
  {
    id: 'amigos',
    name: 'Amigos',
    description: 'Festas, viagens, histórias constrangedoras e as manias da turma.',
  },
  {
    id: 'familia',
    name: 'Família',
    description: 'Almoço de domingo, tios, primos e o grupo da família.',
  },
  {
    id: 'faculdade',
    name: 'Faculdade',
    description: 'Provas, professores, trabalhos em grupo e vida de estudante.',
  },
  {
    id: 'trabalho',
    name: 'Trabalho',
    description: 'Reuniões, chefes, colegas e o caos do escritório.',
  },
];

export const PACK_IDS: readonly PackId[] = PACKS.map((pack) => pack.id);

export function packName(id: PackId): string {
  return PACKS.find((pack) => pack.id === id)?.name ?? id;
}
