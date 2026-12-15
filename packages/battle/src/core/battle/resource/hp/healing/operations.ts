import type { Options } from "../../../../hook.js";
import type { Ref } from "../../../../common/ref.js";
import type { Unit } from "../../../../unit/unit.js";
import { living } from "../../../../unit/capability/vitality/query.js";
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
        living,
        options,
    );
    if (value === undefined) {
        return { state, request, value: undefined };
    }

    const { power, multiplier } = value.parameters;

    return { state, request, value: { amount: Math.max(0, power * multiplier) } };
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
    const result = dispatchOutput(state, { request }, sourceOutput, amount, living, options);

    return {
        state: result.state,
        request,
        value:
            result.value === undefined
                ? undefined
                : { initial: { type: "NORMAL", amount: result.value } },
    };
}

export function heal(battle: BattleState, request: Request): Result<Outcome> {
    return apply(output(formula(battle, request, request.source)));
}
