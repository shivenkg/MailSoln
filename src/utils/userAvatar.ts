import { UserGender } from '../types';

const FEMALE_FIRST_NAMES = new Set([
  'claire',
  'elena',
  'samira',
  'priya',
  'hannah',
  'nadia',
  'sarah',
  'maya',
  'sophia',
  'emma',
  'olivia',
  'ava',
  'isabella',
  'mia',
  'amelia',
  'harper',
  'evelyn',
  'abigail',
  'emily',
  'elizabeth',
  'camila',
  'luna',
  'sofia',
  'avery',
  'mila',
  'aria',
  'scarlett',
  'penelope',
  'layla',
  'chloe',
  'victoria',
  'madison',
  'eleanor',
  'grace',
  'nora',
  'riley',
  'zoey',
  'hannah',
  'hazel',
  'lily',
  'ellie',
  'violet',
  'lillian',
  'zoe',
  'stella',
  'aurora',
  'natalie',
  'emilia',
  'everly',
  'leah',
  'aubrey',
  'willow',
  'addison',
  'lucy',
  'audrey',
  'bella',
  'nova',
  'brooklyn',
  'paisley',
  'savannah',
  'claire',
  'skylar',
  'isla',
  'genesis',
  'naomi',
  'elena',
  'caroline',
  'eliana',
  'anna',
  'maya',
  'valentina',
  'ruby',
  'kennedy',
  'ivy',
  'ariana',
  'aaliyah',
  'cora',
  'madelyn',
  'alice',
  'kinsley',
  'hailey',
  'gabriella',
  'allison',
  'gianna',
  'serenity',
  'samantha',
  'sarah',
  'autumn',
  'quinn',
  'eva',
  'piper',
  'sophie',
  'sadie',
  'delilah',
  'josephine',
  'nevaeh',
  'adeline',
  'arya',
  'emery',
  'lydia',
  'clara',
  'vivian',
  'madeline',
  'peyton',
  'julia',
  'rachel',
  'ananya',
  'divya',
  'meera',
  'kavya',
  'fatima',
  'aisha',
  'yasmin',
  'leila',
  'mei',
  'yuki',
  'jiwoo',
  'minji',
  'ingrid',
  'astrid',
  'freja',
  'camille',
  'chloe',
  'juliette',
  'charlotte',
  'amara',
  'zuri',
  'nia',
]);

const MALE_FIRST_NAMES = new Set([
  'marcus',
  'david',
  'jordan',
  'arthur',
  'malcolm',
  'lukas',
  'martin',
  'devon',
  'liam',
  'noah',
  'oliver',
  'elijah',
  'JAMES',
  'james',
  'william',
  'benjamin',
  'lucas',
  'henry',
  'theodore',
  'jack',
  'levi',
  'alexander',
  'jackson',
  'mateo',
  'daniel',
  'michael',
  'mason',
  'sebastian',
  'ethan',
  'logan',
  'owen',
  'samuel',
  'jacob',
  'asher',
  'aiden',
  'john',
  'joseph',
  'wyatt',
  'david',
  'leo',
  'luke',
  'julian',
  'hudson',
  'grayson',
  'matthew',
  'ezra',
  'gabriel',
  'carter',
  'isaac',
  'jayden',
  'luca',
  'anthony',
  'dylan',
  'lincoln',
  'thomas',
  'maverick',
  'elias',
  'josiah',
  'charles',
  'caleb',
  'christopher',
  'ezekiel',
  'miles',
  'henry',
  'andrew',
  'joshua',
  'nathan',
  'ryan',
  'adrian',
  'christian',
  'nolan',
  'easton',
  'eli',
  'landon',
  'colton',
  'roman',
  'axel',
  'brooks',
  'jonathan',
  'robert',
  'jameson',
  'ian',
  'everett',
  'greyson',
  'wesley',
  'jeremiah',
  'hunter',
  'leonardo',
  'kai',
  'arjun',
  'rohan',
  'vikram',
  'rahul',
  'shiven',
  'aarav',
  'vihaan',
  'aditya',
  'siddharth',
  'omar',
  'tariq',
  'karim',
  'zayd',
  'kenji',
  'hiroshi',
  'wei',
  'chen',
  'jin',
  'carlos',
  'diego',
  'javier',
  'rafael',
  'stefan',
  'henrik',
  'soren',
  'kwame',
  'kofi',
  'chidi',
]);

