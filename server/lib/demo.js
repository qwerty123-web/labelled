// Demo mode: realistic sample results so the app works on stage without an API key or internet.
// Sample brands (Vireo Active, TerraFit, NorthLeaf, Kinetic Basics, Terra & Co., Sunny Orchards) are fictional.

const SRC = {
  ccpa: { title: 'CCPA Guidelines on Greenwashing, 2024 (UNEP LEAP summary)', url: 'https://leap.unep.org/en/countries/in/national-legislation/guidelines-prevention-and-regulation-greenwashing-or-misleading' },
  grs: { title: 'Textile Exchange: Global Recycled Standard', url: 'https://textileexchange.org/recycled-claim-global-recycled-standard/' },
  gots: { title: 'GOTS label grades', url: 'https://global-standard.org/certification-and-labelling/labelling/label-grades' },
  ftc: { title: 'US FTC Green Guides summary', url: 'https://www.ftc.gov/business-guidance/resources/environmental-claims-summary-green-guides' },
  eu: { title: 'European Commission: Green claims', url: 'https://environment.ec.europa.eu/topics/circular-economy-topics/green-claims_en' },
  asci: { title: 'ASCI Guidelines for Advertisements Making Environmental/Green Claims', url: 'https://www.ascionline.in/wp-content/uploads/2024/01/Guidelines-for-Advertisements-Making-Environmental-Green-Claims.pdf' },
  epr: { title: 'CPCB Centralised EPR Portal for Plastic Packaging', url: 'https://eprplastic.cpcb.gov.in/' },
  oeko: { title: 'OEKO-TEX', url: 'https://www.oeko-tex.com/' },
  fsc: { title: 'Forest Stewardship Council (FSC)', url: 'https://fsc.org/' },
  fssaiClaims: { title: 'FSSAI (Advertising and Claims) Regulations, 2018', url: 'https://fssai.gov.in/upload/uploadfiles/files/Compendium_Advertising_Claims_Regulations_16_11_2021.pdf' },
  fssaiFruit: { title: 'FSSAI standards: fruit and vegetable products (fruit drinks)', url: 'https://fssai.gov.in/upload/uploadfiles/files/Chapter%202_3_Fruit_Vegetable_products.pdf' },
  fsaFop: { title: 'UK FSA front-of-pack nutrition labelling guidance', url: 'https://www.food.gov.uk/sites/default/files/media/document/fop-guidance_0.pdf' }
};

