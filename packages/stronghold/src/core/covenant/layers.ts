import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { dispatch } from "../hook.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { balanceOf, layerLimit, resolveLayerGrant } from "./balance.js";
import type {
    Covenant,
    CovenantDefinition,
    CovenantState,
    LayersChangedContext,
} from "./covenant.js";
import { listCovenants } from "./membership.js";

export interface LayerBudget {
    readonly remaining: (match: MatchState, player: PlayerIndex) => number;
    readonly partial: boolean;
    readonly charge: "GRANTED" | "RECEIVED";
    readonly consume: (match: MatchState, player: PlayerIndex, amount: number) => MatchState;
}

export interface LayerGrantOptions {
    readonly kind?: LayersChangedContext["reason"];
    readonly allowInactive?: boolean;
    readonly budget?: LayerBudget;
}

export function grantLayers(
    match: MatchState,
    player: PlayerIndex,
    target: Covenant | readonly Covenant[],
    amount: number,
    options: LayerGrantOptions = {},
): MatchState {
    assertNonnegativeSafeInteger(amount, "layer grant");
    const self = match.players[player];
    if (
        self?.eliminatedRound !== null ||
        match.phase.type === "FINISHED" ||
        match.phase.type === "BATTLE" ||
        amount === 0
    ) {
        return match;
    }
    const { budget, kind = "permanent" } = options;
    if (budget) {
        const remaining = budget.remaining(match, player);
        assertNonnegativeSafeInteger(remaining, "remaining layer budget");
        if (remaining === 0 || (!budget.partial && remaining < amount)) {
            return match;
        }
        amount = Math.min(amount, remaining);
    }

    const targets = new Set(typeof target === "string" ? [target] : target);
    const covenants = new Map(self.covenants);
    const changes: { definition: CovenantDefinition; context: LayersChangedContext }[] = [];
    let received = 0;
    for (const { definition, active } of listCovenants(match, player)) {
        if (!targets.delete(definition.id) || (!active && !options.allowInactive)) {
            continue;
        }
        const before = balanceOf(covenants, definition.id);
        const change = resolveLayerGrant(definition, before, kind, amount);
        if (change) {
            covenants.set(definition.id, change.after);
            changes.push({ definition, context: { player, ...change } });
            // 同一份额度覆盖所有目标，按实收计费时只扣最大一份。
            received = Math.max(received, change.after[kind] - before[kind]);
        }
    }
    if (!changes.length) {
        return match;
    }

    match = updatePlayer(match, player, (current) => ({ ...current, covenants }));
    if (budget) {
        match = budget.consume(match, player, budget.charge === "RECEIVED" ? received : amount);
    }
    for (const { definition, context } of changes) {
        match = dispatch(match, definition.hooks?.layersChanged, context);
    }
    return match;
}

function writeBalance(
    match: MatchState,
    player: PlayerIndex,
    id: Covenant,
    balance: CovenantState,
): MatchState {
    return updatePlayer(match, player, (current) => ({
        ...current,
        covenants: new Map(current.covenants).set(id, balance),
    }));
}

export function restoreCovenant(
    match: MatchState,
    player: PlayerIndex,
    id: Covenant,
    state: CovenantState,
): MatchState {
    assertNonnegativeSafeInteger(state.permanent, "permanent layers");
    assertNonnegativeSafeInteger(state.temporary, "temporary layers");
    if (state.permanent > layerLimit || state.temporary > layerLimit) {
        throw new RangeError("covenant balance exceeds the layer limit");
    }
    const self = match.players[player];
    if (!self || !match.definition.covenants.has(id)) {
        return match;
    }
    const before = balanceOf(self.covenants, id);
    const claimedMilestones = new Set([...before.claimedMilestones, ...state.claimedMilestones]);
    if (
        state.permanent === before.permanent &&
        state.temporary === before.temporary &&
        claimedMilestones.size === before.claimedMilestones.size
    ) {
        return match;
    }
    return writeBalance(match, player, id, {
        permanent: state.permanent,
        temporary: state.temporary,
        claimedMilestones,
    });
}

export function convertTemporaryLayers(
    match: MatchState,
    player: PlayerIndex,
    id: Covenant,
    amount: number,
): MatchState {
    assertNonnegativeSafeInteger(amount, "layer conversion");
    const state = match.players[player]?.covenants.get(id);
    if (!state || !match.definition.covenants.has(id)) {
        return match;
    }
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

export function clearTemporaryLayers(match: MatchState, player: PlayerIndex): MatchState {
    if (!match.players[player]) {
        return match;
    }
    for (const { id, contributions } of match.definition.covenantDefinitions ?? []) {
        if (!match.definition.covenants.has(id)) {
            continue;
        }
        for (const convert of contributions?.conversion ?? []) {
            const balance = match.players[player]!.covenants.get(id);
            if (!balance?.temporary || balance.permanent === layerLimit) {
                break;
            }
            const amount = convert(match, { player, covenant: id });
            match = convertTemporaryLayers(match, player, id, amount);
        }
    }
    const covenants = new Map(match.players[player]!.covenants);
    let changed = false;
    for (const [id, state] of covenants) {
        if (state.temporary > 0) {
            covenants.set(id, { ...state, temporary: 0 });
            changed = true;
        }
    }
    return changed ? updatePlayer(match, player, (current) => ({ ...current, covenants })) : match;
}
