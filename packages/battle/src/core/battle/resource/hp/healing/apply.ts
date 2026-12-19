import { assertNonnegativeNumber } from "../../../../common/assert.js";
import type { Options } from "../../../../hook.js";
import type { Ref } from "../../../../common/ref.js";
import type { Unit } from "../../../../unit/unit.js";
import { canReceiveHp } from "../../../../unit/capability/vitality/query.js";
import { emitCoreEvent } from "../../../event.js";
import type { Result, State as BattleState } from "../../../state.js";
import type { Outcome, Prepared, Request, Stage } from "./contract.js";
import { increase } from "../apply.js";
import type { Pending, Reason } from "../increase.js";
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
    readonly forbidden: ReadonlySet<Reason>;
}

export function apply(
    prepared: Stage<Prepared>,
    options: ApplyOptions | null = null,
): Result<Outcome> {
    let battle = prepared.state;
    const { request, value } = prepared;
    if (value !== undefined) {
        assertNonnegativeNumber(value.initial.amount, "HP healing initial amount");
    }

    if (
        value === undefined ||
        value.initial.amount === 0 ||
        !canReceiveHp(battle, request.target)
    ) {
        return complete(battle, request, { type: "REJECTED" }, options);
    }

    const context = {
        request,
        forbidden: options?.forbidden ?? new Set<Reason>(),
    };
    const before = dispatch<ReceivingContext, Pending, ReceivingHook>(
        battle,
        request.target,
        beforeReceive,
        context,
        value.initial,
        options,
    );
    battle = before.state;

    if (!canReceiveHp(battle, request.target)) {
        return complete(
            battle,
            request,
            before.value.type === "CANCELLED"
                ? { type: "CANCELLED", received: before.value }
                : { type: "REJECTED" },
            options,
        );
    }

    const receivingContext = { ...context, type: "HEALING" as const };
    const committed = increase(battle, receivingContext, before.value, options);
    battle = committed.state;
    const outcome = committed.value;
    if (outcome.type !== "APPLIED") {
        return complete(battle, request, outcome, options);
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

    return complete(battle, request, { type: "APPLIED", received, application }, options);
}

function complete(
    battle: BattleState,
    request: Request,
    outcome: Outcome,
    options: Options | null,
): Result<Outcome> {
    if (outcome.type === "CANCELLED") {
        battle = emitCoreEvent(battle, {
            type: "HEAL",
            target: request.target,
            position: request.target.get(battle)?.position ?? null,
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
