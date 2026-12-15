import type { State } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { cancelForUnit } from "../../../../../core/unit/capability/action/index.js";
import { hasRank, profession } from "../../../../../core/unit/capability/classification/index.js";
import { hasLocomotion, isMoving } from "../../../../../core/unit/capability/locomotion/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isUnbalanced } from "../../../../../core/unit/capability/shifting/shiftable.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { removeRemotes } from "../remote.js";
import { candidates, createNormal, droneHit, eligible, independent, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Lappland } from "./unit.js";

const isTrap = profession(["TRAP"], true);

function still(battle: State, unit: Unit) {
    return (
        isTrap(unit) ||
        (hasRank(unit) && (!hasLocomotion(unit) || !isMoving(battle, unit)) && !isUnbalanced(unit))
    );
}

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const remote = independent(
        parameters,
        2,
        "projectile_chr_whitw2_funnel_s1_",
        droneHit(parameters),
        (battle, unit, target) => {
            const receiver = eligible(battle, unit, target);

            return receiver && still(battle, receiver) ? receiver : undefined;
        },
        (battle, unit) => candidates(battle, unit).filter((target) => still(battle, target)),
    );
    const id = "lappland-the-decadenza/stance";

    function current(battle: State, host: Ref<Lappland>) {
        return effects
            .forHost(battle, host)
            .find((effect) => effect.definition === stance && effect.lifecycle !== "ENDING");
    }

    const action = createNormal(
        parameters,
        2,
        "projectile_chr_whitw2_s1",
        timing(39, 5, 1),
        (battle, unit) => current(battle, ref(unit))?.lifecycle === "ACTIVE",
        remote.initialize,
    );

    function fill(battle: State, self: effects.Effect<object, Lappland>) {
        const host = self.ref.host;
        const attack = host.get(battle)?.action.actions.get(action);

        return attack ? remote.fill(battle, host, ref(attack), ref(self)) : battle;
    }

    const stance: effects.Definition<object, Lappland> = {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable(battle, self) {
            battle = update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: skill.attackBonus })],
                }),
            );

            return fill(battle, self);
        },
        onTick: fill,
        onDisable(battle, self) {
            const host = self.ref.host;
            const attack = host.get(battle)?.action.actions.get(action);
            if (attack) {
                battle = removeRemotes(battle, attack, ref(self));
            }

            return host.get(battle)
                ? update(battle, host, offense.removeAttackContribution(id))
                : battle;
        },
    };
    const definition: Definition<object, object, Lappland> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host, self) {
                battle = cancelForUnit(battle, host, "MODE_CHANGED");

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const previous = current(battle, host);

                return previous
                    ? effects.remove(battle, ref(previous), "TOGGLED")
                    : effects.install(battle, host, stance, {
                          source: host,
                          scopes: [],
                          enabled: true,
                          resistable: false,
                          durable: true,
                          expiration: { type: "INFINITE" },
                      }).state;
            },
        },
    };

    return { action, skill: definition };
}
