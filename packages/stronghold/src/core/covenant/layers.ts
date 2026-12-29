import type { Ref } from "../common/ref.js";
import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { resolve } from "arkbattle/core/common/contribution.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { dispatchLocal } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { balanceOf, layerLimit, resolveLayerGrant, stateOf } from "./balance.js";
import type {
    Covenant,
    CovenantDefinition,
    CovenantState,
    LayerKind,
    LayersChangedContext,
    LayerState,
} from "./covenant.js";
import { listCovenants } from "./membership.js";

export interface LayerBudget {
    readonly remaining: (match: MatchState, player: Ref<PlayerState>) => number;
    readonly partial: boolean;
    readonly charge: "GRANTED" | "RECEIVED";
    // 扣额属于本次授层的提交，只能写回来源进度，不能派发新业务。
    readonly consume: (match: MatchState, player: Ref<PlayerState>, amount: number) => MatchState;
}

export interface LayerGrantOptions {
    readonly kind: LayerKind;
    readonly allowInactive: boolean;
    readonly budget: LayerBudget | null;
}

function resolveAmount(
    match: MatchState,
    player: Ref<PlayerState>,
    amount: number,
    budget: LayerBudget | null,
): number {
    if (budget === null) {
        return amount;
    }

    assert(typeof budget.partial === "boolean", "missing partial grant policy", TypeError);
    assert(
        ["GRANTED", "RECEIVED"].includes(budget.charge),
        "invalid layer budget charge",
        RangeError,
    );
    const remaining = budget.remaining(match, player);
    assertNonnegativeSafeInteger(remaining, "remaining layer budget");

    if (remaining >= amount) {
        return amount;
    }

    return budget.partial ? remaining : 0;
}

export function grantLayers(
    match: MatchState,
    player: Ref<PlayerState>,
    targets: readonly Covenant[],
    amount: number,
    { kind, allowInactive, budget }: LayerGrantOptions,
): MatchState {
    assertNonnegativeSafeInteger(amount, "layer grant");
    assert(Array.isArray(targets), "layer targets must be an array", TypeError);
    assert(["permanent", "temporary"].includes(kind), "invalid layer kind", RangeError);
    assert(typeof allowInactive === "boolean", "missing inactive grant policy", TypeError);
    const self = player.get(match);
    if (
        self?.eliminatedRound !== null ||
        match.phase.type === "FINISHED" ||
        (match.phase.type === "BATTLE" && !match.phase.settling) ||
        amount === 0 ||
        !targets.length
    ) {
        return match;
    }

    const granted = resolveAmount(match, player, amount, budget);
    if (granted === 0) {
        return match;
    }

    const selected = new Set<Covenant>(targets);
    const covenants = new Map(self.covenants);
    const changes: { definition: CovenantDefinition; context: LayersChangedContext }[] = [];
    let received = 0;

    for (const { definition, tier } of listCovenants(match, player)) {
        if (!selected.has(definition.id) || (!allowInactive && tier === 0)) {
            continue;
        }

        const state = stateOf(self.covenants, definition.id);
        const before = balanceOf(state);
        const change = resolveLayerGrant(definition, before, kind, granted);
        if (change) {
            covenants.set(definition.id, { ...state, ...change.after });
            changes.push({
                definition,
                context: { player, covenant: definition.id, reason: kind, before, ...change },
            });
            // 一份额度同时覆盖多个目标，实收按其中最大一份扣除。
            received = Math.max(received, change.after[kind] - before[kind]);
        }
    }
    if (!changes.length) {
        return match;
    }

    match = replaceIn(match, ["players", player.index, "covenants"], covenants);

    if (budget !== null) {
        match = budget.consume(match, player, budget.charge === "RECEIVED" ? received : granted);
    }
    for (const { definition, context } of changes) {
        match = dispatchLocal(match, definition.layersChanged, context);
    }

    return match;
}

function writeBalance(
    match: MatchState,
    player: Ref<PlayerState>,
    id: Covenant,
    balance: CovenantState,
): MatchState {
    const self = player.get(match)!;
    const covenants = new Map(self.covenants).set(id, balance);

    return replaceIn(match, ["players", player.index, "covenants"], covenants);
}

export function restoreCovenant(
    match: MatchState,
    player: Ref<PlayerState>,
    id: Covenant,
    state: LayerState,
): MatchState {
    assertNonnegativeSafeInteger(state.permanent, "permanent layers");
    assertNonnegativeSafeInteger(state.temporary, "temporary layers");

    if (state.permanent > layerLimit || state.temporary > layerLimit) {
        throw new RangeError("covenant balance exceeds the layer limit");
    }

    const self = player.get(match);
    if (!self || !match.definition.covenants.some((definition) => definition.id === id)) {
        return match;
    }

    const before = stateOf(self.covenants, id);
    const claimedMilestones = new Set([...before.claimedMilestones, ...state.claimedMilestones]);
    if (
        state.permanent === before.permanent &&
        state.temporary === before.temporary &&
        claimedMilestones.size === before.claimedMilestones.size
    ) {
        return match;
    }

    return writeBalance(match, player, id, {
        ...before,
        permanent: state.permanent,
        temporary: state.temporary,
        claimedMilestones,
    });
}

function convertTemporaryLayers(
    match: MatchState,
    player: Ref<PlayerState>,
    id: Covenant,
    state: CovenantState,
    amount: number,
): MatchState {
    assertNonnegativeSafeInteger(amount, "layer conversion");
    const converted = Math.min(amount, state.temporary, layerLimit - state.permanent);
    if (!converted) {
        return match;
    }

    return writeBalance(match, player, id, {
        ...state,
        permanent: state.permanent + converted,
        temporary: state.temporary - converted,
    });
}

export function clearTemporaryLayers(match: MatchState, player: Ref<PlayerState>): MatchState {
    if (!player.get(match)) {
        return match;
    }
    for (const { id } of match.definition.covenants) {
        const conversions = player.get(match)!.covenants.get(id)?.conversion ?? [];

        for (const convert of resolve(conversions)) {
            const balance = player.get(match)!.covenants.get(id);
            if (!balance?.temporary || balance.permanent === layerLimit) {
                break;
            }

            const amount = convert(match, { player, covenant: id });
            match = convertTemporaryLayers(match, player, id, balance, amount);
        }
    }

    const self = player.get(match)!;
    const covenants = new Map(self.covenants);
    let changed = false;

    for (const [id, state] of covenants) {
        if (state.temporary > 0) {
            covenants.set(id, { ...state, temporary: 0 });
            changed = true;
        }
    }

    return changed ? replaceIn(match, ["players", player.index, "covenants"], covenants) : match;
}
