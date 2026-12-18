/**
 * Catálogo de avatares. Para adicionar um personagem, cor ou acessório novo,
 * basta incluir uma entrada aqui e desenhar a peça no cliente.
 */
export const AVATAR_BASES = [
  { id: 'redondo', label: 'Redondo' },
  { id: 'gatinho', label: 'Gatinho' },
  { id: 'ursinho', label: 'Ursinho' },
  { id: 'fantasminha', label: 'Fantasminha' },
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
] as const;

export const AVATAR_ACCESSORIES = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'chapeu', label: 'Chapéu' },
  { id: 'oculos', label: 'Óculos' },
  { id: 'coroa', label: 'Coroa' },
  { id: 'laco', label: 'Laço' },
  { id: 'bone', label: 'Boné' },
  { id: 'fone', label: 'Fone' },
  { id: 'flor', label: 'Flor' },
  { id: 'bigode', label: 'Bigode' },
] as const;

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
