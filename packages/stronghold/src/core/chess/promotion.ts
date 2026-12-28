import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { gainCount } from "../covenant/index.js";
import { offerChoice } from "../decision/decision.js";
import { acceptsFormation } from "../formation/board.js";
import { reconcileFormation } from "../formation/summons.js";
import { repeatGain } from "../garrison.js";
import { dispatch } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { occupyOperators, releaseOperators } from "../pool/operations.js";
import { operators } from "../pool/query.js";
import { sample } from "../random.js";
import { isPendingChess, type Chess, type ChessId, type InventoryState } from "./chess.js";
import {
    beginAcquisition,
    createChess,
    endAcquisition,
    insert,
    mergeReturnedEquipment,
    removeCarriers,
} from "./inventory.js";

export interface PromotedContext {
    readonly player: Ref<PlayerState>;
    readonly materials: readonly Chess[];
    readonly product: Chess;
    readonly ordinal: number;
    readonly cause: "MERGE" | "DIRECT";
}

function recruit(match: MatchState, player: Ref<PlayerState>): MatchState {
    const { promotionOptions } = match.definition;
    if (!promotionOptions) {
        return match;
    }

    const self = player.get(match)!;
    const tier = Math.min(6, self.shop.level + 1);
    const candidates = operators(match, player)
        .filter(({ definition }) => definition.tier === tier)
        .map(({ definition }) => definition);
    const { state, value } = sample(match, player, candidates, promotionOptions);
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
            result: { type: "REWARD", reward: { definition, form: definition.normal } },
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
            (item.id !== current.id && inventory.acquiring.has(item.id)) ||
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

interface Promotion {
    readonly state: MatchState;
    readonly context: PromotedContext;
    readonly repetitions: number;
}

export function preparePromotion(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: ChessId,
    trigger: "GAIN" | "REFILL" | "DIRECT",
): Promotion | null {
    const self = player.get(match);
    const current = self?.inventory.chess.get(chess);
    const golden = current?.definition.golden;
    if (
        self?.eliminatedRound !== null ||
        !current ||
        !golden ||
        current.form === golden ||
        (trigger === "DIRECT" &&
            (self.inventory.acquiring.has(chess) || isPendingChess(self.inventory, chess)))
    ) {
        return null;
    }

    const materials =
        trigger === "DIRECT"
            ? [current]
            : mergeMaterials(self.inventory, current, golden.requiredCopies, trigger);
    if (!materials) {
        return null;
    }

    const product = createChess(self, { definition: current.definition, form: golden });
    const ordinal = self.roundStats.promotions + 1;
    const context: PromotedContext = {
        player,
        materials,
        product,
        ordinal,
        cause: trigger === "DIRECT" ? "DIRECT" : "MERGE",
    };
    const ids = new Set(materials.map((item) => item.id));

    match = releaseOperators(match, player, materials);
    match = replaceIn(
        match,
        ["players", player.index],
        removeCarriers(player.get(match)!, ids, product.id),
    );
    const repetitions = context.cause === "MERGE" ? gainCount(match, player, product) : 0;
    match = occupyOperators(match, player, [product]);
    const remaining = player.get(match)!;
    const state = { ...remaining, roundStats: { ...remaining.roundStats, promotions: ordinal } };

    for (const placement of self.formation.placements) {
        if (placement.entry.type !== "OPERATOR" || !ids.has(placement.entry.chess)) {
            continue;
        }

        const candidate = replaceIn(
            match,
            ["players", player.index],
            insert(state, product, placement),
        );
        const next = reconcileFormation(candidate, player);
        if (acceptsFormation(next, player, player.get(next)!.formation)) {
            return { state: next, context, repetitions };
        }
    }

    const next = replaceIn(match, ["players", player.index], insert(state, product, null));

    return { state: reconcileFormation(next, player), context, repetitions };
}

export function settlePromotion({ state, context, repetitions }: Promotion): MatchState {
    const { player, materials, product, cause } = context;
    const hooks = player.get(state)!.strategy.definition.hooks?.promoted;
    let match = state;
    if (cause === "MERGE") {
        const acquiring = beginAcquisition(player.get(match)!, product.id);
        match = replaceIn(match, ["players", player.index], acquiring);
        match = repeatGain(match, player, product.id, repetitions);
        const acquired = endAcquisition(player.get(match)!, product.id);
        match = replaceIn(match, ["players", player.index], acquired);
    }

    match = mergeReturnedEquipment(match, player, materials);

    if (cause === "MERGE") {
        match = recruit(match, player);
    }

    return dispatch(match, hooks, context);
}
