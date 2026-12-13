// data.js — content as data: 4 spots, 28 species, gear tiers, market orders.
// Rarity: 0 common, 1 uncommon, 2 rare, 3 epic, 4 legendary.
export const RARITY = [
  { name: 'Common', stars: 1, color: '#b8c7c9', weight: 100 },
  { name: 'Uncommon', stars: 2, color: '#7fd08a', weight: 46 },
  { name: 'Rare', stars: 3, color: '#5db7e8', weight: 18 },
  { name: 'Epic', stars: 4, color: '#c792ea', weight: 6 },
  { name: 'Legendary', stars: 5, color: '#ffcf5c', weight: 1.6 },
];

// shape: round | long | flat | eel | koi | shark | ray | lantern
// pattern: none | stripes | spots | band | glow
const S = (id, name, spot, rarity, shape, pattern, body, belly, fin, kg, cm, value, depth, fight, note) =>
  ({ id, name, spot, rarity, shape, pattern, body, belly, fin, kg, cm, value, depth, fight, note });

export const SPECIES = [
  // Dawn Pier (spot 0)
  S('sprat', 'Silver Sprat', 0, 0, 'long', 'band', '#c9d6da', '#eef4f2', '#8fa8ad', [0.05, 0.3], [8, 16], 6, 0.25, 0.5, 'Dawn bait-stealer, sold by the bucket.'),
  S('perch', 'Lantern Perch', 0, 0, 'round', 'stripes', '#d9a441', '#f4dfae', '#a96f24', [0.2, 0.9], [14, 28], 14, 0.4, 0.8, 'Its stripes catch lantern light.'),
  S('mullet', 'Grey Mullet', 0, 0, 'long', 'none', '#7d9299', '#cfdadd', '#5d737a', [0.4, 1.6], [22, 45], 18, 0.35, 0.9, 'Leaps at dusk for no clear reason.'),
  S('bream', 'Ember Bream', 0, 1, 'flat', 'spots', '#c96f4a', '#f0c9a8', '#8f4526', [0.5, 2.2], [24, 48], 42, 0.55, 1.1, 'Tastes of woodsmoke and citrus.'),
  S('koi', 'Paper Koi', 0, 2, 'koi', 'spots', '#f2ead8', '#ffffff', '#e08a5a', [0.8, 3.4], [30, 62], 130, 0.45, 1.3, 'Escaped from a festival pond, allegedly.'),
  S('catfish', 'Whisker Catfish', 0, 1, 'long', 'none', '#5d6b73', '#9db0b5', '#42525a', [1.0, 4.5], [35, 80], 55, 0.8, 1.5, 'Feels the pier creak through its whiskers.'),
  S('golden', 'Golden Mackerel', 0, 3, 'long', 'stripes', '#e8b93e', '#fbe9a8', '#b8861f', [0.6, 2.0], [28, 55], 320, 0.5, 1.8, 'One scale pays for a week of noodles.'),
  // Reed Marsh (spot 1)
  S('minnow', 'Reed Minnow', 1, 0, 'long', 'band', '#a8c686', '#e4efc9', '#74945a', [0.03, 0.18], [6, 12], 5, 0.2, 0.4, 'Hides where the reeds whisper.'),
  S('frogfish', 'Marsh Frogfish', 1, 1, 'round', 'spots', '#6f9e5a', '#cfe0ae', '#4c723c', [0.3, 1.1], [15, 30], 48, 0.6, 1.0, 'Croaks when the hook is near.'),
  S('pike', 'Sedge Pike', 1, 1, 'long', 'spots', '#7a8c4f', '#d8e0b8', '#55663a', [0.8, 3.8], [40, 85], 70, 0.5, 1.6, 'An ambush with fins.'),
  S('eel', 'Glass Eel', 1, 2, 'eel', 'glow', '#bfe3d9', '#eafff8', '#7fb8a8', [0.2, 0.9], [30, 65], 150, 0.7, 1.4, 'Nearly invisible until it glows.'),
  S('sturgeon', 'Mud Sturgeon', 1, 2, 'shark', 'none', '#6b6257', '#b3a893', '#4c453c', [3, 14], [70, 150], 210, 0.9, 2.2, 'Older than the market, probably.'),
  S('lotus', 'Lotus Carp', 1, 3, 'koi', 'spots', '#e8a7bf', '#fbe3ec', '#c47696', [1.2, 4.2], [35, 70], 380, 0.55, 1.7, 'Smells faintly of lotus tea.'),
  S('heron', 'Heron’s Rival', 1, 4, 'long', 'band', '#dfe9ee', '#ffffff', '#7fa6b8', [1.5, 4.0], [50, 95], 950, 0.45, 2.4, 'The herons have a bounty on it.'),
  // Coral Drop (spot 2)
  S('clown', 'Clown Damsel', 2, 0, 'round', 'stripes', '#f08c3c', '#fff2df', '#c95f1e', [0.05, 0.25], [7, 14], 16, 0.3, 0.6, 'Lives in an anemone, pays no rent.'),
  S('tang', 'Blue Tang', 2, 1, 'flat', 'band', '#3a7bd5', '#bcd9f5', '#254f8c', [0.2, 0.7], [14, 28], 58, 0.45, 1.0, 'A dropped piece of sky.'),
  S('parrot', 'Parrotfish', 2, 1, 'round', 'spots', '#3fae8a', '#c8ecd9', '#2a7a5f', [0.5, 2.4], [25, 55], 76, 0.6, 1.2, 'Crunches coral into beach sand.'),
  S('lion', 'Lionfish', 2, 2, 'flat', 'stripes', '#a84a3a', '#f0d3c4', '#6e2c20', [0.3, 1.2], [20, 40], 165, 0.65, 1.5, 'Beautiful, venomous, handle with tongs.'),
  S('turtle', 'Reef Turtle', 2, 2, 'round', 'spots', '#5a8c6a', '#d5e8c9', '#3f6a4c', [4, 16], [45, 95], 240, 0.5, 2.0, 'Released after a photo, always.'),
  S('ray', 'Spotted Ray', 2, 3, 'ray', 'spots', '#7a6a9e', '#d9d0ec', '#55487a', [2, 9], [60, 130], 430, 0.85, 2.1, 'Flies underwater, politely.'),
  S('sunfish', 'Little Sunfish', 2, 3, 'flat', 'none', '#c9b458', '#f4eac0', '#9a8638', [5, 22], [60, 140], 520, 0.4, 1.9, 'A dinner plate with ambitions.'),
  // Moonlit Deep (spot 3)
  S('lanternfish', 'Lanternfish', 3, 0, 'round', 'glow', '#4a5a8c', '#aebfe8', '#2e3a5f', [0.05, 0.3], [8, 18], 22, 0.55, 0.7, 'Carries its own market stall light.'),
  S('hatchet', 'Hatchet Fish', 3, 1, 'flat', 'glow', '#8c9eb8', '#e2eaf2', '#5d708c', [0.1, 0.5], [10, 22], 68, 0.7, 1.1, 'Silver belly, invisible from below.'),
  S('viper', 'Viperfish', 3, 2, 'long', 'glow', '#3a3f5c', '#8c93b8', '#232740', [0.3, 1.4], [22, 45], 195, 0.8, 1.9, 'Teeth too big for its own mouth.'),
  S('angler', 'Abyss Angler', 3, 3, 'lantern', 'glow', '#4c3a5c', '#9e8cb8', '#31243f', [0.8, 3.6], [30, 70], 560, 0.9, 2.3, 'Fishes the fisher. Almost.'),
  S('oarfish', 'Oarfish', 3, 3, 'eel', 'band', '#c9ced9', '#f2f4f8', '#e08a9e', [4, 18], [120, 300], 640, 0.75, 2.2, 'A ribbon the sea keeps losing.'),
  S('moonshark', 'Moon Shark', 3, 4, 'shark', 'glow', '#5c6a8c', '#cfd9ec', '#3a4763', [12, 45], [140, 260], 1400, 0.85, 2.8, 'Its shadow eclipses smaller fish.'),
  S('leviathan', 'Lantern Leviathan', 3, 4, 'lantern', 'glow', '#2e5c6a', '#a8e0d9', '#3d7a8c', [20, 80], [200, 420], 2600, 0.95, 3.2, 'The first lantern was lit to warn it off.'),
];
export const speciesById = (id) => SPECIES.find((s) => s.id === id);

