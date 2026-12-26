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
import type {
    DamageType,
    Formulated,
    Outcome,
    Parameters,
    Penetration,
    Prepared,
    Request,
    Stage,
} from "./contract.js";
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

    return {
        state,
        request,
        value: resolveFormula(
            state,
            source?.get(state),
            value.target,
            value.parameters,
            request.parameters.type,
        ),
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

function resolveFormula(
    battle: BattleState,
    source: Unit | undefined,
    target: Unit & Vitality,
    parameters: Parameters,
    requestType: DamageType,
): Formulated {
    const { attack } = parameters;
    const power = Math.max(0, attack.power * attack.multiplier + attack.addition);

    switch (parameters.type) {
        case "TRUE":
            return { basis: { type: "TRUE", power }, amount: power };

        case "ELEMENTAL": {
            const resistance = hasElemental(target) ? resolveDamageResistance(battle, target) : 0;
            const amount = Math.max(power * 0.05, power * Math.max(0, 1 - resistance / 100));

            return { basis: { type: "ELEMENTAL", power }, amount };
        }

        case "PHYSICAL":
        case "ARTS": {
            const { type, penetration } = parameters;

            return resolveHit(battle, source, target, type, penetration, power);
        }

        case "WEAK": {
            const { penetration } = parameters;
            const physical = resolveHit(battle, source, target, "PHYSICAL", penetration, power);
            const arts = resolveHit(battle, source, target, "ARTS", penetration, power);

            if (physical.amount === arts.amount) {
                return requestType === "ARTS" ? arts : physical;
            }

            return physical.amount > arts.amount ? physical : arts;
        }
    }
}

function resolveHit(
    battle: BattleState,
    source: Unit | undefined,
    target: Unit & Vitality,
    type: "PHYSICAL" | "ARTS",
    addition: Penetration,
    power: number,
): Formulated {
    const penetration = resolvePenetration(
        battle,
        source?.lifecycle === "ACTIVE" && hasOffense(source) ? source : undefined,
        type,
        addition,
    );
    const physical = type === "PHYSICAL";
    const defense = physical ? resolveDefense(battle, target) : resolveResistance(battle, target);
    const effective = Math.max(0, defense - penetration.fixed) * (1 - penetration.proportional);

    const amount = Math.max(
        power * 0.05,
        physical ? power - effective : power * (1 - effective / 100),
    );

    return { basis: { type, power }, amount };
}
