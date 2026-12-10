import { create as modifier } from "../../../../../core/common/modifier.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { bind, sluggish, stun } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createSkillAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kichisei } from "./unit.js";

type Phase = "SLUGGISH" | "BIND" | "STUN";

interface Progress {
    readonly phase: Phase;
}

const nextPhase: Readonly<Record<Phase, Phase>> = {
    SLUGGISH: "BIND",
    BIND: "STUN",
    STUN: "SLUGGISH",
};

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: Pick<actions.Definition, "id">,
) {
    const id = "kichisei/s2";
    const opening = startup.create(`${id}-opening`, 3);
    const statuses = {
        SLUGGISH: { definition: sluggish, ticks: skill.sluggishTicks, resistable: false },
        BIND: { definition: bind, ticks: skill.bindTicks, resistable: false },
        STUN: { definition: stun, ticks: skill.stunTicks, resistable: true },
    };
    const attack = createSkillAttack<Progress>(
        id,
        90,
        [
            (battle, source, target, { activation }) => {
                const active = activation.get(battle);
                if (active?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const status = statuses[active.state.phase];

                return install(battle, target, status.definition, {
                    source: ref(source),
                    scopes: [],
                    enabled: true,
                    resistable: status.resistable,
                    durable: false,
                    expiration: status.resistable
                        ? duration(status.ticks)
                        : { type: "DEADLINE", tick: battle.tick + status.ticks },
                }).state;
            },
        ],
        (battle, _host, self) => {
            const { activation } = self.state.round.data;
            const active = activation.get(battle);

            return active?.lifecycle === "ACTIVE"
                ? skills.setActivationState(battle, activation, {
                      phase: nextPhase[active.state.phase],
                  })
                : battle;
        },
    );
    const bonus = compose(
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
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
                state: { phase: "SLUGGISH" },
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

                return update(battle, host, bonus);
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
