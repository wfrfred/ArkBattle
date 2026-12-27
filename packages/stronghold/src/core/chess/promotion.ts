import { offerChoice } from "../decision/decision.js";
import { acceptsFormation } from "../formation/board.js";
import { reconcileFormation } from "../formation/summons.js";
import { dispatch } from "../hook.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { sampleForPlayer } from "../random.js";
import { availableOperators, occupyOperator, releaseOperator } from "../pool/index.js";
import { isPendingChess, type Chess, type ChessId, type InventoryState } from "./chess.js";
import { createChess, insert, mergeReturnedEquipment, removeCarriers } from "./inventory.js";

export interface PromotedContext {
    readonly player: PlayerIndex;
    readonly materials: readonly Chess[];
    readonly product: Chess;
    readonly ordinal: number;
    readonly cause: "MERGE" | "DIRECT";
}

function recruit(match: MatchState, player: PlayerIndex): MatchState {
    const { promotionOptions } = match.definition;
    if (!promotionOptions) {
        return match;
    }

    const self = match.players[player]!;
    const tier = Math.min(6, self.shop.level + 1);
    const pool = availableOperators(match, player)
        .filter(({ definition }) => definition.tier === tier)
        .map(({ definition }) => definition);
    const { state, value } = sampleForPlayer(match, player, pool, promotionOptions);
    if (!value.length) {
        return state;
    }

    return offerChoice(state, player, {
        source: "promotion",
        phase: "PREPARATION",
        remaining: 1,
        recruitment: true,
        deliverTogether: false,
        options: value.map((definition) => ({
            id: definition.normal.id,
            price: 0,
            result: { type: "REWARD", reward: { type: "OPERATOR", definition, form: "NORMAL" } },
        })),
    });
}

function mergeMaterials(
    inventory: InventoryState,
    current: Chess,
    count: number,
    trigger: "GAIN" | "REFILL",
): Chess[] | null {
    const visible: Chess[] = [];
    let incoming: Chess | undefined;

    for (const item of inventory.chess.values()) {
        if (
            inventory.acquiring.has(item.id) ||
            item.definition !== current.definition ||
            item.form !== current.form
        ) {
            continue;
        }
        if (!isPendingChess(inventory, item.id)) {
            visible.push(item);
        } else if (trigger === "GAIN" && item.id >= current.id) {
            // 本次取得期间新发的待放棋子可发起晋升，但不能作为另一枚棋子的材料。
            incoming ??= item;
        }
    }

    const source = visible.length >= count ? current : incoming;
    if (!source) {
        return null;
    }

    const partners = visible.filter((item) => item.id !== source.id).slice(0, count - 1);

    return partners.length === count - 1 ? [source, ...partners] : null;
}

export function promote(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    trigger: "GAIN" | "REFILL" | "DIRECT",
): MatchState {
    const self = match.players[player];
    const current = self?.inventory.chess.get(chess);
    const golden = current?.definition.golden;
    if (
        self?.eliminatedRound !== null ||
        !current ||
        !golden ||
        current.form === golden ||
        (trigger === "DIRECT" && isPendingChess(self.inventory, chess))
    ) {
        return match;
    }

    const materials =
        trigger === "DIRECT"
            ? [current]
            : mergeMaterials(self.inventory, current, golden.requiredCopies, trigger);
    if (!materials) {
        return match;
    }

    const product = createChess(self, current.definition, golden);
    const ordinal = self.roundStats.promotions + 1;
    const context: PromotedContext = {
        player,
        materials,
        product,
        ordinal,
        cause: trigger === "DIRECT" ? "DIRECT" : "MERGE",
    };
    const ids = new Set(materials.map((item) => item.id));

    for (const item of materials) {
        match = releaseOperator(match, player, item);
    }

    match = occupyOperator(match, player, product);
    const remaining = removeCarriers(match.players[player]!, ids, product.id);
    const state = { ...remaining, roundStats: { ...remaining.roundStats, promotions: ordinal } };

    for (const placement of self.formation.placements) {
        if (placement.entry.type !== "OPERATOR" || !ids.has(placement.entry.chess)) {
            continue;
        }

        const candidate = updatePlayer(match, player, () => insert(state, product, placement));
        const next = reconcileFormation(candidate, player);
        if (acceptsFormation(next, player, next.players[player]!.formation)) {
            return settlePromotion(next, context);
        }
    }

    const next = updatePlayer(match, player, () => insert(state, product, null));

    return settlePromotion(reconcileFormation(next, player), context);
}

function settlePromotion(next: MatchState, context: PromotedContext): MatchState {
    const { player, materials, cause } = context;
    const hooks = next.players[player]!.strategy.definition.hooks?.promoted;
    let match = mergeReturnedEquipment(next, player, materials);
    if (cause === "MERGE") {
        match = recruit(match, player);
    }

    return dispatch(match, hooks, context);
}
