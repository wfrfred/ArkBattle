import type { Options } from "../../../../hook.js";
import type { Ref } from "../../../../common/ref.js";
import type { Result, State as BattleState } from "../../../state.js";
import { hasOffense } from "../../../../unit/capability/offense/capability.js";
import { resolvePenetration } from "../../../../unit/capability/offense/query.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Vitality } from "../../../../unit/capability/vitality/capability.js";
import {
    living,
    resolveDefense,
    resolveResistance,
} from "../../../../unit/capability/vitality/query.js";
import { hasElemental } from "../../../../unit/capability/elemental/capability.js";
import { resolveDamageResistance } from "../../../../unit/capability/elemental/query.js";
import type { Formulated, Outcome, Parameters, Prepared, Request, Stage } from "./contract.js";
import { dispatchFormula, dispatchOutput } from "../../stage.js";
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

    const { target, parameters } = value;
    const attack = parameters.attack;
    const power = Math.max(0, attack.power * attack.multiplier + attack.addition);
    const amount = resolveAmount(state, source?.get(state), target, parameters, power);

    return {
        state,
        request,
        value: { basis: { type: parameters.type, power }, amount },
    };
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
    const result = dispatchOutput(state, { request, basis }, sourceOutput, amount, living, options);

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

function resolveAmount(
    battle: BattleState,
    source: Unit | undefined,
    target: Unit & Vitality,
    parameters: Parameters,
    power: number,
): number {
    switch (parameters.type) {
        case "PHYSICAL":
        case "ARTS": {
            const penetration = resolvePenetration(
                battle,
                source?.lifecycle === "ACTIVE" && hasOffense(source) ? source : undefined,
                parameters.type,
                parameters.penetration,
            );
            const physical = parameters.type === "PHYSICAL";
            const defense = physical
                ? resolveDefense(battle, target)
                : resolveResistance(battle, target);
            const effective =
                Math.max(0, defense - penetration.fixed) * (1 - penetration.proportional);

            return Math.max(
                power * 0.05,
                physical ? power - effective : power * (1 - effective / 100),
            );
        }

        case "TRUE":
            return power;

        case "ELEMENTAL": {
            const resistance = hasElemental(target) ? resolveDamageResistance(battle, target) : 0;

            return Math.max(power * 0.05, power * Math.max(0, 1 - resistance / 100));
        }
    }
}
