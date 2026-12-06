// Published Efim cues used by proof versions 2 and 3.
export const legacyEfim = [
  {"id":"efim-1","section":"efim","start":95.56,"hit":96.41,"end":96.57,"action":"box","attack":"fire","counter":null,"response":"skull-duck","inputEnd":96.31,"final":false,"defenseOnly":true},
  {"id":"efim-kick","section":"efim","start":96.85,"hit":97.27,"end":97.74,"action":"box","attack":null,"counter":"air-kick","response":"jump-kick","inputEnd":97.17,"final":false,"missResult":"skipped"},
  {"id":"efim-sweep","section":"efim","start":98.12,"hit":98.56,"end":99.15,"action":"box","attack":"sweep","counter":null,"response":"sweep-hop","inputEnd":98.46000000000001,"final":false,"defenseOnly":true,"damage":12},
  {"id":"efim-2","section":"efim","start":99.81,"hit":100.27,"end":100.72,"action":"box","attack":null,"counter":"uppercut","response":"uppercut","inputEnd":100.17,"final":false,"missResult":"skipped"},
  {"id":"efim-eruption-1","section":"efim","start":104.95,"hit":105.41,"end":105.78999999999999,"action":"box","attack":"eruption","counter":null,"response":"fire-retreat","inputEnd":105.31,"final":false,"defenseOnly":true,"damage":18,"successDamage":25,"holdsForFinish":true},
  {"id":"efim-eruption-2","section":"efim","start":105.81,"hit":106.27,"end":106.64999999999999,"action":"box","attack":"eruption","counter":null,"response":"fire-duck","inputEnd":106.17,"final":false,"defenseOnly":true,"requiresSuccess":"efim-eruption-1","damage":18,"successDamage":25,"holdsForFinish":true},
  {"id":"efim-eruption-3","section":"efim","start":106.67,"hit":107.13,"end":107.50999999999999,"action":"box","attack":"eruption","counter":"air-kick","response":"fire-kick","inputEnd":107.03,"final":false,"defenseOnly":false,"requiresSuccess":"efim-eruption-2","damage":18,"successDamage":25,"holdsForFinish":true},
  {"id":"efim-punisher","section":"efim","start":107.68,"hit":107.99,"end":108.47,"action":"box","attack":"air-kick","counter":null,"response":"fire-punisher","inputEnd":107.89,"final":true,"punishFailed":"efim-eruption-3"},
  {"id":"efim-shadow-kick","section":"efim","start":111.39,"hit":111.85,"end":112.18,"action":"box","attack":null,"counter":"air-kick","response":"shadow-kick","inputEnd":111.75,"final":false,"missResult":"skipped","damage":15},
  {"id":"efim-4","section":"efim","start":112.63,"hit":113.56,"end":113.71,"action":"box","attack":"hook","counter":"uppercut","response":"finish","inputEnd":113.46000000000001,"final":true},
];
