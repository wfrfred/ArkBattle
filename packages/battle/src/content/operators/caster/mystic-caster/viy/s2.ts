import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { timing } from "../attack.js";
import { resetPair } from "../charge.js";
import { createNormal, ordinaryCharge, volley, type Combat } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Viy } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    combat: Combat,
    startup: string,
) {
    const { id } = skill;
    const charge = ordinaryCharge(combat, timing(75, 11));
    const attack = volley(
        "viy/s2",
        combat,
        charge,
        timing(75, 14),
        "projectile_chr_veen_s2",
        { stacks: 0 },
        (battle, host, action, count) => {
            const current = action.get(battle)!.state.stacks;
            const stacks = Math.min(current + count, skill.limit);
            if (current === stacks) {
                return battle;
            }

            battle = actions.setState(battle, action, { stacks });

            return update(
                battle,
                host,
                compose(
                    offense.setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: stacks * skill.attack })],
                    }),
                    actions.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ addition: stacks * skill.speed })],
                    }),
                ),
            );
        },
    );
    const interval = actions.setIntervalContribution({
        id,
        group: null,
        value: [modifier({ addition: skill.intervalTicks })],
    });
    const end = compose(
        actions.removeIntervalContribution(id),
        actions.removeSpeedContribution(id),
        offense.removeAttackContribution(id),
    );
    const definition: skills.Definition<object, object, Viy> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetPair(update(battle, host, interval), host),
            onEnd(battle, host) {
                battle = actions.setState(
                    battle,
                    ref(host.get(battle)!.action.actions.get(attack)!),
                    { stacks: 0 },
                );

                return resetPair(update(battle, host, end), host);
            },
        },
    };

    return { charge, attack, definition, normal: createNormal(combat, charge) };
}
