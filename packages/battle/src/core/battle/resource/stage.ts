import type { Ref } from "../../common/ref.js";
import type { Hook, Key, Options } from "../../hook.js";
import type { Unit } from "../../unit/unit.js";
import type { Result, State as BattleState } from "../state.js";
import { dispatch } from "./hook.js";
import type { Pending, ReceivingHook } from "./receiving.js";

export interface Stage<Request, Value> extends Result<Value | undefined> {
    readonly request: Request;
}

export interface FormulaContext<Request> {
    readonly request: Request;
    readonly source: Ref<Unit> | null;
}

function unavailable<Target extends Unit>(
    target: Ref<Target>,
    available: (unit: Target) => boolean,
) {
    return (battle: BattleState) => {
        const current = target.get(battle);

        return current === undefined || !available(current);
    };
}

export function dispatchFormula<
    Target extends Unit,
    Parameters,
    Request extends { readonly target: Ref<Target>; readonly parameters: Parameters },
>(
    battle: BattleState,
    context: FormulaContext<Request>,
    sourceKey: Key<Hook<FormulaContext<Request>, Parameters>, Unit>,
    targetKey: Key<Hook<FormulaContext<Request>, Parameters>, Target>,
    available: (unit: Target) => boolean,
    options: Options | null,
): Result<{ readonly target: Target; readonly parameters: Parameters } | undefined> {
    const { source, request } = context;
    const stop = unavailable(request.target, available);
    if (stop(battle)) {
        return { state: battle, value: undefined };
    }

    let parameters = request.parameters;

    for (const [owner, key] of [
        [source, sourceKey],
        [request.target, targetKey],
    ] as const) {
        const result = dispatch(battle, owner, key, context, parameters, options, stop);
        battle = result.state;
        parameters = result.value;
    }

    const target = request.target.get(battle);

    return {
        state: battle,
        value: target !== undefined && available(target) ? { target, parameters } : undefined,
    };
}

export function dispatchOutput<
    Target extends Unit,
    Context extends {
        readonly request: { readonly source: Ref<Unit> | null; readonly target: Ref<Target> };
    },
>(
    battle: BattleState,
    context: Context,
    key: Key<Hook<Context, number>, Unit>,
    amount: number,
    available: (unit: Target) => boolean,
    options: Options | null,
): Result<number | undefined> {
    const { source, target } = context.request;
    const stop = unavailable(target, available);
    if (stop(battle)) {
        return { state: battle, value: undefined };
    }

    const result = dispatch(battle, source, key, context, amount, options, stop);

    return {
        state: result.state,
        value: stop(result.state) ? undefined : Math.max(0, result.value),
    };
}

export function dispatchSettling<
    Context extends { readonly request: { readonly source: Ref<Unit> | null } },
    Reason extends string,
>(
    battle: BattleState,
    context: Context,
    key: Key<ReceivingHook<Context, Reason>, Unit>,
    pending: Pending<Reason>,
    options: Options | null,
): Result<Pending<Reason>> {
    const result = dispatch<Context, Pending<Reason>, ReceivingHook<Context, Reason>>(
        battle,
        context.request.source,
        key,
        context,
        pending,
        options,
    );
    const { value } = result;

    return value.type !== "CANCELLED" && value.amount < 0
        ? { state: result.state, value: { ...value, amount: 0 } }
        : result;
}
