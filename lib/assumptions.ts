// All business constants live here. Placeholders are labelled as assumptions in the UI.

/** Players transfer money to this account by hand and WhatsApp a screenshot; an admin then approves it. */
/** Testing phase: only the 3-day Plus plan can be bought (again each time it ends). Set to true to open the monthly plan. */
export const PLUS_MONTH_OPEN: boolean = false;

export const PAY_TO = {
  accountName: "Sofia Shoaib",
  jazzcash: "03342971817",
  whatsapp: "03342971817",
} as const;

export const A = {
  padelCourtPrice: 7000, // Rs/hr (from our research)
  spendPerPlayerPerGame: 1500, // placeholder
  gamesPerPlayerPerMonth: 2, // placeholder
  offPeakShare: 0.4, // placeholder
  offPeakFee: 0.1, // our model
  playerSubscription: 700, // Rs/month (our model)
  plusDays: 30,
  plusTrialPrice: 70, // Rs for 3 days; can be bought again whenever Plus has ended
  plusTrialDays: 3,
  venuePro: 5000, // Rs/month (placeholder)
  playersPakistan: 1_000_000, // placeholder
  playersKarachi: 150_000, // placeholder
  year1SomPlayers: 4500, // placeholder
  year1Venues: 15, // placeholder
  courtsPerVenue: 3, // placeholder
  offPeakHourMargin: 2500, // placeholder: extra venue margin from one filled off-peak hour
  // Product rules
  lateCancelCutoffHours: 12,
  fillCutoffHours: 3, // unfilled games are cancelled & refunded this long before start
  fitRange: 0.6,
  kFactor: 0.08,
  kProvisional: 0.16,
  provisionalGames: 2,
  ratingMin: 1.0,
  ratingMax: 5.0,
  currency: "Rs",
  timezone: "Asia/Karachi",
  areas: [
    "Bahadurabad", "Clifton", "DHA", "Federal B Area", "Gulistan-e-Johar", "Gulshan", "Korangi", "Malir",
    "Nazimabad", "North Nazimabad", "PECHS", "Saddar",
  ],
} as const;

export const DEFAULT_TIERS = [
  { name: "Bronze", min: 1.0, max: 2.4 },
  { name: "Silver", min: 2.5, max: 3.2 },
  { name: "Gold", min: 3.3, max: 4.0 },
  { name: "Platinum", min: 4.1, max: 5.0 },
];

// Year-1 revenue at SOM placeholders
export function year1Revenue() {
  const players = A.year1SomPlayers;
  const monthlyGames = players * A.gamesPerPlayerPerMonth;
  const offPeakGmv = monthlyGames * A.spendPerPlayerPerGame * A.offPeakShare * 12;
  const offPeakFee = offPeakGmv * A.offPeakFee;
  const playerSubs = players * A.playerSubscription * 12;
  const venuePro = A.year1Venues * A.venuePro * 12;
  return { offPeakFee, playerSubs, venuePro, total: offPeakFee + playerSubs + venuePro };
}