const SAMPLES = {
  food: {
    has_claims: true,
    subject: 'Sunny Mango Fruit Drink, 200 ml (sample)',
    brand: 'Sunny Orchards (sample brand)',
    category: 'Food and drink: mango fruit drink',
    summary: 'The mango pulp claim checks out, but "no added preservatives" clashes with the label\'s own ingredient list. It is high in sugar: about 7 teaspoons per pack.',
    breakdown: { clarity: 6, proof: 9, threshold: 6, record: 20 },
    claims: [
      { text: 'Made with real mango pulp', status: 'confirmed', simple: 'The label says the drink has 12% mango pulp, above the 10% minimum FSSAI sets for fruit drinks.', not_mean: 'It does not mean it is mango juice. About 88% is water, sugar and other ingredients.', verdict: 'Matches the label and meets the legal minimum.', rule: 'FSSAI fruit drink standard: at least 10% fruit juice or pulp', sources: [SRC.fssaiFruit] },
      { text: 'No added preservatives', status: 'unconfirmed', simple: 'The front of the pack says nothing was added to keep it from spoiling.', not_mean: 'The ingredient list shows INS 211 (sodium benzoate), which is a preservative.', verdict: 'Clashes with the label\'s own ingredient list.', rule: 'FSSAI Advertising and Claims Regulations, 2018: claims must be truthful and not misleading', sources: [SRC.fssaiClaims] },
      { text: '100% natural', status: 'vague', simple: 'Suggests nothing artificial is inside.', not_mean: 'The drink has added sugar, acid, a synthetic colour (INS 110) and added flavour.', verdict: '"Natural" is a conditional claim under FSSAI rules; the label does not show how it meets those conditions.', rule: 'FSSAI Advertising and Claims Regulations, 2018: conditional claims such as natural, fresh, pure', sources: [SRC.fssaiClaims] },
      { text: 'Energy for your whole day', status: 'vague', simple: 'Suggests the drink keeps you going.', not_mean: 'Almost all of its 62 kcal per 100 ml comes from sugar.', verdict: 'General claim with no measure behind it.', rule: 'FSSAI Advertising and Claims Regulations, 2018: claims must be meaningful', sources: [SRC.fssaiClaims] }
    ],
    terms: [
      { term: 'Fruit drink', simple: 'A drink with a small share of fruit (at least 10% in India) plus water and sugar. Not the same as fruit juice.' },
      { term: 'INS number', simple: 'International code for a food additive, for example INS 330 is citric acid.' },
      { term: 'Nature-identical flavour', simple: 'Flavour made in a lab that is chemically the same as the natural flavour.' }
    ],
    brand_history: { warning: false, summary: 'No regulator action found for this sample brand.', items: [] },
    alternatives: [
      { name: 'A fresh mango or mango slices', why: 'All the fruit and fibre, no added sugar or additives', certification: '', score_estimate: null, url: '' },
      { name: 'Fruit juice labelled "no added sugar"', why: 'More fruit and less added sugar than a fruit drink; check the label', certification: '', score_estimate: null, url: '' }
    ],
    issues: ['"No added preservatives" clashes with INS 211 in the ingredients', 'High sugar: about 7 teaspoons per 200 ml pack', '"100% natural" is not shown to meet FSSAI conditions'],
    checked_against: ['FSSAI (Advertising and Claims) Regulations, 2018', 'FSSAI standards: fruit drinks', 'UK FSA front-of-pack nutrition guidance'],
    food: {
      type: 'Fruit drink (ready to serve)', is_drink: true, pack: '200 ml', basis: 'per 100 ml',
      key_ingredient: { name: 'Mango pulp', percent: 12, min_required: 10, rule: 'FSSAI fruit drink standard', note: 'Above the legal minimum, but the rest is mostly water and sugar.' },
      nutrition: [
        { key: 'energy', name: 'Energy', value: 62, unit: 'kcal' },
        { key: 'other', name: 'Carbohydrate', value: 15.3, unit: 'g' },
        { key: 'sugars', name: 'of which sugars', value: 14.6, unit: 'g' },
        { key: 'protein', name: 'Protein', value: 0.1, unit: 'g' },
        { key: 'fat', name: 'Fat', value: 0, unit: 'g' },
        { key: 'saturates', name: 'of which saturates', value: 0, unit: 'g' },
        { key: 'salt', name: 'Salt', value: 0.03, unit: 'g' }
      ],
      sugar_g_per_pack: 29.2, sugar_tsp_per_pack: 7,
      ingredients: ['Water', 'Sugar', 'Mango pulp (12%)', 'Acidity regulator (INS 330)', 'Antioxidant (INS 300)', 'Preservative (INS 211)', 'Colour (INS 110)', 'Added flavour (nature-identical, mango)'],
      additives: [
        { code: 'INS 330', name: 'Citric acid', role: 'Acidity regulator', note: 'Adds tang and helps it keep' },
        { code: 'INS 300', name: 'Ascorbic acid (vitamin C)', role: 'Antioxidant', note: 'Stops colour and taste going off' },
        { code: 'INS 211', name: 'Sodium benzoate', role: 'Preservative', note: 'Stops mould and yeast. Permitted within limits, but it is a preservative' },
        { code: 'INS 110', name: 'Sunset yellow FCF', role: 'Synthetic colour', note: 'Makes the drink look more orange. Permitted within limits' }
      ],
      standards: [
        { rule: 'FSSAI fruit drink standard: at least 10% fruit', result: 'meets', detail: '12% mango pulp is declared on the label.' },
        { rule: 'FSSAI Advertising and Claims Regulations: "No added preservatives"', result: 'fails', detail: 'INS 211 (a preservative) is in the ingredient list.' },
        { rule: 'UK FSA traffic light: sugars', result: 'high', detail: '14.6 g per 100 ml is above the 11.25 g high mark for drinks.' },
        { rule: 'UK FSA traffic light: salt', result: 'low', detail: '0.03 g per 100 ml is at or below the 0.3 g low mark.' }
      ]
    }
  },
  jacket: {
    has_claims: true,
    subject: 'Vireo Active Recycled Running Jacket',
    brand: 'Vireo Active (sample brand)',
    category: 'Apparel: sports jacket',
    summary: 'Three green claims, none backed by independent proof. The jacket may be less green than it sounds.',
    breakdown: { clarity: 6, proof: 10, threshold: 8, record: 18 },
    claims: [
      { text: 'Eco-friendly, planet-positive fabric', status: 'vague', simple: 'The brand says the fabric is good for the environment.', not_mean: 'It does not tell you what the fabric is made of or how it was tested.', verdict: 'Generic words with no details or certificate.', rule: 'CCPA Greenwashing Guidelines 2024: generic terms need qualifiers and proof', sources: [SRC.ccpa] },
      { text: 'Made with recycled polyester', status: 'unconfirmed', simple: 'Some of the fabric is said to come from recycled plastic.', not_mean: 'It does not say how much. It could be 5% or 95%.', verdict: 'No percentage stated and no GRS certificate found.', rule: 'Global Recycled Standard: product label needs 50%+ certified recycled content', sources: [SRC.grs] },
      { text: 'Carbon neutral delivery', status: 'unconfirmed', simple: 'The brand says the delivery emissions are balanced out.', not_mean: 'It usually means offsets were bought elsewhere. Delivery itself still creates emissions.', verdict: 'No offset project or disclosure page found.', rule: 'CCPA 2024: material information must be disclosed (e.g. QR code or link)', sources: [SRC.ccpa] }
    ],
    terms: [
      { term: 'Recycled polyester', simple: 'Polyester fabric made from melted-down plastic, often old bottles, instead of new oil-based plastic.' },
      { term: 'Carbon neutral', simple: 'Emissions are cancelled out on paper, usually by paying for projects like tree planting. It does not mean zero emissions.' },
      { term: 'GRS', simple: 'Global Recycled Standard. A certificate that checks how much recycled material is really in a product.' }
    ],
    brand_history: { warning: false, summary: 'No regulator rulings found for this sample brand.', items: [] },
    alternatives: [
      { name: 'TerraFit Recycled Shell Jacket (sample)', why: '72% recycled content, certificate listed', certification: 'GRS', score_estimate: 81, url: '' },
      { name: 'NorthLeaf Running Jacket (sample)', why: 'Recycled content plus chemical safety testing', certification: 'GRS + OEKO-TEX', score_estimate: 76, url: '' },
      { name: 'Kinetic Basics Windbreaker (sample)', why: 'Recycled percentage verified, one vague claim', certification: 'GRS', score_estimate: 68, url: '' }
    ],
    issues: ['Vague words with no proof', 'Recycled percentage not stated', 'Offset details not disclosed'],
    checked_against: ['CCPA Greenwashing Guidelines 2024', 'Global Recycled Standard', 'Brand disclosure page']
  },
  bottle: {
    has_claims: true,
    subject: 'Packaged drinking water, 500 ml PET bottle',
    brand: 'Hidden for demo',
    category: 'Packaged drinking water',
    summary: 'Specific recycling claim with a plastic registration number, but "100%" needs proof the bottle is actually collected and recycled.',
    breakdown: { clarity: 15, proof: 20, threshold: 17, record: 12 },
    claims: [
      { text: '100% recyclable bottle', status: 'clear', simple: 'The bottle is made of PET plastic (#1), which recycling plants can process.', not_mean: 'It does not mean this bottle will be recycled. That depends on collection.', verdict: '"100%" is an absolute claim; it needs strong proof of collection and recycling.', rule: 'ASCI green claims guidelines: absolute claims need high-level substantiation', sources: [SRC.asci, SRC.ftc] },
      { text: 'PWM Reg. No. printed on label', status: 'confirmed', simple: 'The brand is registered under India\'s Plastic Waste Management (EPR) system.', not_mean: 'Registration alone does not prove the brand meets its recycling targets.', verdict: 'Registration number is printed on the pack.', rule: 'Plastic Waste Management Rules (EPR)', sources: [SRC.epr] },
      { text: 'Crush the bottle after use', status: 'confirmed', simple: 'Instruction to crush the bottle so it is easier to collect and cannot be refilled and resold.', not_mean: 'It is a disposal tip, not a green achievement.', verdict: 'Clear, useful disposal instruction.', rule: 'Disposal information', sources: [] }
    ],
    terms: [
      { term: 'PET (#1)', simple: 'The common clear plastic used for water bottles. Widely recyclable where collection exists.' },
      { term: 'EPR', simple: 'Extended Producer Responsibility. Brands must take back or pay for recycling a share of the plastic they sell.' },
      { term: 'FSSAI', simple: 'India\'s food safety authority. This licence is about food safety, not the environment.' }
    ],
    brand_history: { warning: false, summary: 'Brand hidden for this demo.', items: [] },
    alternatives: [
      { name: 'Reusable steel bottle', why: 'Avoids single-use plastic entirely', certification: 'BIS-marked food-grade steel', score_estimate: 88, url: '' },
      { name: 'Water brand publishing recycled-content (rPET) data', why: 'Shows proof, not just a claim', certification: 'Third-party rPET certificate', score_estimate: 75, url: '' }
    ],
    issues: ['"100%" absolute claim without collection proof'],
    checked_against: ['ASCI green claims guidelines', 'Plastic Waste Management Rules (EPR)', 'US FTC Green Guides']
  },
  tee: {
    has_claims: true,
    subject: 'Terra & Co. Organic Crew Tee (sample)',
    brand: 'Terra & Co. (sample brand)',
    category: 'Apparel: T-shirt',
    summary: 'Certified organic and licence verified online. One vague claim about dyes lowers the score.',
    breakdown: { clarity: 14, proof: 32, threshold: 22, record: 10 },
    claims: [
      { text: '100% Organic Cotton', status: 'confirmed', simple: 'The cotton was grown without synthetic pesticides and fertilisers.', not_mean: 'It does not mean the dyes or factory are eco-friendly.', verdict: 'Meets the GOTS "Organic" grade: at least 95% organic fibre.', rule: 'GOTS label grades', sources: [SRC.gots] },
      { text: 'GOTS certified, licence DEMO-1042', status: 'confirmed', simple: 'An independent body checked the supply chain from fibre to finished shirt.', not_mean: 'It does not cover how the shirt is shipped or sold.', verdict: 'Licence found and active (demo).', rule: 'GOTS public database', sources: [SRC.gots] },
      { text: 'Eco-friendly dyes', status: 'vague', simple: 'The brand says the dyes are less harmful.', not_mean: 'No dye certificate or test result is shown.', verdict: 'Vague term with no proof.', rule: 'CCPA Greenwashing Guidelines 2024', sources: [SRC.ccpa] }
    ],
    terms: [{ term: 'GOTS', simple: 'Global Organic Textile Standard. Certifies organic fibre and checks the whole supply chain, including chemicals and workers.' }],
    brand_history: { warning: true, summary: 'Demo example: an older ad from this sample brand was asked to change a "chemical-free" claim.', items: [{ what: 'Ad claim "chemical-free" asked to be modified (demo example)', who: 'Advertising regulator (demo)', year: '2024', url: '' }] },
    alternatives: [],
    issues: ['One vague claim about dyes'],
    checked_against: ['GOTS label grades', 'CCPA Greenwashing Guidelines 2024']
  }
};

