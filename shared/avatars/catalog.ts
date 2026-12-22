/**
 * Catálogo de avatares. Para adicionar um personagem, cor ou acessório novo,
 * basta incluir uma entrada aqui e desenhar a peça no cliente.
 */
export const AVATAR_BASES = [
  { id: 'redondo', label: 'Redondo' },
  { id: 'gatinho', label: 'Gatinho' },
  { id: 'ursinho', label: 'Ursinho' },
  { id: 'fantasminha', label: 'Fantasminha' },
  { id: 'coelhinho', label: 'Coelhinho' },
  { id: 'sapinho', label: 'Sapinho' },
  { id: 'robozinho', label: 'Robozinho' },
] as const;

export const AVATAR_COLORS = [
  { id: 'laranja', label: 'Laranja', hex: '#F59E2B' },
  { id: 'verde', label: 'Verde', hex: '#3DAE6B' },
  { id: 'azul', label: 'Azul', hex: '#3B7DD8' },
  { id: 'roxo', label: 'Roxo', hex: '#8A5CD1' },
  { id: 'vermelho', label: 'Vermelho', hex: '#E8483B' },
  { id: 'rosa', label: 'Rosa', hex: '#EC6FA9' },
  { id: 'amarelo', label: 'Amarelo', hex: '#F7C631' },
  { id: 'turquesa', label: 'Turquesa', hex: '#2BB5A8' },
  { id: 'marrom', label: 'Marrom', hex: '#A0703F' },
  { id: 'menta', label: 'Menta', hex: '#7FD8B8' },
  { id: 'lilas', label: 'Lilás', hex: '#C39BEA' },
  { id: 'coral', label: 'Coral', hex: '#FF8A6B' },
  { id: 'cinza', label: 'Cinza', hex: '#9A97A3' },
] as const;

/** Acessórios, separados entre os que vão na cabeça e os que vão no rosto. */
export const AVATAR_ACCESSORIES = [
  { id: 'nenhum', label: 'Nenhum', group: 'nenhum' },
  { id: 'chapeu', label: 'Chapéu', group: 'cabeca' },
  { id: 'oculos', label: 'Óculos', group: 'rosto' },
  { id: 'coroa', label: 'Coroa', group: 'cabeca' },
  { id: 'laco', label: 'Laço', group: 'cabeca' },
  { id: 'bone', label: 'Boné', group: 'cabeca' },
  { id: 'fone', label: 'Fone', group: 'cabeca' },
  { id: 'flor', label: 'Flor', group: 'cabeca' },
  { id: 'bigode', label: 'Bigode', group: 'rosto' },
  { id: 'oculos-escuros', label: 'Óculos escuros', group: 'rosto' },
  { id: 'sardas', label: 'Sardas', group: 'rosto' },
  { id: 'mascara', label: 'Máscara', group: 'rosto' },
  { id: 'curativo', label: 'Curativo', group: 'rosto' },
] as const;

export type AvatarAccessoryGroup = (typeof AVATAR_ACCESSORIES)[number]['group'];

export type AvatarBaseId = (typeof AVATAR_BASES)[number]['id'];
export type AvatarColorId = (typeof AVATAR_COLORS)[number]['id'];
export type AvatarAccessoryId = (typeof AVATAR_ACCESSORIES)[number]['id'];

export interface AvatarChoice {
  base: AvatarBaseId;
  color: AvatarColorId;
  accessory: AvatarAccessoryId;
}

export const DEFAULT_AVATAR: AvatarChoice = {
  base: 'redondo',
  color: 'laranja',
  accessory: 'nenhum',
};

/** Confere se cada peça do avatar existe no catálogo. */
export function isValidAvatar(avatar: {
  base: string;
  color: string;
  accessory: string;
}): avatar is AvatarChoice {
  return (
    AVATAR_BASES.some((item) => item.id === avatar.base) &&
    AVATAR_COLORS.some((item) => item.id === avatar.color) &&
    AVATAR_ACCESSORIES.some((item) => item.id === avatar.accessory)
  );
}
