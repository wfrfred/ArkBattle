import { offerChoice } from "../decision.js";
import { dispatch } from "../hook.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { drawPromotionOptions } from "../shop/stock.js";
import type { Chess, ChessId } from "./chess.js";
import { createChess, insert, reclaimEquipment, removeFromInventory } from "./inventory.js";

export interface PromotedContext {
    readonly player: PlayerIndex;
    readonly materials: readonly Chess[];
    readonly product: Chess;
    readonly ordinal: number;
    readonly cause: "MERGE" | "DIRECT";
}

function recruit(match: MatchState, player: PlayerIndex): MatchState {
    const { state, value } = drawPromotionOptions(match, player);
    if (!value.length) {
        return state;
    }
    return offerChoice(state, player, {
        source: "promotion",
        phase: "PREPARATION",
        remaining: 1,
        recruitment: true,
        options: value.map((definition) => ({
            id: definition.id,
            price: 0,
            result: { type: "REWARD", reward: { type: "OPERATOR", definition } },
        })),
    });
}

export function planPromotion(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    direct = false,
) {
    const self = match.players[player];
    const current = self?.inventory.chess.get(chess);
    const promotion = current?.definition.promotion;
    if (!self || !current || !promotion || (direct && self.inventory.pending.includes(chess))) {
        return null;
    }
    if (!Number.isSafeInteger(promotion.count) || promotion.count < 2) {
        throw new RangeError("a promotion requires at least two materials");
    }
    const materials = [current];
    if (!direct) {
        for (const item of self.inventory.chess.values()) {
            if (
                item.id !== chess &&
                !self.inventory.pending.includes(item.id) &&
                !self.inventory.acquiring.has(item.id) &&
                item.definition.id === current.definition.id
            ) {
                materials.push(item);
                if (materials.length === promotion.count) {
                    break;
                }
            }
        }
        if (materials.length < promotion.count) {
            return null;
        }
    }
    const ids = new Set(materials.map((item) => item.id));
    const placement = self.formation.placements.find(
        ({ entry }) => entry.type === "OPERATOR" && ids.has(entry.chess),
    );
    const product = createChess(self, promotion.target);
    const ordinal = self.roundStats.promotions + 1;
    const next = updatePlayer(match, player, (state) => ({
        ...insert(removeFromInventory(state, ids, product.id), product, placement),
        roundStats: { ...state.roundStats, promotions: ordinal },
    }));
    return {
        next,
        context: {
            player,
            materials,
            product,
            ordinal,
            cause: direct ? "DIRECT" : "MERGE",
        } satisfies PromotedContext,
    };
}

export function resolvePromotion(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    direct = false,
): MatchState {
    const plan = planPromotion(match, player, chess, direct);
    if (!plan) {
        return match;
    }
    const hooks = match.players[player]!.strategy.definition.hooks?.promoted;
    match = reclaimEquipment(plan.next, player, plan.context.materials);
    if (!direct) {
        match = recruit(match, player);
    }
    return dispatch(match, hooks, plan.context);
}
