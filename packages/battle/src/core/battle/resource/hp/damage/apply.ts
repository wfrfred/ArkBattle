import { assertNonnegativeNumber } from "../../../../common/assert.js";
import type { Options } from "../../../../hook.js";
import type { Restriction } from "../../../../unit/capability/vitality/restriction.js";
import type { Ref } from "../../../../common/ref.js";
import type { Unit } from "../../../../unit/unit.js";
import { canReceiveHp, canReceiveDamage } from "../../../../unit/capability/vitality/query.js";
import { emitCoreEvent } from "../../../event.js";
import type { Result, State as BattleState } from "../../../state.js";
import type { Basis, Outcome, Prepared, Request, Stage } from "./contract.js";
import { decrease, confirmDeath } from "../apply.js";
import { cancel, type Pending, type Reason } from "../decrease.js";
import {
    type CommitContext,
    type ReceivingContext,
    type ReceivingHook,
    dispatch,
    beforeReceive,
    targetApplied,
    sourceApplied,
    completed,
} from "./hook.js";

export interface ApplyOptions extends Options {
    readonly ignore?: (restriction: Restriction) => boolean;
    readonly forbidden: ReadonlySet<Reason>;
}

export function apply(
    prepared: Stage<Prepared>,
    options: ApplyOptions | null = null,
): Result<Outcome> {
    let battle = prepared.state;
    const { request, value } = prepared;
    if (value !== undefined) {
        assertNonnegativeNumber(value.initial.amount, "HP damage initial amount");
        assertNonnegativeNumber(value.basis.power, "HP damage basis power");
    }

    if (
        value === undefined ||
        value.initial.amount === 0 ||
        !canReceiveHp(battle, request.target)
    ) {
        return complete(battle, request, value?.basis, { type: "REJECTED" }, options);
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

    if (!canReceiveDamage(battle, context, options?.ignore)) {
        return complete(
            battle,
            request,
            basis,
            before.value.type === "CANCELLED"
                ? { type: "CANCELLED", received: before.value }
                : { type: "REJECTED" },
            options,
        );
    }

    const pending =
        request.attackType !== "BUFF" && request.attackHit === "HIT_FAILED"
            ? cancel(before.value, "HIT_FAILED", context.forbidden)
            : before.value;
    const receivingContext = { ...context, type: "DAMAGE" as const };
    const committed = decrease(battle, receivingContext, pending, options);
    battle = committed.state;
    const outcome = committed.value;
    if (outcome.type !== "APPLIED") {
        return complete(battle, request, basis, outcome, options);
    }

    const { received, application } = outcome;
    const commitContext: CommitContext = { ...context, received };
    const appliedContext = { ...commitContext, application };
    battle = dispatch(
        battle,
        request.target,
        targetApplied,
        appliedContext,
        undefined,
        options,
    ).state;
    battle = dispatch(
        battle,
        request.source,
        sourceApplied,
        appliedContext,
        undefined,
        options,
    ).state;

    const death = confirmDeath(battle, request.target, request.killer, options);

    return complete(
        death.state,
        request,
        basis,
        {
            type: "APPLIED",
            received,
            application,
            killed: death.value,
        },
        options,
    );
}

function complete(
    battle: BattleState,
    request: Request,
    basis: Basis | undefined,
    outcome: Outcome,
    options: Options | null,
): Result<Outcome> {
    if (
        outcome.type === "CANCELLED" &&
        outcome.received.type === "CANCELLED" &&
        basis !== undefined
    ) {
        battle = emitCoreEvent(battle, {
            type: "DAMAGE",
            target: request.target,
            position: request.target.get(battle)?.position ?? null,
            damageType: basis.type,
            cancelReason: outcome.received.reason,
            amount: 0,
        });
    }

    const observers: readonly Ref<Unit>[] =
        request.source !== null && request.source !== request.target
            ? [request.target, request.source]
            : [request.target];
    const context = { request, outcome };

    for (const owner of observers) {
        battle = dispatch(battle, owner, completed, context, undefined, options).state;
    }

    return { state: battle, value: outcome };
}
