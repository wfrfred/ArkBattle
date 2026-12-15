import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { compose, removeHook, setHook } from "../../../../../core/unit/index.js";
import { launcher } from "../attack.js";
import { createAttack, timing, typewriterTiming } from "./attack.js";
import { mode } from "./mode.js";
import type { Skill } from "./parameters.js";

type S1 = Extract<Skill, { type: "S1" }>;

function bonus(s: S1 | S1["token"]) {
    return compose(
        offense.setAttackContribution({
            id: s.id,
            group: null,
            value: [modifier({ multiplier: s.attack })],
        }),
        setHook(sourceFormula, {
            id: s.id,
            priority: 0,
            invoke(battle, _context, parameters) {
                const roll = chance(battle, s.chance);
                const { attack } = parameters;

                return {
                    state: roll.state,
                    value: roll.value
                        ? {
                              ...parameters,
                              attack: { ...attack, multiplier: attack.multiplier * s.scale },
                          }
                        : parameters,
                };
            },
        }),
    );
}

function clear(id: string) {
    return compose(offense.removeAttackContribution(id), removeHook(sourceFormula, id));
}

export function createS1(s: S1, arcY: number | null) {
    const front = timing(48, 4);
    const back = timing(48, 9);
    const attack = createAttack(
        "pozemka/iamb",
        (battle, host) => (host.get(battle)!.occupancy.direction === "UP" ? back : front),
        launcher("projectile_chr_bgsnow", arcY),
    );
    const token = createAttack(
        "typewriter/iamb",
        typewriterTiming,
        launcher("projectile_chr_bgsnow_subbow", null),
    );

    return {
        operator: mode(
            s,
            { trigger: "AUTO", startupTicks: 15, duration: { type: "INFINITE" } },
            attack,
            bonus(s),
            clear(s.id),
        ),
        typewriter: mode(s.token, { trigger: "CONTENT" }, token, bonus(s.token), clear(s.token.id)),
    };
}
