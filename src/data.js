export const PIECES = [
  { id: 'taj', name: 'Taj', means: 'crown', type: 'Tiara', price: 15300, velvet: '#f0e8da', spec: 'Nine arches, each holding a pear amethyst, with diamonds above and pearls between.', sizes: ['52 cm', '54 cm', '56 cm'], sizeName: 'Head size', detail: ['Nine pear amethysts', '50 diamonds, 8 pearls', '22k yellow gold, 96 g'] },
  { id: 'kiran', name: 'Kiran', means: 'a ray of light', type: 'Ring', price: 2200, velvet: '#efe7d9', spec: 'Round diamond, 1.2 carat. Diamond-set band in 18k yellow gold.', sizes: ['10', '12', '14', '16', '18'], sizeName: 'Ring size', detail: ['1.2 ct round brilliant', '22 accent diamonds', '18k yellow gold, 4.1 g'] },
  { id: 'sandhya', name: 'Sandhya', means: 'dusk', type: 'Ring', price: 2880, velvet: '#f1e4dc', spec: 'Emerald-cut ruby between two diamonds. Plain 18k yellow gold band.', sizes: ['10', '12', '14', '16', '18'], sizeName: 'Ring size', detail: ['1.8 ct emerald-cut ruby', 'Two 0.5 ct diamonds', '18k yellow gold, 5.6 g'] },
  { id: 'rani', name: 'Rani', means: 'queen', type: 'Necklace', price: 11480, velvet: '#f2e3d8', spec: 'Rubies and diamonds in turn, each carrying a pear diamond and a pearl.', sizes: ['40 cm', '45 cm', '50 cm'], sizeName: 'Length', detail: ['Nine round rubies', '19 diamonds, strung with pearls', '22k yellow gold, 64 g'] },
  { id: 'boond', name: 'Boond', means: 'a single drop', type: 'Earrings', price: 2000, velvet: '#e9eadd', spec: 'Pear emeralds that hang free and swing as you move.', sizes: ['French hook', 'Screw back'], sizeName: 'Fitting', detail: ['Two 1.4 ct pear emeralds', '84 halo diamonds', '18k yellow gold, 6.2 g'] },
  { id: 'chandni', name: 'Chandni', means: 'moonlight', type: 'Necklace', price: 2550, velvet: '#e6e8ea', spec: 'Oval sapphire in a diamond halo, on a platinum cable chain.', sizes: ['40 cm', '45 cm', '50 cm'], sizeName: 'Chain length', detail: ['2.1 ct oval sapphire', '27 halo diamonds', 'Platinum 950, 7.8 g'] },
  { id: 'noor', name: 'Noor', means: 'radiance', type: 'Earrings', price: 2690, velvet: '#ede9da', spec: 'Gold temple bells set with emeralds, fringed in pearls that swing with you.', sizes: ['Push back', 'Screw back'], sizeName: 'Fitting', detail: ['24 pear emeralds', 'Diamond rows, 42 pearls', '22k yellow gold, 28 g'] },
  { id: 'jamuni', name: 'Jamuni', means: 'purple', type: 'Ring', price: 1760, velvet: '#ece5e6', spec: 'A cushion amethyst the size of a seal, ringed with diamonds in rose gold.', sizes: ['10', '12', '14', '16', '18'], sizeName: 'Ring size', detail: ['6 ct cushion amethyst', 'Diamond halo and shoulders', '18k rose gold, 7.4 g'] },
  { id: 'kamal', name: 'Kamal', means: 'lotus', type: 'Earrings', price: 1570, velvet: '#f3e5dc', spec: 'Eight pear diamonds open around a citrine, in rose gold.', sizes: ['Push back', 'Screw back'], sizeName: 'Fitting', detail: ['Sixteen pear diamonds', 'Two 0.4 ct citrines, 50 halo diamonds', '18k rose gold, 5.1 g'] },
  { id: 'bindiya', name: 'Bindiya', means: 'a mark on the brow', type: 'Headpiece', price: 2230, velvet: '#f2e6d6', spec: 'Worn at the parting. Twelve pear diamonds open round a ruby-edged sun.', sizes: ['Hook', 'Comb'], sizeName: 'Fitting', detail: ['13 diamonds, ruby halo', 'Seven pearl drops', '22k yellow gold, 18 g'] },
  { id: 'mayur', name: 'Mayur', means: 'peacock', type: 'Brooch', price: 6400, velvet: '#e6eae2', spec: 'Eleven feathers of emerald, sapphire and amethyst, fanned in gold.', sizes: ['Pin', 'Pendant loop'], sizeName: 'Fitting', detail: ['11 emeralds, 11 amethysts', '13 sapphires, pearl crest', '18k yellow gold, 42 g'] },
  { id: 'tara', name: 'Tara', means: 'star', type: 'Bangle', price: 4710, velvet: '#e9e8e5', spec: 'Forty-six diamonds in one unbroken line around the wrist.', sizes: ['2.4', '2.6', '2.8'], sizeName: 'Bangle size', detail: ['46 round diamonds, 4.6 ct', 'Hidden hinge clasp', 'Platinum 950, 18 g'] },
]
export const CUTS = [
  { id: 'round', name: 'Round', add: 0 }, { id: 'oval', name: 'Oval', add: -120 }, { id: 'pear', name: 'Pear', add: -90 },
  { id: 'marquise', name: 'Marquise', add: -140 }, { id: 'cushion', name: 'Cushion', add: -80 }, { id: 'emerald', name: 'Emerald', add: -60 },
]
export const GEMS = [
  { id: 'diamond', name: 'Diamond', rate: 2900, velvet: '#efe8dc', dot: '#e9f1f2' },
  { id: 'ruby', name: 'Ruby', rate: 2400, velvet: '#f2e2da', dot: '#c3143c' },
  { id: 'sapphire', name: 'Sapphire', rate: 2100, velvet: '#e4e7eb', dot: '#2350c8' },
  { id: 'emerald', name: 'Emerald', rate: 2250, velvet: '#e5eadf', dot: '#0f8f5a' },
  { id: 'amethyst', name: 'Amethyst', rate: 620, velvet: '#ebe4e8', dot: '#7d3fc4' },
  { id: 'citrine', name: 'Citrine', rate: 520, velvet: '#f3e8d3', dot: '#eda21b' },
]
export const METALS = [
  { id: 'gold', name: 'Yellow gold', add: 780, dot: '#e6b65c' },
  { id: 'rose', name: 'Rose gold', add: 780, dot: '#e2a08a' },
  { id: 'platinum', name: 'Platinum', add: 990, dot: '#d5dadd' },
]
export const priceOf = c =>
  Math.round((GEMS.find(g => g.id === c.stone).rate * c.carat ** 1.35 + CUTS.find(x => x.id === c.cut).add + METALS.find(m => m.id === c.metal).add) / 10) * 10
