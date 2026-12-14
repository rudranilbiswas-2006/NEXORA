// =========================================================
// NEXORA OTT — CATALOG, POSTER ARTWORK & DEFAULT DATA
// =========================================================

const ALL_GENRES = [
  'Sci-Fi',
  'Thriller',
  'Drama',
  'Action',
  'Mystery',
  'Animation',
  'Documentary',
  'Comedy',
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
    id: 'ser-quantum-veil',
    title: 'The Quantum Veil',
    category: 'series',
    access: 'paid',
    trendingRank: 1,
    year: 2026,
    maturity: 'UA 16+',
    minAge: 16,
    genres: ['Sci-Fi', 'Thriller', 'Mystery'],
    seasons: 2,
    durationSeconds: 3120, // 52m per ep average
    rating: 9.2,
    cast: ['Elena Vance', 'Rohan Mehta', 'Kira Sato'],
    description: 'When a cloud-hosted quantum archive predicts crimes 48 hours before they happen, a neural architect discovers her own memory was altered by the system.',
    poster: makePosterArt('Quantum Veil', '#881337', '#7e22ce', 'orbit'),
    episodes: [
      { id: 'qv-s1e1', label: 'S1 E1', title: 'Ghost in the Lattice', durationSeconds: 2880, summary: 'The first anomaly surfaces inside Node-9.' },
      { id: 'qv-s1e2', label: 'S1 E2', title: 'Zero-Day Memory', durationSeconds: 3060, summary: 'Elena traces an erased timestamp back to Zurich.' },
      { id: 'qv-s1e3', label: 'S1 E3', title: 'Parallax Protocol', durationSeconds: 3180, summary: 'A parallel simulation reveals an unexpected traitor.' },
      { id: 'qv-s1e4', label: 'S1 E4', title: 'Event Horizon Sync', durationSeconds: 3120, summary: 'The cloud cluster faces an irreversible shutdown.' }
    ]
  },
  {
    id: 'ser-monsoon-ledger',
    title: 'Monsoon Ledger',
    category: 'series',
    access: 'free',
    trendingRank: 7,
    year: 2025,
    maturity: 'UA 13+',
    minAge: 13,
    genres: ['Drama', 'Mystery', 'Thriller'],
    seasons: 1,
    durationSeconds: 2700,
    rating: 8.7,
    cast: ['Vikram Rao', 'Nadia Kapoor', 'Arjun Sen'],
    description: 'In coastal Kochi, a forensic auditor uncovers an encrypted shipping ledger connecting offshore wind farms to a decades-old disappearance.',
    poster: makePosterArt('Monsoon Ledger', '#6b21a8', '#be185d', 'waves'),
    episodes: [
      { id: 'ml-s1e1', label: 'S1 E1', title: 'Harbor Fog', durationSeconds: 2640, summary: 'An abandoned container washes ashore with encrypted drives.' },
      { id: 'ml-s1e2', label: 'S1 E2', title: 'Saltwater Audit', durationSeconds: 2760, summary: 'Vikram decodes the first offshore shell account.' },
      { id: 'ml-s1e3', label: 'S1 E3', title: 'Tidal Alibi', durationSeconds: 2700, summary: 'Storm warnings trap the witnesses at the lighthouse.' }
    ]
  },
  {
    id: 'ser-starlight-cadets',
    title: 'Starlight Cadets',
    category: 'series',
    access: 'free',
    trendingRank: 4,
    year: 2026,
    maturity: 'U',
    minAge: 0,
    genres: ['Animation', 'Family', 'Sci-Fi'],
    seasons: 2,
    durationSeconds: 1440, // 24m
    rating: 8.9,
    cast: ['Maya Lin', 'Toby Brooks', 'Zuzu AI'],
    description: 'Four young explorers and their cheerful cloud-bot pilot an orbital schoolhouse across friendly moons, solving solar puzzles and rescuing lost satellites.',
    poster: makePosterArt('Starlight Cadets', '#9333ea', '#ec4899', 'orbit'),
    episodes: [
      { id: 'sc-s1e1', label: 'S1 E1', title: 'Comet Rescue', durationSeconds: 1440, summary: 'Zuzu loses his navigation beacon near Europa.' },
      { id: 'sc-s1e2', label: 'S1 E2', title: 'The Nebula Picnic', durationSeconds: 1380, summary: 'Zero-gravity snacks go hilariously wrong.' },
      { id: 'sc-s1e3', label: 'S1 E3', title: 'Moonbeam Relay', durationSeconds: 1500, summary: 'The cadets team up to restore Earth comms.' }
    ]
  },
  {
    id: 'ser-cobalt-syndicate',
    title: 'Cobalt Syndicate',
    category: 'series',
    access: 'paid',
    trendingRank: 5,
    year: 2026,
    maturity: 'A 18+',
    minAge: 18,
    genres: ['Action', 'Thriller', 'Drama'],
    seasons: 3,
    durationSeconds: 3300,
    rating: 9.0,
    cast: ['Marcus Cole', 'Sonia K', 'Dev Malhotra'],
    description: 'Inside the high-stakes underground of autonomous drone logistics and corporate espionage, one courier turns whistleblower.',
    poster: makePosterArt('Cobalt Syndicate', '#9f1239', '#581c87', 'prism'),
    episodes: [
      { id: 'cs-s1e1', label: 'S1 E1', title: 'Blackout Freight', durationSeconds: 3240, summary: 'A midnight drop in Singapore goes sideways.' },
      { id: 'cs-s1e2', label: 'S1 E2', title: 'Silent Frequency', durationSeconds: 3360, summary: 'Marcus intercepts the syndicate frequency.' }
    ]
  },
  {
    id: 'ser-pixel-kitchen',
    title: 'Byte-Sized Bistro',
    category: 'series',
    access: 'free',
    trendingRank: null,
    year: 2025,
    maturity: 'UA 7+',
    minAge: 7,
    genres: ['Comedy', 'Family'],
    seasons: 1,
    durationSeconds: 1680,
    rating: 8.3,
    cast: ['Chef Kabir', 'Lola Tran', 'Samir P'],
    description: 'Two chaotic siblings inherit a smart-kitchen food truck run by an overly dramatic culinary AI that critiques every spice pinch.',
    poster: makePosterArt('Byte Bistro', '#be185d', '#9333ea', 'blocks'),
    episodes: [
      { id: 'bb-s1e1', label: 'S1 E1', title: 'Algorithmic Biryani', durationSeconds: 1680, summary: 'The smart oven locks until the recipe is balanced.' },
      { id: 'bb-s1e2', label: 'S1 E2', title: 'Taco Telemetry', durationSeconds: 1620, summary: 'A festival rush tests the AI Sous-Chef.' }
    ]
  },
  {
    id: 'ser-biosphere-earth',
    title: 'Cloudforest: Living Earth',
    category: 'series',
    access: 'paid',
    trendingRank: null,
    year: 2026,
    maturity: 'U',
    minAge: 0,
    genres: ['Documentary', 'Family'],
    seasons: 1,
    durationSeconds: 2880,
    rating: 9.4,
    cast: ['Narrated by Dr. Asha Nair'],
    description: 'Shot with AI-stabilized aerial drones, explore bioluminescent canopies and cloud-wrapped mountain ecosystems in ultra-crisp 4K HDR.',
    poster: makePosterArt('Cloudforest', '#4c1d95', '#881337', 'waves'),
    episodes: [
      { id: 'cf-s1e1', label: 'S1 E1', title: 'Canopy of Mist', durationSeconds: 2880, summary: 'Journey above the Western Ghats monsoon clouds.' },
      { id: 'cf-s1e2', label: 'S1 E2', title: 'Night Glow', durationSeconds: 2760, summary: 'Bioluminescent fungi light the forest floor.' }
    ]
  },

  // ======================== MOVIES ========================
  {
    id: 'mov-pathaan',
    title: 'Pathaan',
    category: 'movie',
    access: 'free',
    trendingRank: 2,
    year: 2023,
    maturity: 'UA 13+',
    minAge: 13,
    genres: ['Action', 'Thriller'],
    durationSeconds: 8760, // 2h 26m
    rating: 8.6,
    cast: ['Shah Rukh Khan', 'Deepika Padukone', 'John Abraham'],
    description: 'An exiled undercover operative returns from the shadows to stop a rogue mercenary outfit plotting an attack on the nation.',
    poster: makePosterArt('Pathaan', '#9f1239', '#6b21a8', 'prism'),
    embedUrl: 'https://drive.google.com/file/d/1SMnkIEfiMn17el8s7XT77BP8jc-BoR8u/preview',
    viewUrl: 'https://drive.google.com/file/d/1SMnkIEfiMn17el8s7XT77BP8jc-BoR8u/view?usp=drive_open',
    episodes: null
  },
  {
    id: 'mov-nebula-drift',
    title: 'Nebula Drift',
    category: 'movie',
    access: 'paid',
    trendingRank: 3,
    year: 2026,
    maturity: 'UA 13+',
    minAge: 13,
    genres: ['Sci-Fi', 'Action', 'Drama'],
    durationSeconds: 7680, // 2h 08m
    rating: 9.1,
    cast: ['Aria Chen', 'Liam Thorne', 'Dr. K. Iyer'],
    description: 'Stranded 14 light-minutes from Mars with failing oxygen, a salvage pilot relies on a predictive cloud twin back on Earth to slingshot home.',
    poster: makePosterArt('Nebula Drift', '#7e22ce', '#9f1239', 'orbit'),
    episodes: null
  },
  {
    id: 'mov-glass-citadel',
    title: 'The Glass Citadel',
    category: 'movie',
    access: 'free',
    trendingRank: 6,
    year: 2025,
    maturity: 'UA 13+',
    minAge: 13,
    genres: ['Mystery', 'Thriller'],
    durationSeconds: 6900, // 1h 55m
    rating: 8.5,
    cast: ['Meera Rao', 'Julian West'],
    description: 'An architect invited to inspect a smart-glass alpine resort realizes the building\'s climate AI is trapping guests inside a locked puzzle.',
    poster: makePosterArt('Glass Citadel', '#581c87', '#be185d', 'prism'),
    episodes: null
  },
  {
    id: 'mov-paper-dragon',
    title: 'Origami Skies',
    category: 'movie',
    access: 'free',
    trendingRank: null,
    year: 2025,
    maturity: 'U',
    minAge: 0,
    genres: ['Animation', 'Family', 'Comedy'],
    durationSeconds: 5700, // 1h 35m
    rating: 8.8,
    cast: ['Hana Mori', 'Leo Cruz'],
    description: 'A shy origami artist discovers her folded paper cranes come alive during thunderstorms, leading her little brother on a rooftop adventure.',
    poster: makePosterArt('Origami Skies', '#a855f7', '#db2777', 'prism'),
    episodes: null
  },
  {
    id: 'mov-silent-horizon',
    title: 'Silent Horizon',
    category: 'movie',
    access: 'paid',
    trendingRank: null,
    year: 2026,
    maturity: 'A 18+',
    minAge: 18,
    genres: ['Thriller', 'Sci-Fi', 'Mystery'],
    durationSeconds: 7200, // 2h 00m
    rating: 8.9,
    cast: ['Noah Varma', 'Claire Vance'],
    description: 'In an Arctic server bunker, an engineer auditing deep-sea cables hears a synthetic voice speaking in her late sister\'s cadence.',
    poster: makePosterArt('Silent Horizon', '#881337', '#4c1d95', 'waves'),
    episodes: null
  },
  {
    id: 'mov-comedy-upload',
    title: 'Cloud Nine Crash',
    category: 'movie',
    access: 'free',
    trendingRank: null,
    year: 2024,
    maturity: 'UA 7+',
    minAge: 7,
    genres: ['Comedy', 'Sci-Fi'],
    durationSeconds: 6120, // 1h 42m
    rating: 8.1,
    cast: ['Rishi Kapoor', 'Emma Hayes'],
    description: 'When an overconfident startup founder accidentally swaps his smart-home voice assistant with his wedding planner bot, chaos ensues.',
    poster: makePosterArt('Cloud Nine', '#7e22ce', '#be185d', 'blocks'),
    episodes: null
  },
  {
    id: 'mov-neural-symphony',
    title: 'The Neural Symphony',
    category: 'movie',
    access: 'paid',
    trendingRank: null,
    year: 2026,
    maturity: 'U',
    minAge: 0,
    genres: ['Documentary', 'Drama'],
    durationSeconds: 5400, // 1h 30m
    rating: 9.0,
    cast: ['Maestro Kenji', 'Nexora Labs'],
    description: 'Behind the scenes as classical orchestras collaborate with real-time AI acoustics inside cloud-connected concert halls across four continents.',
    poster: makePosterArt('Neural Symphony', '#9f1239', '#6b21a8', 'waves'),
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
      preferredGenres: ['Sci-Fi', 'Thriller', 'Mystery'],
      watchHistory: [
        {
          titleId: 'ser-quantum-veil',
          episodeId: 'qv-s1e2',
          episodeLabel: 'S1 E2 • Zero-Day Memory',
          leftOffSeconds: 1590, // 26m 30s
          durationSeconds: 3060, // 51m 00s -> 24m 30s left
          updatedAt: Date.now() - 1000 * 60 * 40
        },
        {
          titleId: 'mov-glass-citadel',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 4350, // 1h 12m 30s
          durationSeconds: 6900, // 1h 55m 00s -> 42m 30s left
          updatedAt: Date.now() - 1000 * 60 * 60 * 5
        },
        {
          titleId: 'mov-nebula-drift',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 2145, // 35m 45s
          durationSeconds: 7680, // 2h 08m -> 1h 32m 15s left
          updatedAt: Date.now() - 1000 * 60 * 60 * 22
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
      preferredGenres: ['Drama', 'Documentary', 'Mystery'],
      watchHistory: [
        {
          titleId: 'ser-monsoon-ledger',
          episodeId: 'ml-s1e2',
          episodeLabel: 'S1 E2 • Saltwater Audit',
          leftOffSeconds: 1120,
          durationSeconds: 2760,
          updatedAt: Date.now() - 1000 * 60 * 90
        },
        {
          titleId: 'mov-neural-symphony',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 3180,
          durationSeconds: 5400,
          updatedAt: Date.now() - 1000 * 60 * 60 * 12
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
      preferredGenres: ['Animation', 'Family', 'Comedy'],
      watchHistory: [
        {
          titleId: 'ser-starlight-cadets',
          episodeId: 'sc-s1e1',
          episodeLabel: 'S1 E1 • Comet Rescue',
          leftOffSeconds: 825, // 13m 45s
          durationSeconds: 1440, // 24m 00s -> 10m 15s left
          updatedAt: Date.now() - 1000 * 60 * 25
        },
        {
          titleId: 'mov-paper-dragon',
          episodeId: null,
          episodeLabel: 'Feature Film',
          leftOffSeconds: 2940, // 49m 00s
          durationSeconds: 5700, // 1h 35m -> 46m 00s left
          updatedAt: Date.now() - 1000 * 60 * 60 * 4
        }
      ]
    }
  ];
}
