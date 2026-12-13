import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createNormal, ground, splash, timing, type Trait } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Pepe } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, trait: Trait) {
    const opening = startup.create("pepe/s2-startup", 10);
    const attack = createNormal<Pepe>(
        timing(5, 36),
        splash(trait, 1),
        "pepe/s2-attack",
        (battle, host) => {
            const source = host.get(battle)!;
            const candidates = ground(battle, source, source.position, resolveRange(source)).map(
                ref,
            );
            const blocked = blockedUnits(battle, host)
                .filter(targeting.damage(source)(battle))
                .map(ref);

            return rng.sample(battle, new Set([...candidates, ...blocked]), 1);
        },
    );
    const { id, sp, cost } = skill;
    const definition: skills.Definition<{ readonly uses: number }, object, Pepe> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: { uses: 0 } }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, _self, reference) {
                const { uses } = reference.get(battle)!.state;
                battle = skills.setState(battle, reference, {
                    uses: Math.min(skill.limit, uses + 1),
                });
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(skill.range),
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: skill.attack })],
                        }),
                        actions.setSpeedContribution({
                            id,
                            group: null,
                            value: [modifier({ addition: skill.speed + skill.extraSpeed * uses })],
                        }),
                    ),
                );

                return resetAttack(battle, host, attack);
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(host.get(battle)!.definition.range.tiles),
                        offense.removeAttackContribution(id),
                        actions.removeSpeedContribution(id),
                    ),
                );

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { opening, attack, skill: definition };
}
