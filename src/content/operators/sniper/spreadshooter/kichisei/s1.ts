import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createSkillAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kichisei } from "./unit.js";

interface Progress {
    readonly count: number;
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: Pick<actions.Definition, "id">,
) {
    const id = "kichisei/s1";
    const opening = startup.create(`${id}-opening`, 3);
    const stackBonus = (count: number) =>
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: count * skill.attack })],
        });
    const attack = createSkillAttack<Progress>(id, 85, [], (battle, host, self) => {
        const { activation } = self.state.round.data;
        const active = activation.get(battle);
        if (active?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const count = Math.min(active.state.count + 1, skill.maxStacks);
        if (count === active.state.count) {
            return battle;
        }

        battle = skills.setActivationState(battle, activation, { count });

        return update(battle, host, stackBonus(count));
    });
    const interval = actions.setIntervalContribution({
        id,
        group: null,
        value: [modifier({ addition: skill.intervalTicks })],
    });
    const clear = compose(
        actions.removeIntervalContribution(id),
        offense.removeAttackContribution(id),
    );
    const definition: skills.Definition<object, Progress, Kichisei> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { count: 0 },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);
                const current = host.get(battle);
                const activation = ref(active);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    activation.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = actions.setState(battle, ref(current.action.actions.get(attack)!), {
                    activation,
                });

                return update(battle, host, interval);
            },
            onEnd(battle, host) {
                battle = actions.setState(
                    battle,
                    ref(host.get(battle)!.action.actions.get(attack)!),
                    {
                        activation: null,
                    },
                );

                return resetAttack(update(battle, host, clear), host, normal);
            },
        },
    };

    return { attack, opening, skill: definition };
}
