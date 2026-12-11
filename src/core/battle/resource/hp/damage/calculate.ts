import type { Options } from "../../../../hook.js";
import type { Result, State as BattleState } from "../../../state.js";
import { hasOffense } from "../../../../unit/capability/offense/capability.js";
import { resolvePenetration } from "../../../../unit/capability/offense/query.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Vitality } from "../../../../unit/capability/vitality/capability.js";
import {
    isAlive,
    resolveDefense,
    resolveResistance,
} from "../../../../unit/capability/vitality/query.js";
import { hasElemental } from "../../../../unit/capability/elemental/capability.js";
import { resolveDamageResistance } from "../../../../unit/capability/elemental/query.js";
import type { Calculated, Parameters, Request } from "./contract.js";
import { dispatch, sourceFormula, targetFormula, output as outputKey } from "./hook.js";

export function calculateDamage(
    battle: BattleState,
    request: Request,
    options: Options | null,
): Result<Calculated | undefined> {
    const unavailable = (current: BattleState) => {
        const target = request.target.get(current);

        return target?.lifecycle !== "ACTIVE" || !isAlive(target);
    };
    if (unavailable(battle)) {
        return { state: battle, value: undefined };
    }

    let parameters = request.parameters;

    const context = { request };

    for (const [owner, key] of [
        [request.source, sourceFormula],
        [request.target, targetFormula],
    ] as const) {
        const result = dispatch(battle, owner, key, context, parameters, options, unavailable);
        battle = result.state;
        parameters = result.value;
    }

    const target = request.target.get(battle);
    if (target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
        return { state: battle, value: undefined };
    }

    const attack = parameters.attack;
    const power = Math.max(0, attack.power * attack.multiplier + attack.addition);
    const formulaAmount = formula(battle, request.source?.get(battle), target, parameters, power);
    const output = dispatch(
        battle,
        request.source,
        outputKey,
        { ...context, type: parameters.type },
        formulaAmount,
        options,
        unavailable,
    );

    return {
        state: output.state,
        value: unavailable(output.state)
            ? undefined
            : {
                  type: parameters.type,
                  power,
                  formulaAmount,
                  output: { type: "NORMAL", amount: Math.max(0, output.value) },
              },
    };
}

function formula(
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