export const SPOTS = [
  {
    id: 'pier', name: 'Dawn Pier', unlock: 0, blurb: 'Lanterns, gulls and the morning market.',
    sky: ['#2b3a67', '#7a5a8c', '#e8956d'], water: ['#2e7d8c', '#174e63', '#0b2f42'],
    hill: '#3d4a6b', accent: '#ffb45c', decor: 'pier',
  },
  {
    id: 'marsh', name: 'Reed Marsh', unlock: 400, blurb: 'Mist, frogs and patient pike.',
    sky: ['#33544f', '#6a8c6a', '#d9c98a'], water: ['#4a8c6a', '#2a5c47', '#14382c'],
    hill: '#2e4a3f', accent: '#d9e08a', decor: 'reeds',
  },
  {
    id: 'coral', name: 'Coral Drop', unlock: 2000, blurb: 'A reef shelf falling into blue.',
    sky: ['#1d4a7a', '#3a8cb8', '#f2c98a'], water: ['#2a9ec4', '#166a94', '#0a3d5c'],
    hill: '#1d4a6b', accent: '#ff9e7a', decor: 'coral',
  },
  {
    id: 'deep', name: 'Moonlit Deep', unlock: 6000, blurb: 'Where the lanterns are not ours.',
    sky: ['#0b1030', '#232a5c', '#4a5a8c'], water: ['#1d4a6b', '#0f2f4a', '#061a2e'],
    hill: '#141c3d', accent: '#a8e0ff', decor: 'deep',
  },
];

