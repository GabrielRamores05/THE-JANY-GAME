/**
 * Synthetic, fictional test project — "Grandma Rosa's 60th: The Garden of Wonders".
 * Entirely invented content, used to prove that the same engine runs a different adventure
 * with no source-code changes (NFR-01, QA-014, Product Brief "Reuse" measure).
 */
import { PACKAGE_FORMAT, PACKAGE_VERSION, SCHEMA_VERSION, zPackage, zProject, type ProjectPackage } from '../shared/schema.ts';

const t = '2026-12-04T00:00:00.000Z';
const ch = (id: string, name: string, species: string, relationship: string, sortOrder: number, extra: object = {}) => ({
  id, name, species, relationship, role: '', description: 'Fictional test character.', permission: 'not_required', isHero: false, sortOrder, color: null, assets: {}, ...extra,
});

export function demoProject() {
  return zProject.parse({
    schemaVersion: SCHEMA_VERSION,
    id: 'demo-rosa-60',
    title: "Rosa's Garden of Wonders",
    subtitle: 'A 60th birthday adventure',
    edition: 'LEVEL 60',
    tagline: 'Every seed becomes a story.',
    status: 'draft',
    revision: 1,
    createdAt: t,
    updatedAt: t,
    settings: { heroCharacterId: 'rosa', messengerCharacterId: 'pip', abilities: { dash: true } },
    profile: {
      celebrantName: 'Rosa',
      nickname: 'Grandma Rosa',
      age: 60,
      occasion: '60th Birthday',
      birthday: '2027-03-21',
      deliveryDate: '2027-03-20',
      dna: {
        interest: { text: 'Gardening, baking bread, birdwatching.', source: 'fiction', approved: true },
        personality: { text: 'Patient, warm, curious.', source: 'fiction', approved: true },
      },
    },
    characters: [
      ch('rosa', 'Rosa', 'human', 'Celebrant', 0, { isHero: true, role: 'Hero' }),
      ch('sam', 'Sam', 'human', 'Grandson', 1, { role: 'Seed keeper' }),
      ch('pip', 'Pip', 'dog', 'Pet', 2, { role: 'Messenger' }),
      ch('wren', 'Wren', 'fictional', 'Garden spirit', 3),
      ch('tabby', 'Tabby', 'cat', 'Neighbour cat', 4),
    ],
    assets: [],
    rewards: [
      { id: 'badge-patience', label: 'Badge of Patience', quality: 'Patience', color: '#9BD67A', sortOrder: 1 },
      { id: 'badge-warmth', label: 'Badge of Warmth', quality: 'Warmth', color: '#F7A8B8', sortOrder: 2 },
    ],
    worlds: [
      {
        id: 'seed-meadow', sortOrder: 1, title: 'Seed Meadow', subtitle: 'Plant the first row', dnaLink: 'Gardening (fictional)',
        theme: { sky: '#CFEFFF', ground: '#A6D97E', accent: '#FFE08A', decor: ['🌷', '🌻', '🪴'] },
        cast: [{ characterId: 'sam', line: 'Each seed goes in its own pot, Grandma!' }],
        challenge: {
          id: 'seed-meadow-ch', title: 'Sow the seeds', objective: 'Carry each seed packet to its matching pot.', rewardId: 'badge-patience',
          config: {
            mechanic: 'collect',
            items: [
              { id: 'tomato', label: 'Tomato seeds', icon: '🍅' },
              { id: 'carrot', label: 'Carrot seeds', icon: '🥕' },
              { id: 'sunflower', label: 'Sunflower seeds', icon: '🌻' },
            ],
            dropZones: [
              { id: 'pot-1', label: 'Tomato pot', icon: '🪴' },
              { id: 'pot-2', label: 'Carrot pot', icon: '🪴' },
              { id: 'pot-3', label: 'Sunflower pot', icon: '🪴' },
            ],
            wanderers: { characterIds: ['tabby'], mischief: true },
          },
        },
      },
      {
        id: 'bakery', sortOrder: 2, title: 'Bread Bakery', subtitle: 'Warm loaves', dnaLink: 'Baking (fictional)',
        theme: { sky: '#FFE9D2', ground: '#E8C9A0', accent: '#F7A8B8', decor: ['🥐', '🧁'] },
        cast: [{ characterId: 'wren', line: 'Catch the loaves before they cool!' }],
        challenge: {
          id: 'bakery-ch', title: 'Catch the bread', objective: 'Catch 5 loaves.', rewardId: 'badge-warmth',
          config: { mechanic: 'catch', target: 5, speed: 1, items: [{ id: 'loaf', label: 'Loaf', icon: '🍞' }, { id: 'bun', label: 'Bun', icon: '🥯' }] },
        },
      },
    ],
    scenes: [
      { id: 'prologue', title: 'Prologue', placement: 'prologue', sortOrder: 0, lines: [
        { id: 'p1', speakerId: 'pip', text: 'Woof! The garden has a surprise for your birthday, Rosa!', kind: 'fiction' },
        { id: 'p2', speakerId: null, text: 'Collect two badges to open the secret greenhouse.', kind: 'fiction' },
      ] },
      { id: 'seed-intro', title: 'Arrival', placement: 'world-intro', worldId: 'seed-meadow', sortOrder: 1, lines: [
        { id: 's1', speakerId: 'sam', text: 'The seeds got all mixed up!', kind: 'fiction' },
      ] },
      { id: 'finale-1', title: 'Greenhouse', placement: 'finale', sortOrder: 9, lines: [
        { id: 'f1', speakerId: null, text: 'The greenhouse bursts into bloom.', kind: 'fiction' },
      ] },
    ],
    greetings: [
      { id: 'g1', fromCharacterId: 'sam', fromName: 'Sam', text: 'Happy 60th, Grandma! (fictional test greeting)', approved: true, sortOrder: 1 },
      { id: 'g2', fromCharacterId: null, fromName: 'Unapproved test', text: 'This greeting is NOT approved and must never be shown to the player.', approved: false, sortOrder: 2 },
      { id: 'g3', fromCharacterId: 'wren', fromName: 'Wren', text: 'Sample greeting: placeholder text for testing the finale. Replace with a real message.', approved: false, isSample: true, sortOrder: 3 },
    ],
    finale: {
      title: 'The Secret Greenhouse',
      narratorLine: 'The garden was always growing because of you.',
      birthdayMessage: 'Happy 60th Birthday, Rosa!',
      requiredRewardIds: ['badge-patience', 'badge-warmth'],
      reasonsEnabled: true,
      reasons: ['You always share your harvest.', 'Your bread makes everyone smile.'],
      giftReveal: { enabled: true, title: 'A new greenhouse!', text: 'Fictional test gift reveal.', assetId: null },
    },
  });
}

export function demoPackage(): ProjectPackage {
  return zPackage.parse({ format: PACKAGE_FORMAT, packageVersion: PACKAGE_VERSION, schemaVersion: SCHEMA_VERSION, project: demoProject(), progress: [], manifest: [] });
}
