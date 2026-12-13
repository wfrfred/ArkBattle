import { assertNonnegativeNumber } from "../../../../common/assert.js";
import type { Options } from "../../../../hook.js";
import type { DamageRestriction } from "../../../../unit/capability/elemental/restriction.js";
import type { Result } from "../../../state.js";
import { available, canReceiveDamage } from "../../../../unit/capability/elemental/query.js";
import { receiveDamage, commitDamage } from "../../../../unit/capability/elemental/operations.js";
import type { Outcome, Pending, Prepared, Reason, Stage } from "./contract.js";
import {
    type CommitContext,
    type ReceivingContext,
    type ReceivingHook,
    dispatch,
    beforeReceive,
    beforeCommit,
    targetApplied,
    sourceApplied,
} from "./hook.js";

export interface ApplyOptions extends Options {
    readonly ignore?: (restriction: DamageRestriction) => boolean;
    readonly forbidden: ReadonlySet<Reason>;
}

export function apply(
    prepared: Stage<Prepared>,
    options: ApplyOptions | null = null,
): Result<Outcome> {
    let battle = prepared.state;
    const { request, value } = prepared;
    if (value !== undefined) {
        assertNonnegativeNumber(value.initial.amount, "EP damage initial amount");
        assertNonnegativeNumber(value.basis.power, "EP damage basis power");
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

    const { basis, initial } = value;
    const context = {
        request,
        basis,
        forbidden: options?.forbidden ?? new Set<Reason>(),
    };
    const before = dispatch<ReceivingContext, Pending, ReceivingHook>(
        battle,
        request.target,
        beforeReceive,
        context,
        initial,
        options,
    );
    battle = before.state;

    if (!canReceiveDamage(battle, request, basis.type, options?.ignore)) {
        return {
            state: battle,
            value:
                before.value.type === "CANCELLED"
                    ? { type: "CANCELLED", received: before.value }
                    : { type: "REJECTED" },
        };
    }

    const receiving = receiveDamage(battle, context, before.value, options);
    battle = receiving.state;
    const received = receiving.value;
    if (received.type === "CANCELLED") {
        return { state: battle, value: { type: "CANCELLED", received } };
    }
    if (!canReceiveDamage(battle, request, basis.type, options?.ignore)) {
        return { state: battle, value: { type: "UNAVAILABLE", received } };
    }

    const commit: CommitContext = { ...context, received };
    battle = dispatch(battle, request.source, beforeCommit, commit, undefined, options).state;

    if (!canReceiveDamage(battle, request, basis.type, options?.ignore)) {
        return { state: battle, value: { type: "UNAVAILABLE", received } };
    }

    const result = commitDamage(battle, commit);
    battle = result.state;
    const applied = { ...commit, application: result.value };
    battle = dispatch(battle, request.target, targetApplied, applied, undefined, options).state;
    battle = dispatch(battle, request.source, sourceApplied, applied, undefined, options).state;

    return {
        state: battle,
        value: { type: "APPLIED", received, application: result.value },
    };
}
