export const TIERS = [
  {
    "tier": 1,
    "id": "token-tourist",
    "min": 0,
    "name": "Token Tourist",
    "roast": "A small bill and the confidence to give an AI keynote."
  },
  {
    "tier": 2,
    "id": "prompt-regular",
    "min": 500,
    "name": "Prompt Regular",
    "roast": "\u201cJust testing\u201d now has its own budget code."
  },
  {
    "tier": 3,
    "id": "token-goblin",
    "min": 5000,
    "name": "Token Goblin",
    "roast": "That quick question now needs a purchase order."
  },
  {
    "tier": 4,
    "id": "senior-token-burner",
    "min": 20000,
    "name": "Senior Token Burner",
    "roast": "Autocomplete now has a seat at the budget meeting."
  },
  {
    "tier": 5,
    "id": "chief-token-officer",
    "min": 50000,
    "name": "Chief Token Officer",
    "roast": "Finally, a C-suite title where the C stands for cost."
  },
  {
    "tier": 6,
    "id": "token-tycoon",
    "min": 100000,
    "name": "Token Tycoon",
    "roast": "The burn rate of a startup, staffed by a browser tab."
  },
  {
    "tier": 7,
    "id": "data-centre-sponsor",
    "min": 250000,
    "name": "Data Centre Sponsor",
    "roast": "Somewhere, a GPU has you listed as its emergency contact."
  },
  {
    "tier": 8,
    "id": "final-boss",
    "min": 500000,
    "name": "The Final Boss",
    "roast": "A stress test with a billing address."
  }
];
export function getTier(cost) {
 if (cost == null) return null;
 if (!Number.isFinite(cost) || cost < 0) throw new Error("Invalid API cost");
 return [...TIERS].reverse().find(t => cost >= t.min);
}
