import type { Options } from "../../../../hook.js";
import type { Ref } from "../../../../common/ref.js";
import type { Unit } from "../../../../unit/unit.js";
import {
    available,
    resolveElementResistance,
} from "../../../../unit/capability/elemental/query.js";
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

    const { parameters, target } = value;
    const resistance = resolveElementResistance(state, target);
    const power = Math.max(0, parameters.power);
    const amount = Math.max(power * 0.05, power * (1 - resistance / 100));

    return { state, request, value: { basis: { type: parameters.type, power }, amount } };
}

export function output(
    formulated: Stage<Formulated>,
    options: Options | null = null,
): Stage<Prepared> {
    const { state, request, value } = formulated;
    if (value === undefined) {
        return { state, request, value: undefined };
    }

    const { basis, amount } = value;
    const result = dispatchOutput(
        state,
        { request, basis },
        sourceOutput,
        amount,
        available,
        options,
    );

    return {
        state: result.state,
        request,
        value:
            result.value === undefined
                ? undefined
                : { basis, initial: { type: "NORMAL", amount: result.value } },
    };
}

export function deal(battle: BattleState, request: Request): Result<Outcome> {
    return apply(output(formula(battle, request, request.source)));
}