const VAGUE = ['eco-friendly', 'eco friendly', 'environment friendly', 'environmentally friendly', 'earth-friendly', 'planet-friendly', 'planet friendly', 'planet-positive', 'green', 'natural', 'sustainable', 'conscious', 'clean', 'non-toxic', 'chemical-free', 'chemical free', 'responsibly sourced', 'ethical', 'zero waste', 'climate positive', 'nature friendly'];
const SPECIFIC = ['recycled', 'recyclable', 'organic', 'biodegradable', 'compostable', 'carbon neutral', 'net zero', 'net-zero', 'plastic-free', 'plastic free', 'renewable', 'solar', 'emissions', 'offset'];
const CERTS = /\b(GOTS|GRS|FSC|OEKO-TEX|Fairtrade|Fair Trade|EU Ecolabel|Ecomark|BEE|Energy Star|B Corp|bluesign|RCS|PEFC|ISO 14001)\b/i;

function clauses(text) {
  return (text || '').split(/[\n.!?;,]+|\s+and\s+|\s+but\s+/i).map(c => c.trim()).filter(c => c.length > 3);
}

function genericAnalysis(text) {
  const claims = [];
  for (const c of clauses(text)) {
    const lc = c.toLowerCase();
    const vague = VAGUE.find(w => new RegExp(`\\b${w.replace(/-/g, '\\-')}\\b`).test(lc));
    const specific = SPECIFIC.find(w => lc.includes(w));
    const cert = CERTS.test(c);
    const hasNumber = /\d+\s?%/.test(c);
    const certName = (c.match(CERTS) || [])[1] || '';
    const certSrc = /gots/i.test(certName) ? SRC.gots : /grs|rcs/i.test(certName) ? SRC.grs : /oeko/i.test(certName) ? SRC.oeko : /fsc/i.test(certName) ? SRC.fsc : null;
    if (!vague && !specific && !cert) continue;
    if (cert || (specific && hasNumber)) {
      claims.push({ text: c.slice(0, 160), status: 'clear', simple: cert ? 'Names a certification, which can be checked.' : 'A specific, measurable claim.', not_mean: 'Not independently checked in demo mode.', verdict: 'Specific claim; a certificate or report would confirm it.', rule: certSrc ? certSrc.title : 'CCPA Greenwashing Guidelines 2024: claims need verifiable evidence', sources: certSrc ? [certSrc, SRC.ccpa] : [SRC.ccpa] });
    } else if (vague) {
      claims.push({ text: c.slice(0, 160), status: 'vague', simple: `Uses the general word "${vague}".`, not_mean: 'It does not say what exactly is better for the environment, or by how much.', verdict: 'Generic word with no specifics (demo word check).', rule: 'CCPA Greenwashing Guidelines 2024', sources: [SRC.ccpa] });
    } else {
      claims.push({ text: c.slice(0, 160), status: 'unconfirmed', simple: `Mentions "${specific}" without numbers or a certificate.`, not_mean: 'Not independently checked in demo mode.', verdict: 'No percentage or certificate given.', rule: 'CCPA Greenwashing Guidelines 2024: claims need verifiable evidence', sources: [SRC.ccpa] });
    }
  }
  if (!claims.length) {
    return { has_claims: false, subject: 'Selected content', brand: null, category: 'Text', summary: 'No sustainability claims found in this content.', green_score: null, band: 'none', breakdown: { clarity: 0, proof: 0, threshold: 0, record: 0 }, claims: [], terms: [], brand_history: { warning: false, summary: '', items: [] }, alternatives: [], issues: [], checked_against: [] };
  }
  const vagueCount = claims.filter(c => c.status === 'vague').length;
  const clearCount = claims.filter(c => c.status === 'clear').length;
  const clarity = Math.max(2, Math.min(20, 20 - vagueCount * 5 + clearCount * 2));
  return {
    has_claims: true,
    subject: 'Selected content',
    brand: null,
    category: 'Text',
    summary: `Found ${claims.length} green claim(s). Demo mode only runs a word check, so nothing was independently verified.`,
    breakdown: { clarity, proof: 6, threshold: 8 + clearCount * 3, record: 15 },
    claims: claims.slice(0, 8),
    terms: [],
    brand_history: { warning: false, summary: 'Not checked in demo mode.', items: [] },
    alternatives: [],
    issues: vagueCount ? ['Vague words without proof'] : ['Claims need certificates or reports to confirm'],
    checked_against: ['CCPA Greenwashing Guidelines 2024 (word check only)']
  };
}