export const money = n => '$' + n.toLocaleString('en-US')

// The photographed collection, from the Aurelia design kit
export const STUDIO = [
  { id: 'k1', name: 'Solstice Ring', type: 'Ring', price: 4200, tag: 'New', spec: 'A luminous pear diamond held in fine claws on a plain gold band.', detail: ['1.4 ct pear diamond', '18k yellow gold'] },
  { id: 'k2', name: 'Celeste Band', type: 'Ring', price: 3100, spec: 'Round diamonds run the whole way round, with no beginning and no end.', detail: ['0.9 ct pavé diamonds', '18k yellow gold'] },
  { id: 'k3', name: 'Aureole Signet', type: 'Ring', price: 2450, spec: 'A brushed oval signet, engraved with the house star.', detail: ['Star-set diamond', 'Brushed 18k gold'] },
  { id: 'k4', name: 'Lumière Pendant', type: 'Necklace', price: 3850, spec: 'One round diamond in a smooth gold bezel, on a fine cable chain.', detail: ['0.8 ct round diamond', '18k yellow gold'] },
  { id: 'k5', name: 'Étoile Medallion', type: 'Necklace', price: 2750, spec: 'A satin gold coin with a raised starburst and a diamond at its heart.', detail: ['Flush-set diamond', 'Satin 18k gold'] },
  { id: 'k6', name: 'Riviera Necklace', type: 'Necklace', price: 12900, tag: 'Atelier', spec: 'Graduated diamonds, jointed so the line drapes along the collarbone.', detail: ['Graduated round diamonds', '18k yellow gold'] },
  { id: 'k7', name: 'Vera Drops', type: 'Earrings', price: 2900, spec: 'Matched pear diamonds swinging from polished gold huggies.', detail: ['Matched pear diamonds', '18k yellow gold'] },
  { id: 'k8', name: 'Sora Hoops', type: 'Earrings', price: 1650, spec: 'Sculpted teardrop hoops that swell softly toward the base.', detail: ['High polish', 'Solid 18k yellow gold'] },
]
