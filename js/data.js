// Contenu pédagogique.
// Une phrase = groupes séparés par " / ".
// ":L" lieu, ":T" temps, ":M" manière, ":C" cause, ":B" but.
// "*" marque le groupe ciblé.

export const TYPES = {
  L: { q: 'Où ?', n: 'lieu', c: '#10b981' },
  T: { q: 'Quand ?', n: 'temps', c: '#3b82f6' },
  M: { q: 'Comment ?', n: 'manière', c: '#f59e0b' },
  C: { q: 'Pourquoi ?', n: 'cause', c: '#8b5cf6' },
  B: { q: 'Dans quel but ?', n: 'but', c: '#ec4899' },
};
export const TYPE_KEYS = ['L', 'T', 'M', 'C', 'B'];

export const MECHS = {
  repere:   { tag: 'Repère',   consigne: 'Quels groupes sont des compléments circonstanciels ?' },
  type:     { tag: 'Classe',   consigne: 'Le groupe en couleur répond à quelle question ?' },
  supprime: { tag: 'Supprime', consigne: 'Quel groupe peut-on supprimer ?' },
  deplace:  { tag: 'Déplace',  consigne: 'Quel groupe peut-on placer en début de phrase ?' },
  complete: { tag: 'Complète', consigne: '' },
  tri:      { tag: 'Range',    consigne: 'Dans quel coffre range-t-on la pièce ?' },
  vraifaux: { tag: 'Vrai ou faux ?', consigne: 'Vrai ou faux ?' },
};

export const SINS = [
  {
    id: 'orgueil', name: "L'Orgueil", emoji: '👑', color: '#a855f7', mech: 'complete',
    items: [
      { s: 'Lucas / admire son reflet / ___', ask: 'T',
        opts: ['toutes les cinq minutes:T', 'fièrement:M', 'dans la vitre:L'] },
      { s: 'Chloé / présente son exposé / ___', ask: 'M',
        opts: ['avec arrogance:M', 'ce matin:T', 'devant la classe:L'] },
      { s: 'Ryan / montre sa médaille / ___', ask: 'L',
        opts: ['dans la cour:L', 'depuis hier:T', 'avec fierté:M'] },
      { s: 'Ryan / refuse l’aide de Tom / ___', ask: 'C',
        opts: ['par fierté:C', 'dans le couloir:L', 'pour gagner seul:B'] },
      { s: 'Chloé / lève la main / ___', ask: 'B',
        opts: ['par orgueil:C', 'pour se faire remarquer:B', 'toutes les deux minutes:T'] },
    ],
  },
  {
    id: 'avarice', name: "L'Avarice", emoji: '💰', color: '#eab308', mech: 'tri',
    items: [
      { s: 'Gaspard / cache / son argent / sous son matelas:L*' },
      { s: 'chaque samedi:T* / Gaspard / compte / ses pièces' },
      { s: 'Gaspard / mange / son goûter / en cachette:M*' },
      { s: 'Gaspard / ne prête jamais / ses feutres / par avarice:C*' },
      { s: 'Gaspard / garde / ses bonbons / pour les revendre:B*' },
    ],
  },
  {
    id: 'envie', name: "L'Envie", emoji: '💚', color: '#22c55e', mech: 'deplace',
    items: [
      { s: 'Inès / regarde / la trousse de Clara / avec jalousie:M' },
      { s: 'Adam / fixe / le stylo de Yanis / depuis ce matin:T' },
      { s: 'Zoé / envie / la note de Malo / en silence:M' },
      { s: 'Adam / copie / la coiffure de Yanis / par jalousie:C' },
      { s: 'Lou / révise / ses leçons / pour battre Clara:B' },
    ],
  },
  {
    id: 'colere', name: 'La Colère', emoji: '😡', color: '#ef4444', mech: 'supprime',
    items: [
      { s: 'Hugo / claque / la porte / avec rage:M' },
      { s: 'dans le couloir:L / Emma / bouscule / ses camarades' },
      { s: 'Noah / casse / sa règle / pendant le contrôle:T' },
      { s: 'Lucas / déchire / son dessin / de colère:C' },
      { s: 'Léon / jette / sa trousse / pour se défouler:B' },
    ],
  },
  {
    id: 'luxure', name: 'La Luxure', emoji: '💌', color: '#ec4899', mech: 'vraifaux',
    items: [
      { q: 'Un CC peut souvent être supprimé.', a: true },
      { q: 'Un CC répond à la question « Qui ? ».', a: false, note: '« Qui ? » permet de trouver le sujet.' },
      { q: 'Un CC peut être déplacé dans la phrase.', a: true },
      { q: 'Une phrase ne contient jamais plus d’un CC.', a: false, note: '« Le soir, Tom écrit à Léa en secret. » → 2 CC' },
      { q: '« Avec tendresse » est un CC de manière.', a: true },
      { q: '« Sous la fenêtre de Léa » est un CC de temps.', a: false, note: 'C’est un CC de lieu.' },
      { q: 'Dans « Tom chante pour plaire à Léa », « pour plaire à Léa » est un CC de but.', a: true },
      { q: 'Dans « Tom rougit par timidité », « par timidité » est un CC de manière.', a: false, note: 'C’est un CC de cause.' },
    ],
  },
  {
    id: 'gourmandise', name: 'La Gourmandise', emoji: '🍩', color: '#f97316', mech: 'type',
    items: [
      { s: 'Max / dévore / trois croissants / à la récréation:T*' },
      { s: 'Nina / cache / des bonbons / dans sa trousse:L*' },
      { s: 'Léo / mange / son goûter / avec gourmandise:M*' },
      { s: 'à la cantine:L* / Sami / reprend / des frites' },
      { s: 'le soir:T* / Adèle / vide / le frigo' },
      { s: 'Max / avale / trois parts de gâteau / par gourmandise:C*' },
      { s: 'Léo / court / à la cantine / pour avoir des frites:B*' },
    ],
  },
  {
    id: 'paresse', name: 'La Paresse', emoji: '😴', color: '#60a5fa', mech: 'repere',
    items: [
      { s: 'chaque matin:T / Théo / dort / au fond de la classe:L' },
      { s: 'Jules / bâille / bruyamment:M / pendant le cours de maths:T' },
      { s: 'depuis lundi:T / Lina / laisse / ses devoirs / sous son lit:L' },
      { s: 'à cause de sa paresse:C / Malo / rate / le bus' },
      { s: 'Sacha / s’allonge / sur le banc:L / pour faire la sieste:B' },
    ],
  },
];

export const TEAM_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#64748b'];

export function parseGroups(s) {
  return s.split(' / ').map((raw, k) => {
    const target = raw.endsWith('*');
    const [t, cc] = raw.replace('*', '').split(':');
    return { k, t, cc: cc || null, target, slot: t === '___' };
  });
}

export function parseOpt(o) {
  const [t, cc] = o.split(':');
  return { t, cc };
}