const FOOD_WORDS = /mango|juice|fruit drink|frooti|maaza|slice|nutrition|sugar|ingredient|kcal|calorie|biscuit|cookie|snack|chips|namkeen|chocolate|cereal|oats|noodle|beverage|preservative|protein bar|health drink|millet|ready to serve|fssai|\bfood\b/;
function demoAnalyze({ text = '', title = '', image }) {
  const t = (text + ' ' + title).toLowerCase();
  let r;
  if (FOOD_WORDS.test(t) && !/drinking water/.test(t)) r = SAMPLES.food;
  else if (image || /bottle|pet\b|drinking water|100% recyclable/.test(t)) r = SAMPLES.bottle;
  else if (/jacket|recycled polyester|planet-positive|carbon neutral delivery/.test(t)) r = SAMPLES.jacket;
  else if (/organic cotton|gots|terra & co/.test(t)) r = SAMPLES.tee;
  else r = genericAnalysis(text);
  return JSON.parse(JSON.stringify(r));
}

const FIXES = [
  // [phrase, short inline replacement, explanation-style fix]
  ['100% sustainable', 'Made with [X]% GOTS-certified organic cotton (licence [number]).', 'Name exactly what is sustainable and prove it, e.g. "made with GOTS-certified organic cotton (licence no.)".'],
  ['100% natural', 'Made with [X]% plant-based ingredients: [names].', 'List the ingredients instead, e.g. "made with 95% plant-based ingredients: [names]".'],
  ['eco-friendly', 'Made with [X]% GRS-certified recycled material.', 'Say what is better and by how much, e.g. "made with 60% GRS-certified recycled polyester".'],
  ['eco friendly', 'Made with [X]% GRS-certified recycled material.', 'Say what is better and by how much, e.g. "made with 60% GRS-certified recycled polyester".'],
  ['planet-friendly', 'Packed in [X]% recycled, FSC-certified paper.', 'Point to a specific, provable feature, e.g. "packed in 100% recycled, FSC-certified paper".'],
  ['carbon neutral', 'Delivery emissions offset through [named project]; details at [link].', 'Disclose that it relies on offsets, name the project and link the proof.'],
  ['net zero', 'Target: net zero by [year], with emissions cut [X]% since [base year].', 'Show it is a target with a published plan and progress so far.'],
  ['chemical-free', 'Tested free of [named substances] to OEKO-TEX Standard 100.', 'Nothing is free of all chemicals. Name the substances and the test.'],
  ['biodegradable', 'Compostable in industrial facilities within [X] days ([test standard]).', 'Give the time, place and test standard.'],
  ['zero waste', '[X]% of factory waste reused or recycled (audited by [body]).', 'Give the percentage and who audited it.'],
  ['sustainable', 'Made with [X]% GOTS-certified organic cotton (licence [number]).', 'Name exactly what is sustainable and prove it.'],
  ['natural', 'Made with [X]% plant-based ingredients: [names].', 'List the ingredients and percentage.'],
  ['green', 'Uses [X]% less energy than our previous model (tested by [lab]).', 'Replace with a measured improvement.'],
  ['clean', 'Made without [named substances].', 'Name what was left out.']
];

