import type { Ref } from "../ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { canPlaceOperator } from "../board/placement.js";
import { findChess, findPlacedChess, getUnit, locateChess } from "../board/query.js";
import { reconcileSummons } from "../board/summon.js";
import { offerChoice } from "../decision/decision.js";
import { repeatGain } from "../garrison/operations.js";
import { notify } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { occupyOperators, releaseOperators } from "../pool/operations.js";
import { operators } from "../pool/query.js";
import { sample } from "../random.js";
import { gainCount } from "./query.js";
import { promoted } from "./hook.js";
import type { Chess, ChessId } from "./chess.js";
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
            id: definition.forms.NORMAL.id,
            price: 0,
            result: { type: "REWARD", reward: { definition, form: "NORMAL" } },
        })),
    });
}

function mergeMaterials(
    self: PlayerState,
    current: Chess,
    trigger: "GAIN" | "REFILL",
): Chess[] | null {
    const count = 3;
    const visible: Chess[] = [];
    let incoming: Chess | undefined;

    for (const item of self.board.chess.values()) {
        if (
            (item.ref !== current.ref && self.chess.acquiring.has(item.ref.id)) ||
            item.definition !== current.definition ||
            item.form !== current.form
        ) {
            continue;
        }

        const location = locateChess(self.board, item.ref);
        if (!location) {
            continue;
        }
        if (location.type !== "OVERFLOW") {
            visible.push(item);
        } else if (trigger === "GAIN" && item.ref.id >= current.ref.id) {
            // 本次取得期间新发的待放棋子可发起晋升，但不能作为另一枚棋子的材料。
            incoming ??= item;
        }
    }

    const source = visible.length >= count ? current : incoming;
    if (!source) {
        return null;
    }

    const partners = visible.filter((item) => item.ref !== source.ref).slice(0, count - 1);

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
    const self = player.get(match)!;
    const current =
        trigger === "GAIN"
            ? findChess(self.board, chess)
            : findPlacedChess(self.board, chess)?.chess;
    if (
        !current ||
        current.form === "GOLDEN" ||
        (trigger === "DIRECT" && self.chess.acquiring.has(chess))
    ) {
        return null;
    }

    const materials = trigger === "DIRECT" ? [current] : mergeMaterials(self, current, trigger);
    if (!materials) {
        return null;
    }

    const product = createChess(match, player, { definition: current.definition, form: "GOLDEN" });
    const ordinal = self.chess.roundPromotions + 1;
    const context: PromotedContext = {
        player,
        materials,
        product,
        ordinal,
        cause: trigger === "DIRECT" ? "DIRECT" : "MERGE",
    };
    const carriers = new Set(materials.map((item) => item.ref));

    match = releaseOperators(match, player, materials);
    match = removeCarriers(match, player, materials, product.ref);
    const repetitions = context.cause === "MERGE" ? gainCount(match, player, product) : 0;
    match = occupyOperators(match, player, [product]);
    match = replaceIn(match, ["players", player.index, "chess", "roundPromotions"], ordinal);

    for (const placement of self.board.placements) {
        if (placement.unit.type !== "OPERATOR" || !carriers.has(placement.unit.chess)) {
            continue;
        }

        const destination = getUnit(self.board, placement).occupancy;
        if (canPlaceOperator(player.get(match)!.board, product, destination)) {
            const candidate = insert(match, product, destination);

            return { state: reconcileSummons(candidate, player), context, repetitions };
        }
    }

    const next = insert(match, product, null);

    return { state: reconcileSummons(next, player), context, repetitions };
}

export function settlePromotion({ state, context, repetitions }: Promotion): MatchState {
    const { player, materials, product, cause } = context;
    let match = state;
    if (cause === "MERGE") {
        const { id } = product.ref;
        const acquiring = beginAcquisition(player.get(match)!, id);
        match = replaceIn(match, ["players", player.index], acquiring);
        match = repeatGain(match, product.ref, repetitions);
        const acquired = endAcquisition(player.get(match)!, id);
        match = replaceIn(match, ["players", player.index], acquired);
    }

    match = mergeReturnedEquipment(match, player, materials);

    if (cause === "MERGE") {
        match = recruit(match, player);
    }

    return notify(match, promoted, context);
}
