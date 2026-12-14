import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import {
    createPrepared,
    faceTarget,
    type ScaledAttackTiming,
    type PreparedAttackDefinition,
} from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { melee } from "../../../common/targeting.js";
import { normalMeleeSlot } from "../../common/attack.js";
import type { Operator } from "../../common/unit.js";

export function doubleStrike(
    durationTicks: number,
    first: number,
    second: number,
): ScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        minScale: 0.1,
        maxScale: null,
        triggers: [
            { type: "RELEASE", offsetTicks: first },
            { type: "OUTPUT", offsetTicks: second },
        ],
    };
}

export function normalBehavior(first: number, second: number) {
    const timing = doubleStrike(39, first, second);

    return {
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    timing,
                    hitType: "PHYSICAL",
                    data: {},
                    targets: melee(battle, source, resolveRange(source), 1),
                },
            };
        },
        onStart: faceTarget,
        output: meleeOutput("PHYSICAL"),
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Operator>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(first: number, second: number) {
    return createPrepared<object, object, Operator>({
        ...normalMeleeSlot,
        ...normalBehavior(first, second),
    });
}