function demoAdvertiser({ text = '' }) {
  const issues = [];
  const statements = [];
  const used = [];
  for (const [phrase, inline, fix] of FIXES) {
    if (used.some(u => u.includes(phrase))) continue;
    const re = new RegExp(`(^|[^a-z0-9])(${phrase.replace(/[-%]/g, m => '\\' + m)})(?![a-z0-9])`, 'i');
    if (re.test(text)) {
      used.push(phrase);
      const absolute = /100%|zero|net zero|carbon neutral/.test(phrase);
      issues.push({ phrase, status: absolute ? 'unconfirmed' : 'vague', problem: absolute ? 'Absolute claim. Regulators expect very strong proof for this.' : 'Generic word. Shoppers cannot tell what it means, and the CCPA 2024 guidelines need qualifiers and proof.', rule: absolute ? 'ASCI green claims guidelines; CCPA 2024' : 'CCPA Greenwashing Guidelines 2024', fix });
      if (!statements.includes(inline)) statements.push(inline);
    }
  }
  const numbers = (text.match(/\d+\s?%/g) || []).length;
  let score = 85 - issues.length * 14 + numbers * 4;
  score = Math.max(12, Math.min(95, score));
  return {
    credibility_score: score,
    band: score >= 70 ? 'credible' : score >= 45 ? 'needs_work' : 'risky',
    summary: issues.length ? `${issues.length} phrase(s) could be seen as greenwashing. Replace them with specific, provable facts.` : 'No risky green words found by the demo word check. Keep proof ready for every number you state.',
    issues,
    rewritten: issues.length ? statements.join(' ') + ' Full details and certificates: [QR code / link].' : text,
    certifications: [
      { name: 'GOTS', what: 'Proves organic fibre and a checked supply chain', when: 'If you sell organic cotton or textiles', url: SRC.gots.url },
      { name: 'Global Recycled Standard (GRS)', what: 'Proves how much recycled material is in the product', when: 'If you claim recycled content', url: SRC.grs.url },
      { name: 'OEKO-TEX Standard 100', what: 'Proves the product was tested for harmful substances', when: 'If you claim "safe" or "chemical-free"', url: SRC.oeko.url },
      { name: 'FSC', what: 'Proves wood or paper comes from responsibly managed forests', when: 'For paper packaging or wooden products', url: SRC.fsc.url },
      { name: 'Ecomark (India) / EU Ecolabel', what: 'Official eco-labels for overall environmental performance', when: 'If you want to use general words like "eco-friendly"' }
    ],
    steps: [
      'Replace general words with numbers you can prove (percentages, test results).',
      'Keep a disclosure page with certificates and link it with a QR code on the pack.',
      'Get your claims and data checked by an independent third party before launch.',
      'Do not use "100%", "zero" or "carbon neutral" unless you can show strong evidence.'
    ],
    checked_against: ['CCPA Greenwashing Guidelines 2024', 'ASCI green claims guidelines (demo word check)']
  };
}

