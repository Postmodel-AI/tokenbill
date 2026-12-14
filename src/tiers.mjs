export const TIERS = [
  {
    "tier": 1,
    "id": "token-tourist",
    "min": 0,
    "name": "Token Tourist",
    "roast": "A few prompts in. Already an AI expert."
  },
  {
    "tier": 2,
    "id": "prompt-regular",
    "min": 500,
    "name": "Prompt Regular",
    "roast": "You say “last question” like you mean it."
  },
  {
    "tier": 3,
    "id": "token-goblin",
    "min": 5000,
    "name": "Token Goblin",
    "roast": "Even your follow-up questions have follow-ups."
  },
  {
    "tier": 4,
    "id": "senior-token-burner",
    "min": 20000,
    "name": "Senior Token Burner",
    "roast": "Your “tiny fix” has its own changelog."
  },
  {
    "tier": 5,
    "id": "chief-token-officer",
    "min": 50000,
    "name": "Chief Token Officer",
    "roast": "You asked AI to make it shorter. The receipt is still printing."
  },
  {
    "tier": 6,
    "id": "token-tycoon",
    "min": 100000,
    "name": "Token Tycoon",
    "roast": "Your side project needs a finance department."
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
    "roast": "The cloud checks your calendar before scheduling maintenance."
  }
];
export function getTier(cost) {
 if (cost == null) return null;
 if (!Number.isFinite(cost) || cost < 0) throw new Error("Invalid API cost");
 return [...TIERS].reverse().find(t => cost >= t.min);
}
