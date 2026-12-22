// Builds src/word-root-data.ts: which words of the CEFR lists are made from
// which other word (replace ← place, replacement ← replace). Spelling alone
// finds many chance matches (recent = re + cent), so every pair was reviewed by
// hand; the decisions are kept here.
import { readFile, writeFile } from "node:fs/promises";

const list = (text) => new Set(text.trim().split(/\s+/));
const PREFIXES = list(
  "re dis mis un over under out in im ir il inter fore pre non up down en co anti sub super trans counter mid semi ex",
);
const SUFFIXES = list(
  "ment ness ful less er or able ible ly ship hood ation ition ion al ial ive ative ity ance ence ant ent ous ious y ist ism dom en ize ise ify ish age ward wards ary ery ure ic ical ian ee ess th",
);
// Not made from the word they contain, or so far from its meaning that the link
// would mislead.
const NO_PREFIX = list(`
  cogently coward operation discard discourse dismay dismiss display dissolve
  distill distract dissection disposition disappoint disappointment downward
  endure engender engross entire entry encounter exact example explain expose
  express extend extension extent extract image immediate immigration impair
  impose imposition impress improve impulse increase indeed indifferent inform
  information inhabit inhabitant injury inspire install instill intend intense
  intent intuition invoice intermission intermediate mischief missing outrage
  outstanding outward preeminent preposition preserve pretend preoccupation
  really recent recite recitation recommend recommendation reconciliation
  recourse recover recreation refuse relate relay release remain remark
  remember repair report repose represent repress reprove republic request
  reserve resign resolution resolve resort resource respite restore restrict
  retail retire retired retreat revenue reverb reverse revision reward subside
  subtract supervision transfix transfusion translate transmission transparent
  unscathing enduring undertake unless understand understanding understanding upper upward`);
const NO_SUFFIX = list(`
  competent confident consistent potent latent agent lament moment talent
  urgent solvent stringent referent reminiscent fluent authority cavity
  commodity hospitality polity posterity university vanity army battery belly
  bully busy carry city clammy copy county daddy buddy emergency every fairy
  factory gravy holy honey irony many mommy multiply party penny petty pity
  policy polity ready seedy shy story subsidy supply they tidy tiny toy treaty
  wary weary eighty canal coral dial festival final literal moral oral pastoral
  sandal seal severe several shoal signal spiral virtual rational committee
  settee billion complexion faction legion million mission notion onion passion
  portion profession question ration station version tradition fruition
  intuition conviction affection habitation induction recession succession
  provision expedition corporation certification implication constitution
  fabulation capable portable probable incurable vegetable finance importance
  possible responsible important habitant connotation divination edification
  salvation affectation sensation classic comic logic metric music organic
  panic topic tactic electronic bandage baggage cabbage carriage damage manage
  massage message salvage underage objective passive positive successive
  recessive prospective transitive curator cursor factor floor furor honor
  labor major mayor minor pastor professor suitor tailor traitor outdoor
  coalition position callous gorgeous ponderous adventure endure ensure feature
  legislature mature measure posture temperature treasure filial potential
  colonial adversary diary dispensary salary secretary primary summary literary
  arise paradise promise seize subsidize forward toward towards wayward truism
  organism political signify testify spaceship warship awful artery gallery
  lottery surgery banish brandish finish flourish impish polish rubbish vanish
  competence confidence offence curious furious spurious vicious youth earth
  forth north tooth early belly bubbly curly imply lily only verily gingerly
  witness business harness department apartment supplement element needless
  tension prosperous inclement regiment mean legal cellist comment ally apply stately
  compliment publication`);