const TERMS = {
  'gots': ['certification', 'Global Organic Textile Standard. Confirms a textile is made with organic fibre (95%+ for "organic") and checks chemicals and working conditions in the supply chain.', 'A T-shirt with a GOTS label and licence number.', 'Look for the licence number and check it on the GOTS website.'],
  'grs': ['certification', 'Global Recycled Standard. Confirms how much recycled material is in a product. A product label needs at least 50% certified recycled content.', 'A jacket made from recycled bottles with a GRS tag.', 'Check the recycled percentage, not just the word "recycled".'],
  'fsc': ['certification', 'Forest Stewardship Council. Confirms wood or paper comes from responsibly managed forests.', 'A notebook or paper bag with the FSC tree logo.', 'Check the FSC licence code on the product.'],
  'oeko-tex': ['certification', 'A test label confirming a textile was checked for harmful substances.', 'Baby clothes labelled OEKO-TEX Standard 100.', 'It is about safety, not about being eco-friendly.'],
  'carbon neutral': ['claim word', 'Emissions are balanced out on paper, usually by paying for projects elsewhere. It does not mean the product made no emissions.', '"Carbon neutral delivery" usually means offsets were bought.', 'Ask which offset project and whether emissions were actually cut.'],
  'net zero': ['claim word', 'A target to cut emissions as much as possible and balance the rest. Usually a future goal, not today\'s reality.', '"Net zero by 2040".', 'Check if there is a published plan with yearly targets.'],
  'biodegradable': ['claim word', 'Can be broken down by nature. Without a time and place, the word means little: almost everything breaks down eventually.', 'A "biodegradable" bag that needs an industrial plant.', 'Ask: how long, and where?'],
  'compostable': ['claim word', 'Turns into compost under the right conditions. Many need industrial composting, not a home bin.', 'Compostable cups.', 'Check if it says home or industrial compostable.'],
  'recyclable': ['claim word', 'The material can be recycled if it is collected and a plant accepts it. It does not mean it will be recycled.', 'PET water bottles.', 'Check if your city actually collects it.'],
  'epr': ['technical term', 'Extended Producer Responsibility. Brands must take back or pay for recycling a share of the plastic or electronics they sell.', 'A PWM registration number on a bottle.', 'Registration alone does not prove targets were met.'],
  'pet': ['label symbol', 'Polyethylene terephthalate, plastic number 1. The clear plastic used for most water bottles; widely recyclable.', 'The ♻ 1 symbol on bottles.', 'Recyclable is not the same as recycled.'],
  'rpet': ['technical term', 'Recycled PET: plastic made from used bottles instead of new plastic.', 'A bottle made with 50% rPET.', 'Check the percentage.'],
  'eco-friendly': ['claim word', 'A general word meaning "better for the environment". On its own it proves nothing.', '"Eco-friendly packaging".', 'Ask: better how, and by how much? Look for numbers or a certificate.'],
  'organic': ['claim word', 'Grown without synthetic pesticides and fertilisers. Only meaningful with a certificate.', 'Organic cotton with GOTS.', 'Look for a certification logo and licence number.'],
  'brsr': ['technical term', 'Business Responsibility and Sustainability Report. India\'s required ESG report for large listed companies.', 'A company\'s annual sustainability disclosure.', 'Check if the numbers were independently assured.'],
  'esg': ['technical term', 'Environmental, Social and Governance: how a company handles the planet, people and its own management.', 'An ESG rating or report.', 'Ratings differ a lot between agencies.'],
  'fssai': ['certification', 'Food Safety and Standards Authority of India licence. It is about food safety, not the environment.', 'Licence number on food packs.', 'Not a green claim.'],
  'bee': ['label symbol', 'Bureau of Energy Efficiency star label. More stars mean the appliance uses less electricity.', 'A 5-star AC.', 'Compare stars within the same year\'s rating table.'],
  'ecomark': ['certification', 'India\'s official eco-label for products that meet environmental criteria.', 'Ecomark on detergents or paper.', 'Rarely seen; check the scheme details.'],
  'offset': ['technical term', 'Paying for a project (like tree planting) to balance your own emissions.', 'Airline "offset your flight" options.', 'Offsets do not reduce the product\'s own emissions.'],
  'greenwashing': ['technical term', 'Making something look more environmentally friendly than it really is.', '"100% eco" with no proof.', 'Ask for evidence behind every green claim.'],
  'fairtrade': ['certification', 'Confirms farmers and workers got fair prices and conditions.', 'Fairtrade coffee or cotton.', 'It is mainly about people, partly about environment.'],
  'b corp': ['certification', 'A certification for companies that meet standards on social and environmental performance across the business.', 'A B Corp logo on a brand website.', 'It rates the company, not one product.']
};

