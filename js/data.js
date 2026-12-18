// Contenu pédagogique.
// Une phrase = groupes séparés par " / ". ":L" lieu, ":T" temps, ":M" manière.
// "*" marque le groupe ciblé (jeu « Classe »).

export const TYPES = {
  L: { q: 'Où ?', n: 'lieu', c: '#10b981' },
  T: { q: 'Quand ?', n: 'temps', c: '#3b82f6' },
  M: { q: 'Comment ?', n: 'manière', c: '#f59e0b' },
};

export const MECHS = {
  repere:   { tag: 'Repère',   consigne: 'Clique sur les compléments circonstanciels, puis valide.' },
  type:     { tag: 'Classe',   consigne: 'Le groupe en couleur répond à quelle question ?' },
  supprime: { tag: 'Supprime', consigne: 'Quel groupe peut-on supprimer ?' },
  deplace:  { tag: 'Déplace',  consigne: 'Quel groupe peut-on placer en début de phrase ?' },
  complete: { tag: 'Complète', consigne: '' },
  tri:      { tag: 'Range',    consigne: 'Range chaque pièce dans le bon coffre.' },
  vraifaux: { tag: 'Vrai ou faux ?', consigne: '' },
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
    ],
  },
  {
    id: 'avarice', name: "L'Avarice", emoji: '💰', color: '#eab308', mech: 'tri',
    items: [
      { coins: [
        'sous son matelas:L', 'chaque samedi:T', 'en cachette:M',
        'dans sa tirelire:L', 'avant Noël:T', 'avidement:M',
        'à la banque:L', 'la nuit:T', 'sans partager:M',
      ] },
    ],
  },
  {
    id: 'envie', name: "L'Envie", emoji: '💚', color: '#22c55e', mech: 'deplace',
    items: [
      { s: 'Inès / regarde / la trousse de Clara / avec jalousie:M' },
      { s: 'Adam / fixe / les baskets de Yanis / depuis ce matin:T' },
      { s: 'Zoé / envie / la note de Malo / en silence:M' },
    ],
  },
  {
    id: 'colere', name: 'La Colère', emoji: '😡', color: '#ef4444', mech: 'supprime',
    items: [
      { s: 'Hugo / claque / la porte / avec rage:M' },
      { s: 'dans le couloir:L / Emma / bouscule / ses camarades' },
      { s: 'Noah / casse / sa règle / pendant le contrôle:T' },
    ],
  },
  {
    id: 'luxure', name: 'La Luxure', emoji: '💌', color: '#ec4899', mech: 'vraifaux',
    items: [
      { q: 'Un CC peut souvent être supprimé.', a: true },
      { q: 'Un CC répond à la question « Qui ? ».', a: false, note: '« Qui ? » permet de trouver le sujet.' },
      { q: 'Un CC peut être déplacé dans la phrase.', a: true },
      { q: 'Une phrase ne contient jamais plus d’un CC.', a: false, note: '« Le soir, Tom écrit à Léa en secret. » → 2 CC' },
      { q: '« Avec tendresse » est un CC de manière.', a: true, note: 'Comment ? → avec tendresse' },
      { q: '« Sous la fenêtre de Léa » est un CC de temps.', a: false, note: 'Où ? → CC de lieu' },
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
    ],
  },
  {
    id: 'paresse', name: 'La Paresse', emoji: '😴', color: '#60a5fa', mech: 'repere',
    items: [
      { s: 'chaque matin:T / Théo / dort / au fond de la classe:L' },
      { s: 'Jules / bâille / bruyamment:M / pendant le cours de maths:T' },
      { s: 'depuis lundi:T / Lina / laisse / ses devoirs / sous son lit:L' },
    ],
  },
];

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