// -er and -en are mostly chance or inflection, so here the real ones are named.
const ONLY = {
  er: list(`
    adviser amplifier backpacker baker banker blogger bomber boxer broadcaster
    browser builder buyer caller carrier cleaner climber commander composer
    computer consumer container cooker dancer dealer defender designer diver
    driver employer emulsifier entertainer examiner explorer farmer fiddler
    fighter follower footballer foreigner freezer gardener golfer heater helper
    holder hunter interpreter interviewer intruder islander jeweler jeweller
    keeper killer laborer labourer leader learner lecturer lighter listener
    lover maker manager mover murderer observer offender officer organiser
    organizer owner painter performer photographer player prayer preacher
    presenter printer prisoner producer programmer publisher reader reminder
    reporter researcher retailer rider ruler runner seller server settler
    shoplifter shopper singer skateboarder smoker speaker sticker supplier
    supporter swimmer teacher teenager thinker thriller trader trainer
    transmitter traveler traveller user viewer villager voter waiter walker
    winner worker writer`),
  en: list(`
    broaden dampen deaden fasten frighten golden heighten lengthen lessen
    lighten stiffen straighten strengthen threaten tighten weaken widen wooden
    worsen`),
};
// Words with more than one possible root.
const ROOT = {
  conversion: "convert",
  definition: "define",
  diversion: "divert",
  extension: "extend",
  fabrication: "fabricate",
  extensive: "extend",
  fatal: "fate",
  intensive: "intense",
  misleading: "mislead",
  notable: "note",
  offensive: "offend",
  opposition: "oppose",
  plumage: "plume",
  production: "produce",
  racial: "race",
  scary: "scare",
  singer: "sing",
  uneasy: "easy",
  unfriendly: "friendly",
  unlikely: "likely",
  unworldly: "worldly",
};

const directory = new URL("../resources/cefr/", import.meta.url);
const words = new Set();
for (const file of [
  "cefrj-vocabulary-profile-1.5.csv",
  "octanove-vocabulary-profile-c1c2-1.0.csv",
])
  for (const line of (await readFile(new URL(file, directory), "utf8"))
    .split("\n")
    .slice(1))
    for (const word of line.split(",")[0].replace(/"/g, "").split("/"))
      if (/^[a-z]{3,}$/.test(word.trim())) words.add(word.trim());

const { suffixRoots } = await import("../src/word-roots.ts");
const children = new Map();
const chance = [];
for (const word of [...words].sort()) {
  const bySuffix = [];
  const byPrefix = [];
  for (const suffix of SUFFIXES)
    for (const root of suffixRoots(word, suffix))
      if (root.length >= 3 && root !== word && words.has(root))
        if (ONLY[suffix] ? ONLY[suffix].has(word) : !NO_SUFFIX.has(word))
          bySuffix.push(root);
        else chance.push(word);
  for (const prefix of PREFIXES) {
    const root = word.slice(prefix.length);
    if (word.startsWith(prefix) && root.length >= 3 && words.has(root))
      if (NO_PREFIX.has(word)) chance.push(word);
      else byPrefix.push(root);
  }
  bySuffix.sort(
    (a, b) =>
      Number(word.startsWith(b)) - Number(word.startsWith(a)) ||
      b.length - a.length,
  );
  const root = ROOT[word] ?? bySuffix[0] ?? byPrefix[0];
  if (root) children.set(root, [...(children.get(root) ?? []), word]);
}
const derived = new Set([...children.values()].flat());
const lines = [...children]
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([root, made]) => `${root}: ${made.join(" ")}`);
const rejected = [...new Set(chance)].filter((word) => !derived.has(word));
const wrapped = rejected
  .sort()
  .join(" ")
  .replace(/(.{1,78})(?: |$)/g, "$1\n")
  .trim();
await writeFile(
  new URL("../src/word-root-data.ts", import.meta.url),
  `// Generated by scripts/build-word-root-data.mjs. Do not edit by hand.
// Words of the CEFR lists (CEFR-J 1.5 and Octanove C1/C2) by the word they are
// made from, and words that only look as if they were made from another one.
export const DERIVED = \`
${lines.join("\n")}
\`;
export const CHANCE = \`
${wrapped}
\`;
`,
);
console.log(`${derived.size} derived words, ${rejected.length} chance matches`);
