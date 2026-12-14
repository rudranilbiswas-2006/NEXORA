// =========================================================
// NEXORA OTT — CATALOG, POSTER ARTWORK & DEFAULT DATA
// =========================================================

const ALL_GENRES = [
  'Action',
  'Thriller',
  'Mystery',
  'Drama',
  'Horror',
  'Comedy',
  'Romance',
  'Sci-Fi',
  'Family'
];

const MATURITY_LEVELS = [
  { code: 'U', label: 'U (All Ages)', minAge: 0 },
  { code: 'UA 7+', label: 'UA 7+ (Kids Safe)', minAge: 7 },
  { code: 'UA 13+', label: 'UA 13+ (Teen)', minAge: 13 },
  { code: 'UA 16+', label: 'UA 16+ (Mature Teen)', minAge: 16 },
  { code: 'A 18+', label: 'A 18+ (Adults Only)', minAge: 18 }
];

function makePosterArt(title, accentA, accentB, motif = 'orbit') {
  let motifSvg = '';
  if (motif === 'orbit') {
    motifSvg = `
      <circle cx="530" cy="145" r="145" fill="none" stroke="${accentA}" stroke-opacity="0.22" stroke-width="1.5"/>
      <circle cx="530" cy="145" r="95" fill="${accentB}" fill-opacity="0.16"/>
      <ellipse cx="480" cy="240" rx="220" ry="60" fill="${accentA}" fill-opacity="0.12"/>
    `;
  } else if (motif === 'prism') {
    motifSvg = `
      <polygon points="440,20 690,340 280,340" fill="${accentA}" fill-opacity="0.18"/>
      <polygon points="520,70 670,310 380,310" fill="${accentB}" fill-opacity="0.16"/>
    `;
  } else if (motif === 'waves') {
    motifSvg = `
      <path d="M0 235 Q 190 155 370 225 T 720 185 L 720 400 L 0 400 Z" fill="${accentA}" fill-opacity="0.2"/>
      <path d="M0 290 Q 220 220 430 275 T 720 235 L 720 400 L 0 400 Z" fill="${accentB}" fill-opacity="0.24"/>
    `;
  } else {
    motifSvg = `
      <rect x="410" y="55" width="190" height="190" rx="24" transform="rotate(14 505 150)" fill="${accentA}" fill-opacity="0.18"/>
      <circle cx="505" cy="150" r="54" fill="${accentB}" fill-opacity="0.22"/>
    `;
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 400">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0b0710"/>
          <stop offset="52%" stop-color="${accentA}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${accentB}" stop-opacity="0.30"/>
        </linearGradient>
        <radialGradient id="spot" cx="72%" cy="32%" r="58%">
          <stop offset="0%" stop-color="${accentB}" stop-opacity="0.48"/>
          <stop offset="100%" stop-color="#08060b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="720" height="400" fill="#08060b"/>
      <rect width="720" height="400" fill="url(#bg)"/>
      <rect width="720" height="400" fill="url(#spot)"/>
      ${motifSvg}
    </svg>
  `.trim();
  return `url('data:image/svg+xml;utf8,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
}

const CATALOG = [
  // ======================== WEB SERIES ========================
  {
    id: 'ser-shwetkali',
    title: 'Shwetkali',
    category: 'series',
    access: 'free',
    trendingRank: 2,
    year: 2023,
    maturity: 'UA 16+',
    minAge: 16,
    genres: ['Thriller', 'Mystery'],
    seasons: 1,
    durationSeconds: 2100,
    rating: 7.1,
    cast: ['Oindrilla Sen', 'Saheb Bhattacharya', 'Sourav Chakraborty', 'Arindam Ganguly'],
    description: 'During an engagement gathering at the historic Kharapani Mansion, a hidden white idol of Goddess Kali is unearthed—triggering ominous signs and mysterious deaths that Urvi refuses to dismiss as a curse.',
    poster: "url('images/shwetkali-thumb.jpg')",
    embedUrl: 'https://drive.google.com/file/d/1YbRcNZa6BZ8xgnGT6JlIq6RWRc-Y7fZx/preview',
    viewUrl: 'https://drive.google.com/file/d/1YbRcNZa6BZ8xgnGT6JlIq6RWRc-Y7fZx/view',
    episodes: [
      { id: 'sk-s1e1', label: 'S1 E1', title: 'The Arrival at Kharapani', durationSeconds: 2100, summary: 'The families gather at the ancestral Kharapani Mansion for the engagement.' },
      { id: 'sk-s1e2', label: 'S1 E2', title: 'The Secret Wall', durationSeconds: 2040, summary: 'Renovation breaks down a wall, unearthing the forbidden white Kali idol.' },
      { id: 'sk-s1e3', label: 'S1 E3', title: 'Ominous Signs', durationSeconds: 2160, summary: 'Uncanny events strike the household while locals warn of a dark curse.' },
      { id: 'sk-s1e4', label: 'S1 E4', title: 'Unfurl of the Past', durationSeconds: 2100, summary: 'The celebration turns into a claustrophobic murder investigation.' },
      { id: 'sk-s1e5', label: 'S1 E5', title: 'Urvi\'s Resistance', durationSeconds: 2080, summary: 'Urvi probes the estate\'s buried history rather than believing superstition.' },
      { id: 'sk-s1e6', label: 'S1 E6', title: 'Skeletons in the Closet', durationSeconds: 2140, summary: 'Family greed and historical crimes come to light inside the mansion.' },
      { id: 'sk-s1e7', label: 'S1 E7', title: 'The Net Tightens', durationSeconds: 2090, summary: 'Further bloodshed narrows down who inside the palace is hiding the truth.' },
      { id: 'sk-s1e8', label: 'S1 E8', title: 'Climax and Revelation', durationSeconds: 2220, summary: 'The mastermind behind the murders is finally unmasked.' }
    ]
  },

  // ======================== MOVIES ========================
  {
    id: 'mov-pathaan',
    title: 'Pathaan',
    category: 'movie',
    access: 'free',
    trendingRank: 1,
    year: 2023,
    maturity: 'UA 13+',
    minAge: 13,
    genres: ['Action', 'Thriller'],
    durationSeconds: 8760, // 2h 26m
    rating: 8.6,
    cast: ['Shah Rukh Khan', 'Deepika Padukone', 'John Abraham'],
    description: 'An exiled undercover operative returns from the shadows to stop a rogue mercenary outfit plotting an attack on the nation.',
    poster: "url('images/pathaan-thumb.jpg')",
    embedUrl: 'https://drive.google.com/file/d/1SMnkIEfiMn17el8s7XT77BP8jc-BoR8u/preview',
    viewUrl: 'https://drive.google.com/file/d/1SMnkIEfiMn17el8s7XT77BP8jc-BoR8u/view?usp=drive_open',
    episodes: null
  },
  {
    id: 'mov-spiderman-ffh',
    title: 'Spider-Man: Far From Home',
    category: 'movie',
    access: 'free',
    trendingRank: 3,
    year: 2019,
    maturity: 'UA 7+',
    minAge: 7,
    genres: ['Action', 'Sci-Fi', 'Family'],
    durationSeconds: 7740, // 2h 09m
    rating: 7.4,
    cast: ['Tom Holland', 'Jake Gyllenhaal', 'Zendaya', 'Samuel L. Jackson'],
    description: 'Peter Parker\'s relaxing European school trip is upended when Nick Fury recruits him to investigate devastating elemental attacks alongside the enigmatic Mysterio.',
    poster: "url('images/spiderman-thumb.webp')",
    embedUrl: 'https://drive.google.com/file/d/1xaJCVtKAoVuBQej6SbtwAtt_vaR6au0t/preview',
    viewUrl: 'https://drive.google.com/file/d/1xaJCVtKAoVuBQej6SbtwAtt_vaR6au0t/view?usp=drive_link',
    episodes: null
  },
  {
    id: 'mov-digger',
    title: 'Digger',
    category: 'movie',
    access: 'paid',
    trendingRank: 4,
    year: 2026,
    maturity: 'UA 16+',
    minAge: 16,
    genres: ['Comedy', 'Drama'],
    durationSeconds: 7740, // 2h 09m
    rating: 7.5,
    cast: ['Tom Cruise', 'Riz Ahmed', 'John Goodman', 'Sandra Hüller', 'Jesse Plemons'],
    description: 'Directed by Alejandro González Iñárritu. After inadvertently triggering a global ecological catastrophe, eccentric billionaire oil tycoon Digger Rockwell launches a frantic campaign to rebrand himself as humanity\'s savior.',
    poster: "url('images/digger-thumb.jpg')",
    embedUrl: 'https://drive.google.com/file/d/134HHdg4FyvKLgz5Qxl-HYlpP1MkbXW3X/preview',
    viewUrl: 'https://drive.google.com/file/d/134HHdg4FyvKLgz5Qxl-HYlpP1MkbXW3X/view?usp=drive_link',
    episodes: null
  },
  {
    id: 'mov-365-days',
    title: '365 Days',
    category: 'movie',
    access: 'paid',
    trendingRank: 5,
    year: 2020,
    maturity: 'A 18+',
    minAge: 18,
    genres: ['Drama', 'Romance', 'Thriller'],
    durationSeconds: 6840, // 1h 54m
    rating: 3.2,
    cast: ['Michele Morrone', 'Anna-Maria Sieklucka', 'Magdalena Lamparska'],
    description: 'Laura Biel falls victim to Massimo Torricelli, a young Sicilian mafia boss who imprisons her and gives her 365 days to fall in love with him.',
    poster: "url('images/365days-thumb.jpg?v=2')",
    embedUrl: 'https://drive.google.com/file/d/1PwG6KsCY8kPLUXbDHL-kIlGYXuVOuQrG/preview',
    viewUrl: 'https://drive.google.com/file/d/1PwG6KsCY8kPLUXbDHL-kIlGYXuVOuQrG/view?usp=drive_link',
    episodes: null
  },
  {
    id: 'mov-obsession',
    title: 'Obsession',
    category: 'movie',
    access: 'paid',
    trendingRank: 6,
    year: 2025,
    maturity: 'A 18+',
    minAge: 18,
    genres: ['Horror', 'Thriller'],
    durationSeconds: 6540, // 1h 49m
    rating: 7.8,
    cast: ['Michael Johnston', 'Inde Navarrette', 'Cooper Tomlinson', 'Andy Richter'],
    description: 'A hopeless romantic uses a cursed novelty wish to make his lifelong crush fall in love with him, only for her affection to spiral into a terrifying, violent obsession.',
    poster: "url('images/obsession-thumb.jpg')",
    embedUrl: 'https://drive.google.com/file/d/1pANaEwi7Gz5ewETP9Q0s8LRppjYbq_JT/preview',
    viewUrl: 'https://drive.google.com/file/d/1pANaEwi7Gz5ewETP9Q0s8LRppjYbq_JT/view?usp=drive_link',
    episodes: null
  },
  {
    id: 'mov-weapons',
    title: 'Weapons',
    category: 'movie',
    access: 'paid',
    trendingRank: null,
    year: 2025,
    maturity: 'A 18+',
    minAge: 18,
    genres: ['Horror', 'Mystery', 'Thriller'],
    durationSeconds: 7680, // 2h 08m
    rating: 7.4,
    cast: ['Josh Brolin', 'Julia Garner', 'Alden Ehrenreich', 'Benedict Wong'],
    description: 'When seventeen children from the same elementary school classroom mysteriously vanish at 2:17 a.m., a quiet town spirals into paranoia as suspicion falls on their teacher.',
    poster: "url('images/weapons-thumb.jpg')",
    embedUrl: 'https://drive.google.com/file/d/1UYf_J3s3R8T9SGLM2O7cHnMeiBvN9CWr/preview',
    viewUrl: 'https://drive.google.com/file/d/1UYf_J3s3R8T9SGLM2O7cHnMeiBvN9CWr/view?usp=drive_link',
    episodes: null
  },
  {
    id: 'mov-in-a-holidaze',
    title: 'In a Holidaze',
    category: 'movie',
    access: 'free',
    trendingRank: null,
    year: 2026,
    maturity: 'UA 13+',
    minAge: 13,
    genres: ['Comedy', 'Romance', 'Family'],
    durationSeconds: 6420, // 1h 47m
    rating: 5.6,
    cast: ['Maddie Ziegler', 'Rob Lowe', 'Graham Phillips', 'Elias Kacavas'],
    description: 'Trapped in a magical holiday time-loop after a disastrous family gathering in Utah, Maelyn Jones relives the same Christmas until she finds the courage to change her future.',
    poster: "url('images/holidaze-thumb.jpg')",
    embedUrl: 'https://drive.google.com/file/d/19elcCKDyGBlTgqcHgkChTYlPffr3EBoR/preview',
    viewUrl: 'https://drive.google.com/file/d/19elcCKDyGBlTgqcHgkChTYlPffr3EBoR/view?usp=drive_link',
    episodes: null
  }
];

function createDefaultProfiles() {
  return [
    {
      id: 'prof-aarav',
      name: 'Aarav',
      avatarColor: 'linear-gradient(135deg, #9f1239, #7e22ce)',
      isChild: false,
      maxAge: 18,
      maxRatingCode: 'A 18+',
      screenTimeLimitMin: 0,
      blockPaidUpgrades: false,
      preferredGenres: ['Action', 'Thriller', 'Mystery'],
      watchHistory: [
        {
          titleId: 'mov-pathaan',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 1840, // 30m 40s
          durationSeconds: 8760,
          updatedAt: Date.now() - 1000 * 60 * 35
        },
        {
          titleId: 'ser-shwetkali',
          episodeId: 'sk-s1e2',
          episodeLabel: 'S1 E2 • The Secret Wall',
          leftOffSeconds: 980,
          durationSeconds: 2040,
          updatedAt: Date.now() - 1000 * 60 * 90
        }
      ]
    },
    {
      id: 'prof-meera',
      name: 'Meera',
      avatarColor: 'linear-gradient(135deg, #6b21a8, #be185d)',
      isChild: false,
      maxAge: 18,
      maxRatingCode: 'A 18+',
      screenTimeLimitMin: 0,
      blockPaidUpgrades: false,
      preferredGenres: ['Drama', 'Comedy', 'Romance'],
      watchHistory: [
        {
          titleId: 'mov-in-a-holidaze',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 2210,
          durationSeconds: 6420,
          updatedAt: Date.now() - 1000 * 60 * 50
        }
      ]
    },
    {
      id: 'prof-leo-kids',
      name: 'Leo (Kids)',
      avatarColor: 'linear-gradient(135deg, #9333ea, #ec4899)',
      isChild: true,
      maxAge: 7,
      maxRatingCode: 'UA 7+',
      screenTimeLimitMin: 90,
      blockPaidUpgrades: true,
      preferredGenres: ['Action', 'Sci-Fi', 'Family'],
      watchHistory: [
        {
          titleId: 'mov-spiderman-ffh',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 2940,
          durationSeconds: 7740,
          updatedAt: Date.now() - 1000 * 60 * 60 * 2
        }
      ]
    }
  ];
}
