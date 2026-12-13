import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import { healing } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { defenses, enter } from "../trait.js";
import type { Parameters } from "./parameters.js";
import type { Carnelian } from "./unit.js";

export const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 32,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
} as const;

export interface Charge {
    readonly charged: boolean;
}

export interface Recovery {
    readonly nextCheck: number;
}

type Activation = skills.ActivationDefinition<Recovery, Charge, Carnelian>;

export function mode(
    parameters: Parameters,
    attackId: string,
    callbacks: Required<Pick<Activation, "onStart" | "onEnd">> & Pick<Activation, "onTick">,
): skills.Definition<Recovery, Charge, Carnelian> {
    const { skill, trait, meal, maxHp, taunt, recovery } = parameters;
    const id = "carnelian/meal";
    const speed = "carnelian/charging";
    const interval = secondsToTicks(0.2);
    const charging =
        recovery === null
            ? null
            : skills.setSpContribution("recoverySpeed", {
                  id: speed,
                  group: null,
                  value: [modifier({ addition: recovery })],
              });

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: { nextCheck: battle.tick + interval } }),
        onEnter: (battle, host) => enter(battle, host, trait),
        onTick(battle, host, self) {
            if (!charging || battle.tick < self.state.nextCheck) {
                return battle;
            }

            battle = skills.setState(battle, ref(self), { nextCheck: battle.tick + interval });

            return update(
                battle,
                host,
                self.sp!.value >= skill.cost
                    ? charging
                    : skills.removeSpContribution("recoverySpeed", speed),
            );
        },
        activation: {
            ...callbacks,
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            requirement: skill.cost,
            cost: skill.cost,
            initialize: (_battle, _host, self) => ({
                state: { charged: self.sp!.value >= 2 * skill.cost },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self, skillRef) {
                const active = ref(self);
                const { charged } = self.state;
                battle = skills.modify(
                    battle,
                    host,
                    -host.get(battle)!.skill.sp!.value,
                    true,
                ).state;

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = skills.resetRecovery(battle, host);

                if (!(skill.type === "S1" && charged)) {
                    battle = update(battle, host, defenses(trait.partial));
                }
                if (charged && taunt !== null) {
                    battle = update(
                        battle,
                        host,
                        targetable.setTauntContribution({
                            id,
                            group: null,
                            value: [modifier({ addition: taunt })],
                        }),
                    );
                }

                battle = callbacks.onStart(battle, host, self, skillRef);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (maxHp) {
                    battle = update(
                        battle,
                        host,
                        vitality.setMaxHpContribution({
                            id,
                            group: null,
                            value: [
                                modifier({ multiplier: charged ? maxHp.charged : maxHp.normal }),
                            ],
                        }),
                    );
                }

                const unit = host.get(battle);
                if (
                    meal &&
                    unit?.lifecycle === "ACTIVE" &&
                    active.get(battle)?.lifecycle === "ACTIVE" &&
                    healing(unit)(battle)(unit)
                ) {
                    return heal(battle, {
                        source: host,
                        target: host,
                        parameters: {
                            power: vitality.resolveMaxHp(unit.definition.vitality, unit.vitality),
                            multiplier: charged ? meal.charged : meal.normal,
                        },
                    }).state;
                }

                return battle;
            },
            onEnd(battle, host, self, skillRef, end) {
                battle = resetAttack(battle, host, attackId);
                battle = callbacks.onEnd(battle, host, self, skillRef, end);

                return update(
                    battle,
                    host,
                    compose(
                        defenses(trait.normal),
                        targetable.removeTauntContribution(id),
                        vitality.removeMaxHpContribution(id),
                    ),
                );
            },
        },
    };
}
