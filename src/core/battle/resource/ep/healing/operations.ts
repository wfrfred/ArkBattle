import type { Options } from "../../../../hook.js";
import type { Ref } from "../../../../common/ref.js";
import type { Unit } from "../../../../unit/unit.js";
import { available } from "../../../../unit/capability/elemental/query.js";
import type { Result, State as BattleState } from "../../../state.js";
import { dispatchFormula, dispatchOutput } from "../../stage.js";
import type { Formulated, Outcome, Prepared, Request, Stage } from "./contract.js";
import { sourceFormula, targetFormula, sourceOutput } from "./hook.js";
import { apply } from "./apply.js";

export function formula(
    battle: BattleState,
    request: Request,
    source: Ref<Unit> | null,
    options: Options | null = null,
): Stage<Formulated> {
    const { state, value } = dispatchFormula(
        battle,
        { request, source },
        sourceFormula,
        targetFormula,
        available,
        options,
    );
    if (value === undefined) {
        return { state, request, value: undefined };
    }

    const { power } = value.parameters;

    return { state, request, value: { amount: Math.max(0, power) } };
}

export function output(
    formulated: Stage<Formulated>,
    options: Options | null = null,
): Stage<Prepared> {
    const { state, request, value } = formulated;
    if (value === undefined) {
        return { state, request, value: undefined };
    }

    const { amount } = value;
    const result = dispatchOutput(state, { request }, sourceOutput, amount, available, options);

    return {
        state: result.state,
        request,
        value: result.value === undefined ? undefined : { initial: { amount: result.value } },
    };
}

export function heal(battle: BattleState, request: Request): Result<Outcome> {
    return apply(output(formula(battle, request, request.source)));
}
