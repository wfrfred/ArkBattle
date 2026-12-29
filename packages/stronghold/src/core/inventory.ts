import type { Contribution } from "arkbattle/core/common/contribution.js";
import type { Chess, ChessId, GainCount } from "./chess/chess.js";
import type { Equipment } from "./equipment/equipment.js";

export type PendingItem =
    | { readonly type: "OPERATOR"; readonly chess: ChessId }
    | { readonly type: "EQUIPMENT"; readonly item: Equipment };

export interface State {
    readonly gainCount: readonly Contribution<GainCount>[];
    readonly chess: ReadonlyMap<ChessId, Chess>;
    readonly equipment: readonly (Equipment | null)[];
    readonly acquiring: ReadonlySet<ChessId>;
    readonly pending: readonly PendingItem[];
    readonly nextChessId: number;
    readonly nextEquipmentId: number;
    readonly roundOperatorsGained: number;
    readonly roundItemsGained: number;
    readonly roundPromotions: number;
    readonly roundOperatorsSold: number;
    readonly roundEquipmentMerges: number;
    readonly roundEquipmentUpgrades: number;
}

const initialCounts = {
    roundOperatorsGained: 0,
    roundItemsGained: 0,
    roundPromotions: 0,
    roundOperatorsSold: 0,
    roundEquipmentMerges: 0,
    roundEquipmentUpgrades: 0,
};

export function initialize(equipmentSlots: number): State {
    return {
        gainCount: [],
        chess: new Map(),
        equipment: new Array<null>(equipmentSlots).fill(null),
        acquiring: new Set(),
        pending: [],
        nextChessId: 0,
        nextEquipmentId: 0,
        ...initialCounts,
    };
}

export function resetRound(self: State): State {
    if (
        self.roundOperatorsGained === 0 &&
        self.roundItemsGained === 0 &&
        self.roundPromotions === 0 &&
        self.roundOperatorsSold === 0 &&
        self.roundEquipmentMerges === 0 &&
        self.roundEquipmentUpgrades === 0
    ) {
        return self;
    }

    return { ...self, ...initialCounts };
}

export function isPendingChess(inventory: State, id: ChessId): boolean {
    return inventory.pending.some((entry) => entry.type === "OPERATOR" && entry.chess === id);
}
