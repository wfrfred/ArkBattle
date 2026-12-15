import { assertNonnegativeNumber } from "../../../../common/assert.js";
import type { Options } from "../../../../hook.js";
import type { Result } from "../../../state.js";
import { available, canReceiveHealing } from "../../../../unit/capability/elemental/query.js";
import { commitHealing } from "../../../../unit/capability/elemental/operations.js";
import type { Outcome, Pending, Prepared, Stage } from "./contract.js";
import {
    type ReceivingContext,
    type ReceivingHook,
    dispatch,
    beforeReceive,
    settling,
    targetApplied,
    sourceApplied,
} from "./hook.js";

export function apply(prepared: Stage<Prepared>, options: Options | null = null): Result<Outcome> {
    let battle = prepared.state;
    const { request, value } = prepared;
    if (value !== undefined) {
        assertNonnegativeNumber(value.initial.amount, "EP healing initial amount");
    }

    const target = request.target.get(battle);
    if (
        value === undefined ||
        value.initial.amount === 0 ||
        target === undefined ||
        !available(target)
    ) {
        return { state: battle, value: { type: "REJECTED" } };
    }

    const context = { request };
    const before = dispatch<ReceivingContext, Pending, ReceivingHook>(
        battle,
        request.target,
        beforeReceive,
        context,
        value.initial,
        options,
    );
    battle = before.state;

    if (!canReceiveHealing(battle, request)) {
        return { state: battle, value: { type: "REJECTED" } };
    }

    const pending = { amount: Math.max(0, before.value.amount) };
    const settled = dispatch(battle, request.source, settling, context, pending, options);
    battle = settled.state;
    const received = { amount: Math.max(0, settled.value.amount) };
    if (!canReceiveHealing(battle, request)) {
        return { state: battle, value: { type: "UNAVAILABLE", received } };
    }

    const commit = { ...context, received };
    const result = commitHealing(battle, commit);
    battle = result.state;
    const applied = { ...commit, application: result.value };
    battle = dispatch(battle, request.target, targetApplied, applied, undefined, options).state;
    battle = dispatch(battle, request.source, sourceApplied, applied, undefined, options).state;

    return {
        state: battle,
        value: { type: "APPLIED", received, application: result.value },
    };
}