function demoSimplify({ term = '' }) {
  const key = term.toLowerCase().replace(/[^a-z0-9 \-]/g, '').trim();
  const hit = TERMS[key] || Object.entries(TERMS).find(([k]) => key.includes(k) || k.includes(key))?.[1];
  if (hit) return { term, type: hit[0], simple: hit[1], example: hit[2], watch_out: hit[3] };
  return { term, type: 'other', simple: 'In demo mode, Labelled explains common green labels and terms. Add an API key to explain any term.', example: '', watch_out: '' };
}

function demoChat({ messages = [] }) {
  const q = (messages[messages.length - 1]?.content || '').toLowerCase();
  for (const [k, v] of Object.entries(TERMS)) {
    if (q.includes(k)) return { text: `**${k.toUpperCase()}**: ${v[1]}\n\nExample: ${v[2]}\n\nWhat to check: ${v[3]}`, sources: [] };
  }
  if (q.includes('greenwash') || q.includes('fake') || q.includes('true')) {
    return { text: 'Greenwashing means making something look greener than it is. Quick checks:\n\n1. **Is it specific?** Numbers and named certificates beat words like "eco-friendly".\n2. **Is there proof?** Look for a licence number, QR code or disclosure page.\n3. **Is it the whole product?** A recyclable box does not make the product green.\n\nIn India, the CCPA 2024 guidelines require green claims to be backed by evidence.', sources: [SRC.ccpa] };
  }
  return { text: 'I can explain any green claim, label or certificate, and tell you what to check. Try: "What does carbon neutral mean?" or "Is GOTS trustworthy?"\n\n(Demo mode: add an API key for live answers.)', sources: [] };
}

