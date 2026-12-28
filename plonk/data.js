// Everything the shop sells. Change names, prices and colours here.

export const COLOURS = {
  tomato: { name: 'Tomato', hex: '#E5412D', accent: '#F4A9C4', stage: '#F9C6D6' },
  butter: { name: 'Butter', hex: '#F9C22E', accent: '#E5412D', stage: '#9CCBF2' },
  sky:    { name: 'Sky',    hex: '#86BCEC', accent: '#2846C7', stage: '#FBD55F' },
  moss:   { name: 'Moss',   hex: '#1F6B4B', accent: '#F4A9C4', stage: '#CBE5A5' },
  blush:  { name: 'Blush',  hex: '#F29DBB', accent: '#E5412D', stage: '#DB4632' },
  cobalt: { name: 'Cobalt', hex: '#2846C7', accent: '#F9C22E', stage: '#BFDDF7' },
  milk:   { name: 'Milk',   hex: '#F3EFE6', accent: '#F9C22E', stage: '#2F7D5B' },
};

export const CATEGORIES = {
  lighting: 'Lighting',
  furniture: 'Furniture',
  kitchen: 'Kitchen',
  shelf: 'Shelf',
};

export const PRODUCTS = [
  { id: 'puff', name: 'Puff lamp', cat: 'lighting', price: 128, colours: ['tomato', 'butter', 'moss'], lamp: true,
    blurb: 'A fat little mushroom that throws a warm pool of light straight down. Good beside a bed, better beside a sofa.',
    size: '34 cm tall, 30 cm across', made: 'Powder-coated steel, acrylic diffuser', care: 'Wipe with a dry cloth. Takes one E14 bulb, included.' },
  { id: 'loaf', name: 'Loaf chair', cat: 'furniture', price: 640, colours: ['blush', 'cobalt', 'butter'],
    blurb: 'Deep, squashy and round at every corner. You sit in it once and lose the afternoon.',
    size: '92 cm wide, 84 cm deep, 74 cm tall', made: 'Wool-blend cover, foam and feather, beech frame', care: 'Covers unzip. Cool machine wash.' },
  { id: 'ring', name: 'Ring vase', cat: 'shelf', price: 58, colours: ['cobalt', 'tomato', 'milk'],
    blurb: 'A doughnut that holds water. One stem is plenty.',
    size: '26 cm tall, 22 cm across', made: 'Glazed stoneware', care: 'Rinse by hand and leave it upside down to dry.' },
  { id: 'toot', name: 'Toot kettle', cat: 'kitchen', price: 84, colours: ['butter', 'moss', 'sky'],
    blurb: 'Boils 1.6 litres and tells the whole house about it. The handle stays cool.',
    size: '24 cm tall, 1.6 litres', made: 'Enamelled steel, beech knob', care: 'Hand wash. Works on gas, electric and induction.' },
  { id: 'reel', name: 'Reel side table', cat: 'furniture', price: 210, colours: ['moss', 'tomato', 'sky'],
    blurb: 'Shaped like a cotton reel. Holds a lamp, a drink and the book you keep meaning to finish.',
    size: '46 cm tall, 44 cm across', made: 'Turned ash, satin lacquer', care: 'Use a coaster. Wipe spills when they happen.' },
  { id: 'wiggle', name: 'Wiggle lamp', cat: 'lighting', price: 146, colours: ['cobalt', 'blush', 'tomato'], lamp: true,
    blurb: 'One steel tube, bent by hand, so no two wiggle quite the same way.',
    size: '48 cm tall, 20 cm across', made: 'Bent steel tube, opal glass globe', care: 'Wipe with a dry cloth. Takes one G9 bulb, included.' },
  { id: 'hum', name: 'Hum speaker', cat: 'shelf', price: 180, colours: ['tomato', 'milk', 'sky'],
    blurb: 'One knob, two drivers and nothing to update. Pairs over Bluetooth or a plain old cable.',
    size: '28 cm tall, 19 cm wide', made: 'Lacquered birch ply, aluminium knob', care: 'Dust it. Keep it away from the bath.' },
  { id: 'gumdrop', name: 'Gumdrop stool', cat: 'furniture', price: 165, colours: ['butter', 'blush', 'cobalt'],
    blurb: 'Three fat legs and a soft round seat. Stacks two high if you are careful.',
    size: '45 cm tall, 38 cm across', made: 'Solid beech, water-based paint', care: 'Damp cloth, mild soap.' },
  { id: 'mug', name: 'Big ear mug', cat: 'kitchen', price: 24, colours: ['sky', 'tomato', 'butter'],
    blurb: 'The handle fits all four fingers. Holds a proper amount of tea.',
    size: '11 cm tall, 400 ml', made: 'Glazed stoneware', care: 'Dishwasher and microwave safe.' },
  { id: 'noon', name: 'Noon clock', cat: 'shelf', price: 72, colours: ['blush', 'butter', 'moss'],
    blurb: 'Big hands, no numbers and a silent movement. The handle is there so you can take it with you.',
    size: '22 cm tall, 18 cm across', made: 'ABS shell, glass front', care: 'Runs on one AA battery, about a year.' },
  { id: 'totem', name: 'Totem lamp', cat: 'lighting', price: 172, colours: ['sky', 'moss', 'butter'], lamp: true,
    blurb: 'Four turned shapes in a pile with a light on top. Looks like a toy, weighs like a bowling ball.',
    size: '52 cm tall, 21 cm across', made: 'Lacquered beech, opal glass globe', care: 'Wipe with a dry cloth. Takes one E14 bulb, included.' },
  { id: 'bump', name: 'Bump vase', cat: 'shelf', price: 46, colours: ['milk', 'blush', 'moss'],
    blurb: 'Three bumps, narrow neck, heavy foot. Stems stay where you put them.',
    size: '30 cm tall, 14 cm across', made: 'Glazed stoneware', care: 'Rinse by hand.' },
];

export const FREE_DELIVERY = 150;
export const DELIVERY = {
  standard: { name: 'Standard', when: '3 to 5 working days', price: 9 },
  express: { name: 'Express', when: 'Next working day', price: 18 },
};
export const byId = id => PRODUCTS.find(p => p.id === id);
export const image = (id, colour) => `img/${id}-${colour}.webp`;
export const money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