export const USER_GENDER_OPTIONS: UserGender[] = [
  'Female',
  'Male',
  'Non-Binary',
  'Prefer not to say',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function extractFirstNameToken(fullName: string): string {
  const cleaned = fullName
    .trim()
    .replace(/^(dr\.?|prof\.?|mr\.?|mrs\.?|ms\.?|mx\.?)\s+/i, '');
  const parts = cleaned.split(/\s+/);
  return (parts[0] ?? '').toLowerCase().replace(/[^a-z]/g, '');
}

export function inferGenderFromName(
  name: string,
  explicitGender?: UserGender
): UserGender {
  if (explicitGender) return explicitGender;
  const first = extractFirstNameToken(name);
  if (FEMALE_FIRST_NAMES.has(first)) return 'Female';
  if (MALE_FIRST_NAMES.has(first)) return 'Male';
  // Heuristic fallback for common endings if name is unknown
  if (first.endsWith('a') || first.endsWith('ia') || first.endsWith('elle') || first.endsWith('ine')) {
    return 'Female';
  }
  return 'Male';
}

export function getInitialsFromName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/^(dr\.?|prof\.?|mr\.?|mrs\.?|ms\.?|mx\.?)\s+/i, '');
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

const BG_THEMES = [
  { bgStart: '#1e3a8a', bgEnd: '#3b82f6', suit: '#0f172a', accent: '#60a5fa' },
  { bgStart: '#065f46', bgEnd: '#10b981', suit: '#064e3b', accent: '#34d399' },
  { bgStart: '#312e81', bgEnd: '#6366f1', suit: '#1e1b4b', accent: '#818cf8' },
  { bgStart: '#701a75', bgEnd: '#d946ef', suit: '#4a044e', accent: '#f0abfc' },
  { bgStart: '#7c2d12', bgEnd: '#f97316', suit: '#431407', accent: '#fdba74' },
  { bgStart: '#134e4a', bgEnd: '#14b8a6', suit: '#042f2e', accent: '#5eead4' },
  { bgStart: '#881337', bgEnd: '#f43f5e', suit: '#4c0519', accent: '#fda4af' },
  { bgStart: '#1e293b', bgEnd: '#475569', suit: '#0f172a', accent: '#94a3b8' },
];

const SKIN_TONES = [
  { base: '#FDE2C8', shadow: '#EABFA0' },
  { base: '#F5CBA7', shadow: '#D9A77F' },
  { base: '#E0AC69', shadow: '#C28B48' },
  { base: '#C68642', shadow: '#A16627' },
  { base: '#8D5524', shadow: '#6B3D14' },
];

const HAIR_COLORS = [
  '#1C1917', // Jet Black
  '#3E2723', // Espresso Brown
  '#5D4037', // Warm Chestnut
  '#8D4004', // Auburn
  '#B4833E', // Golden Blonde
  '#374151', // Silver Charcoal
];

/**
 * Generates a deterministic SVG portrait data URI customized to the mailbox name and gender.
 */
