/**
 * Conquistas do Grand Theft Auto VI (Xbox Series X|S): 55 itens, 1.000 G.
 * Nomes, descrições, gamerscore e secretas conferidos em duas fontes públicas independentes
 * (gta.wiki, que cita Xbox Achievements e PSN Profiles, e GamesFuze), em 2026-12-09.
 * Não é dado oficial da Microsoft nem da Rockstar; os nomes e descrições ficam no original em inglês.
 * As imagens oficiais (arte da Rockstar) não vão no pacote: o app as busca na gta.wiki (electron/achievement-images.ts).
 */
export type AchievementTier = 'platinum' | 'gold' | 'silver' | 'bronze';

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  gamerscore: number;
  /** Nível do troféu equivalente no PlayStation (só informativo). */
  tier: AchievementTier;
  hidden: boolean;
  /** A conquista Mítica: desbloqueia quando todas as outras estão desbloqueadas. */
  mythic?: boolean;
}

export const ACHIEVEMENTS_SOURCES = ['https://gta.wiki/w/Achievements_and_Trophies_in_GTA_VI', 'https://gamesfuze.com/gta-6-wiki/achievements/'];
export const ACHIEVEMENTS_TOTAL_G = 1000;

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "vice-got-a-price", name: "Vice Got a Price!", description: "Congratulations! You're a Leonida Legend.", gamerscore: 0, tier: 'platinum', hidden: false, mythic: true },
  { id: "just-like-paradise", name: "Just Like Paradise", description: "Complete Gone Fishing.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "paradise-lost", name: "Paradise Lost", description: "Complete Chapter 1.", gamerscore: 20, tier: 'bronze', hidden: true },
  { id: "t-s-ass-drug-money", name: "T**s Ass Drug Money", description: "Complete Chapter 2.", gamerscore: 20, tier: 'bronze', hidden: true },
  { id: "vice-city-baby", name: "Vice City, Baby!", description: "Complete Chapter 3.", gamerscore: 20, tier: 'bronze', hidden: true },
  { id: "top-of-the-world-ma", name: "Top Of The World, Ma", description: "Complete Chapter 4.", gamerscore: 20, tier: 'bronze', hidden: true },
  { id: "you-gotta-know-when-to-get-off", name: "You Gotta Know When to Get Off", description: "Complete the final mission.", gamerscore: 50, tier: 'gold', hidden: true },
  { id: "trust", name: "Trust", description: "Complete Breakfast Run.", gamerscore: 10, tier: 'bronze', hidden: true },
  { id: "break-the-bank", name: "Break the Bank", description: "Complete The Cartel Heist.", gamerscore: 25, tier: 'bronze', hidden: true },
  { id: "family-matters", name: "Family Matters", description: "Complete Child's Play.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "dwnfall", name: "DWNFALL", description: "Complete Headliners.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "hi-jacked", name: "Hi-Jacked", description: "Complete VCIA Takedown.", gamerscore: 25, tier: 'bronze', hidden: true },
  { id: "snow-storm", name: "Snow Storm", description: "Complete Operation Savage Glory.", gamerscore: 25, tier: 'bronze', hidden: true },
  { id: "a-long-road", name: "A Long Road", description: "Attain 100% Completion.", gamerscore: 100, tier: 'gold', hidden: false },
  { id: "cunning-stunts", name: "Cunning Stunts", description: "Complete 250 Stunts.", gamerscore: 40, tier: 'silver', hidden: false },
  { id: "master-of-none", name: "Master of None", description: "Try each type of activity once.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "the-shootist", name: "The Shootist", description: "Earn a gold medal in all Shooting Range challenges.", gamerscore: 40, tier: 'silver', hidden: false },
  { id: "top-fun", name: "Top Fun", description: "Win a Top Fun Drone Race at every location.", gamerscore: 15, tier: 'bronze', hidden: false },
  { id: "earn-cash-not-kudos", name: "Earn Cash, Not Kudos", description: "Win 20 different races.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "baited-my-tackle", name: "Baited My Tackle", description: "Beat Cal in a fishing challenge.", gamerscore: 10, tier: 'bronze', hidden: false },
  { id: "stick-fiddler", name: "Stick Fiddler", description: "Complete an arcade game.", gamerscore: 10, tier: 'bronze', hidden: false },
  { id: "road-to-rehabilitation", name: "Road to Rehabilitation", description: "Complete the final mission for Andy.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "this-was-no-boat-accident", name: "This Was No Boat Accident", description: "Complete the final mission for Kenton.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "the-lone-rider", name: "The Lone Rider", description: "Complete the final mission for Billy.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "strangers-freaks", name: "Strangers & Freaks", description: "Complete 8 mission strands for strangers across the state of Leonida.", gamerscore: 30, tier: 'silver', hidden: false },
  { id: "supply-demand", name: "Supply & Demand", description: "Complete the final mission for Randy.", gamerscore: 20, tier: 'bronze', hidden: true },
  { id: "spin-on-this", name: "Spin On This!", description: "Complete the final mission for Tyrone.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "positive-mental-attitude", name: "Positive Mental Attitude", description: "Meditate at every spot across Leonida.", gamerscore: 10, tier: 'bronze', hidden: false },
  { id: "fair-game", name: "Fair Game", description: "Hunt a unique animal for Bret.", gamerscore: 15, tier: 'bronze', hidden: true },
  { id: "dont-touch-my-deck", name: "Don't Touch My Deck", description: "Complete 3 Collectible Card Sets.", gamerscore: 30, tier: 'silver', hidden: false },
  { id: "you-wainker", name: "You WAiNKer!", description: "WAiNK It at 100 locations.", gamerscore: 30, tier: 'silver', hidden: false },
  { id: "one-last-thing", name: "One Last Thing", description: "Complete 50 Challenges.", gamerscore: 5, tier: 'bronze', hidden: false },
  { id: "hot-together", name: "Hot Together", description: "Lose a 4 star Wanted Level with your partner and escape the heat.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "retail-therapy", name: "Retail Therapy", description: "Rob 3 shops back-to-back with your partner without losing your Wanted Level.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "whip-it-good", name: "Whip It Good", description: "Discover 100 vehicles.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "gunslinger", name: "Gunslinger", description: "Take down 5 enemies in a single use of Combat Focus.", gamerscore: 10, tier: 'bronze', hidden: false },
  { id: "catch-me-if-you-can", name: "Catch Me If You Can", description: "Make an unscheduled departure at VCIA.", gamerscore: 10, tier: 'bronze', hidden: true },
  { id: "challenging-tank", name: "Challenging Tank", description: "Kinda hot in these Rhinos.", gamerscore: 10, tier: 'bronze', hidden: true },
  { id: "sneakthief", name: "Sneakthief", description: "Rob a jewelry store without being detected.", gamerscore: 10, tier: 'bronze', hidden: false },
  { id: "maximum-withdrawal", name: "Maximum Withdrawal", description: "Rob 5 Bank Vaults and escape.", gamerscore: 40, tier: 'silver', hidden: false },
  { id: "a-classic-blitz-play", name: "A Classic Blitz Play", description: "Rob an Armored Truck and escape.", gamerscore: 10, tier: 'bronze', hidden: false },
  { id: "the-goodtime-state", name: "The Goodtime State", description: "Explore all of Leonida.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "pest-control", name: "Pest Control", description: "Rob an Illegal Operation belonging to each gang.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "in-the-beginning", name: "In The Beginning...", description: "Enjoy a cocktail with a view on Ocean Beach.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "capital-offense", name: "Capital Offense", description: "Smash your way out of a vehicle showroom in classic style.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "lets-go-bowling", name: "Let's Go Bowling", description: "Follow-through at the Kolt & Associates' bowling alley.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "personal-best", name: "Personal Best", description: "A partnership with mass appeal.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "actions-speak-louder", name: "Actions Speak Louder", description: "Choices made (for better or worse).", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "bad-luck-i-guess", name: "Bad Luck, I Guess", description: "Second time's the charm.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "the-truth-is-out-there", name: "The Truth Is Out There", description: "What the hell just happened?", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "ten-pin", name: "Ten Pin", description: "Bowl 'em over with a melee drive-by.", gamerscore: 5, tier: 'bronze', hidden: true },
  { id: "dime-on-the-dollar", name: "Dime on the Dollar", description: "Earn $250,000 laundering Marked Bills through your contacts.", gamerscore: 20, tier: 'bronze', hidden: false },
  { id: "treat-yo-self", name: "Treat Yo Self", description: "Spend $100,000 across all shops.", gamerscore: 15, tier: 'bronze', hidden: false },
  { id: "little-boxes", name: "Little Boxes", description: "Purchase all garage properties.", gamerscore: 15, tier: 'bronze', hidden: false },
  { id: "on-the-spot", name: "On the Spot", description: "Register 10 vehicles to the Scooter Bros app.", gamerscore: 15, tier: 'bronze', hidden: false },
];

export const ACHIEVEMENTS_BY_ID = new Map(ACHIEVEMENTS.map(a => [a.id, a]));
