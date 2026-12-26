import type { ChessDefinition } from "../chess/chess.js";
import { acquireEquipment } from "../equipment/acquire.js";
import { leithanienDrum } from "../equipment/leithanien-drum.js";

const shared = {
    normalId: "chess_char_3_01_a",
    tier: 3,
    operatorId: "char_4047_pianst",
    equipmentSlots: 2,
    sellPrice: 1,
    covenants: ["LEITHANIEN", "FORTITUDE"],
} as const;

const goldenCzerny: ChessDefinition = {
    ...shared,
    id: "chess_char_3_01_b",
    isGolden: true,
    configuration: {
        elite: 2,
        level: 60,
        skillLevel: 7,
        potential: 1,
        trust: 0,
        skillIndex: 1,
        module: { id: "uniequip_002_pianst", level: 1 },
    },
    promotion: null,
    onAcquire(player) {
        const next = acquireEquipment(player, leithanienDrum);
        return acquireEquipment(next, leithanienDrum);
    },
};

export const czerny: ChessDefinition = {
    ...shared,
    id: shared.normalId,
    isGolden: false,
    configuration: {
        elite: 2,
        level: 1,
        skillLevel: 4,
        potential: 1,
        trust: 0,
        skillIndex: 1,
        module: null,
    },
    promotion: { count: 3, target: goldenCzerny },
    onAcquire(player) {
        return acquireEquipment(player, leithanienDrum);
    },
};