export function buildMailboxAvatar(name: string, explicitGender?: UserGender): string {
  const safeName = (name || 'Mailbox User').trim();
  const gender = inferGenderFromName(safeName, explicitGender);
  const hash = hashString(`${safeName.toLowerCase()}::${gender}`);

  const bg = BG_THEMES[(hash >>> 0) % BG_THEMES.length] ?? BG_THEMES[0];
  const skin = SKIN_TONES[(hash >>> 3) % SKIN_TONES.length] ?? SKIN_TONES[0];
  const hair = HAIR_COLORS[(hash >>> 6) % HAIR_COLORS.length] ?? HAIR_COLORS[0];
  const initials = getInitialsFromName(safeName);

  let hairBackSvg = '';
  let hairFrontSvg = '';
  let outfitSvg = '';
  let faceDetailsSvg = '';

  if (gender === 'Female') {
    const hairStyle = (hash >>> 9) % 2;
    hairBackSvg =
      hairStyle === 0
        ? `<path d="M26 42 C24 68 25 88 30 98 L70 98 C75 88 76 68 74 42 C72 22 62 15 50 15 C38 15 28 22 26 42 Z" fill="${hair}" />`
        : `<path d="M27 40 C22 62 28 84 34 94 L66 94 C72 84 78 62 73 40 C70 21 61 15 50 15 C39 15 30 21 27 40 Z" fill="${hair}" />`;

    hairFrontSvg = `<path d="M29 41 C31 27 41 22 50 22 C60 22 68 28 71 41 C65 34 57 30 48 31 C40 31 33 35 29 41 Z" fill="${hair}" />`;

    outfitSvg = `
      <path d="M16 100 C18 79 31 71 50 71 C69 71 82 79 84 100 Z" fill="${bg.suit}" />
      <path d="M40 71 L50 86 L60 71 Z" fill="${skin.base}" />
      <path d="M37 72 L50 88 L63 72" fill="none" stroke="${bg.accent}" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="32" cy="51" r="1.7" fill="#FBBF24" />
      <circle cx="68" cy="51" r="1.7" fill="#FBBF24" />
    `;

    faceDetailsSvg = `
      <circle cx="43" cy="45" r="1.8" fill="#1E293B" />
      <circle cx="57" cy="45" r="1.8" fill="#1E293B" />
      <path d="M39.5 41.5 Q43 39.8 46 41.2" fill="none" stroke="${hair}" stroke-width="1.3" stroke-linecap="round" />
      <path d="M54 41.2 Q57 39.8 60.5 41.5" fill="none" stroke="${hair}" stroke-width="1.3" stroke-linecap="round" />
      <path d="M45 55 Q50 58.8 55 55" fill="none" stroke="#BE123C" stroke-width="1.8" stroke-linecap="round" />
    `;
  } else if (gender === 'Male') {
    const hasBeard = (hash >>> 10) % 3 === 0;
    hairBackSvg = '';
    hairFrontSvg = `
      <path d="M30 41 C29 24 38 17 50 17 C62 17 71 24 70 41 C67 31 60 27 50 27 C40 27 33 31 30 41 Z" fill="${hair}" />
    `;

    outfitSvg = `
      <path d="M14 100 C16 78 30 70 50 70 C70 70 84 78 86 100 Z" fill="${bg.suit}" />
      <path d="M42 70 L50 88 L58 70 Z" fill="#F8FAFC" />
      <path d="M48 75 L52 75 L53 93 L50 97 L47 93 Z" fill="${bg.accent}" />
      <path d="M37 70 L45 86 M63 70 L55 86" stroke="#334155" stroke-width="1.6" stroke-linecap="round" />
    `;

    faceDetailsSvg = `
      <circle cx="43" cy="45" r="1.8" fill="#0F172A" />
      <circle cx="57" cy="45" r="1.8" fill="#0F172A" />
      <path d="M39 41.2 L46.5 41.5" fill="none" stroke="${hair}" stroke-width="1.7" stroke-linecap="round" />
      <path d="M53.5 41.5 L61 41.2" fill="none" stroke="${hair}" stroke-width="1.7" stroke-linecap="round" />
      ${
        hasBeard
          ? `<path d="M35 51 C36 61 43 65 50 65 C57 65 64 61 65 51 C62 56 56 59 50 59 C44 59 38 56 35 51 Z" fill="${hair}" fill-opacity="0.72" />`
          : ''
      }
      <path d="M45.5 55.2 Q50 57.8 54.5 55.2" fill="none" stroke="#7C2D12" stroke-width="1.6" stroke-linecap="round" />
    `;
  } else {
    // Non-Binary or Prefer not to say: modern styled executive silhouette with badge
    hairBackSvg = `<path d="M29 39 C28 23 37 16 50 16 C63 16 72 23 71 39 L69 52 L31 52 Z" fill="${hair}" />`;
    hairFrontSvg = `<path d="M31 40 C34 28 43 24 53 25 C61 26 66 31 69 39 C62 33 52 31 42 33 C37 34 33 37 31 40 Z" fill="${hair}" />`;

    outfitSvg = `
      <path d="M15 100 C17 78 31 71 50 71 C69 71 83 78 85 100 Z" fill="${bg.suit}" />
      <path d="M39 71 Q50 81 61 71" fill="none" stroke="${bg.accent}" stroke-width="3" stroke-linecap="round" />
    `;

    faceDetailsSvg = `
      <circle cx="43" cy="45" r="1.8" fill="#0F172A" />
      <circle cx="57" cy="45" r="1.8" fill="#0F172A" />
      <path d="M40 41.3 Q43 40 46 41.3" fill="none" stroke="${hair}" stroke-width="1.5" stroke-linecap="round" />
      <path d="M54 41.3 Q57 40 60 41.3" fill="none" stroke="${hair}" stroke-width="1.5" stroke-linecap="round" />
      <path d="M45.5 55 Q50 58 54.5 55" fill="none" stroke="#9F1239" stroke-width="1.6" stroke-linecap="round" />
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="120" height="120">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg.bgStart}" />
        <stop offset="100%" stop-color="${bg.bgEnd}" />
      </linearGradient>
    </defs>
    <rect width="100" height="100" rx="50" fill="url(#bg)" />
    ${hairBackSvg}
    <rect x="44" y="58" width="12" height="17" rx="5" fill="${skin.shadow}" />
    ${outfitSvg}
    <ellipse cx="50" cy="45" rx="17.5" ry="20" fill="${skin.base}" />
    ${faceDetailsSvg}
    ${hairFrontSvg}
    <rect x="65" y="74" width="28" height="18" rx="9" fill="#0F172A" fill-opacity="0.82" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="1.2" />
    <text x="79" y="86.5" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="700">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