function demoComplaint({ snapshot = {}, authority = 'CCPA' }) {
  const claims = (snapshot.analysis?.claims || []).filter(c => c.status !== 'confirmed').map(c => `- "${c.text}": ${c.verdict}`).join('\n') || `- "${(snapshot.text || '').slice(0, 200)}"`;
  const to = authority === 'ASCI' ? 'Advertising Standards Council of India (ASCI): Consumer complaints' : 'Central Consumer Protection Authority (CCPA), via National Consumer Helpline';
  return {
    to,
    subject: `Complaint: possibly misleading environmental claim on ${snapshot.title || snapshot.url || 'a product listing'}`,
    body: `Dear Sir/Madam,

I wish to report environmental claims that appear to be unsubstantiated or misleading.

Where I saw it: ${snapshot.url || '[URL or store]'}
Page: ${snapshot.title || '[page title]'}
Date and time seen: ${snapshot.createdAt ? new Date(snapshot.createdAt).toLocaleString('en-IN') : '[date]'}
Evidence: Labelled snapshot ID ${snapshot.id || '[ID]'}, SHA-256 fingerprint ${snapshot.hash || '[hash]'} (screenshot attached)

Claims of concern:
${claims}

Under the Guidelines for Prevention and Regulation of Greenwashing or Misleading Environmental Claims, 2024, environmental claims must be accurate, specific and supported by verifiable evidence, with material information disclosed to consumers. I could not find such evidence for the claims above.

I request that the company be asked to substantiate these claims, and to correct or withdraw them if they cannot be supported.

Thank you.

Name: [Your name]
Phone / Email: [Your contact]
City: [Your city]`
  };
}

module.exports = { SRC, demoAnalyze, demoAdvertiser, demoSimplify, demoChat, demoComplaint, TERMS };
