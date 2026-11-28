export const premiacoes = Object.freeze({
  ouro: 'Medalhistas de ouro',
  prata: 'Medalhistas de prata',
  bronze: 'Medalhistas de bronze',
  mencao: 'Menções honrosas'
});

export const rotulosPremiacao = Object.freeze({
  ouro: 'Medalha de ouro',
  prata: 'Medalha de prata',
  bronze: 'Medalha de bronze',
  mencao: 'Menção honrosa'
});

export const normalizar = texto => texto.normalize('NFD')
  .replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