export const GEAR = [
  { id: 'rod', name: 'Rod', icon: '🎣', tiers: [
    { name: 'Bamboo Rod', cost: 0, desc: 'Reel speed ×1.0' },
    { name: 'Willow Rod', cost: 240, desc: 'Reel speed ×1.25' },
    { name: 'Carbon Rod', cost: 900, desc: 'Reel speed ×1.55' },
    { name: 'Moonwood Rod', cost: 2800, desc: 'Reel speed ×1.95' },
  ] },
  { id: 'line', name: 'Line', icon: '🧵', tiers: [
    { name: 'Hemp Line', cost: 0, desc: 'Tension limit 100' },
    { name: 'Silk Line', cost: 200, desc: 'Tension limit 125' },
    { name: 'Braided Line', cost: 760, desc: 'Tension limit 155' },
    { name: 'Starlight Line', cost: 2400, desc: 'Tension limit 195' },
  ] },
  { id: 'lure', name: 'Lure', icon: '✨', tiers: [
    { name: 'Tin Spoon', cost: 0, desc: 'Rare chance ×1.0' },
    { name: 'Glass Minnow', cost: 320, desc: 'Rare chance ×1.5' },
    { name: 'Firefly Lure', cost: 1040, desc: 'Rare chance ×2.2' },
    { name: 'Comet Lure', cost: 3200, desc: 'Rare chance ×3.2' },
  ] },
  { id: 'bait', name: 'Bait', icon: '🪱', tiers: [
    { name: 'Bread Crumb', cost: 0, desc: 'Bite speed ×1.0' },
    { name: 'Shrimp Paste', cost: 180, desc: 'Bite speed ×1.4' },
    { name: 'Glow Worms', cost: 680, desc: 'Bite speed ×1.9' },
    { name: 'Moon Moths', cost: 2200, desc: 'Bite speed ×2.6' },
  ] },
];
export const gearTier = (gear, id) => GEAR.find((g) => g.id === id).tiers[gear[id] || 0];

export const ORDER_POOL = [
  { id: 'o1', who: 'Noodle Stall Mei', want: 'perch', n: 3, bonus: 90 },
  { id: 'o2', who: 'Innkeeper Bo', want: 'bream', n: 2, bonus: 140 },
  { id: 'o3', who: 'Tea House Lin', want: 'koi', n: 1, bonus: 220 },
  { id: 'o4', who: 'Ferry Captain Ru', want: 'pike', n: 2, bonus: 200 },
  { id: 'o5', who: 'Herbalist Fen', want: 'eel', n: 2, bonus: 320 },
  { id: 'o6', who: 'Sushi Cart Aya', want: 'tang', n: 3, bonus: 240 },
  { id: 'o7', who: 'Diver Sorn', want: 'ray', n: 1, bonus: 520 },
  { id: 'o8', who: 'Astronomer Vale', want: 'lanternfish', n: 4, bonus: 260 },
  { id: 'o9', who: 'Widow Chen', want: 'catfish', n: 2, bonus: 160 },
  { id: 'o10', who: 'Lantern Guild', want: 'angler', n: 1, bonus: 700 },
];

export const WEATHER = [
  { id: 'clear', name: 'Clear dusk', icon: '☀', bite: 1, rare: 1, desc: 'Calm water, honest fish.' },
  { id: 'rain', name: 'Warm rain', icon: '🌧', bite: 1.35, rare: 1.2, desc: 'Fish rise to the rain rings.' },
  { id: 'fog', name: 'River fog', icon: '🌫', bite: 0.85, rare: 1.6, desc: 'Rare things wander in fog.' },
  { id: 'wind', name: 'Lantern wind', icon: '🍃', bite: 1.15, rare: 0.9, desc: 'Lanterns swing, bobbers drift.' },
];

export const JUNK = [
  { name: 'Old Boot', value: 2, note: 'Left foot. Again.' },
  { name: 'Cracked Teapot', value: 9, note: 'Still holds half a cup.' },
  { name: 'Message Bottle', value: 25, note: '“The fish are lying.” — unsigned' },
  { name: 'Brass Key', value: 40, note: 'Opens something, somewhere.' },
  { name: 'Sunken Coin Purse', value: 85, note: 'The market provides.' },
];
