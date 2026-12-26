import type { CovenantDefinition } from "../../core/index.js";

export const investor: CovenantDefinition = {
    id: "INVESTOR",
    area: "BOARD_AND_BENCH",
    tiers: [
        { count: 3, maxCount: null, layers: 0 },
        { count: 3, maxCount: null, layers: 100 },
    ],
    milestones: [],
    rewardBasis: "TOTAL",
    rewardInterval: null,
    contributions: {
        gainCount: [(_, { covenant }) => (covenant.tier === 2 ? 3 : 2)],
    },
};
