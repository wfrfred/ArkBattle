import type { CovenantDefinition } from "../../core/covenant/index.js";

export const investor: CovenantDefinition = {
    id: "INVESTOR",
    area: "BOARD_AND_DECK",
    tiers: [{ count: 3 }, { count: 3, layers: 100 }],
    contributions: {
        gainCount: [(_, { covenant }) => (covenant.tier === 2 ? 3 : 2)],
    },
};
