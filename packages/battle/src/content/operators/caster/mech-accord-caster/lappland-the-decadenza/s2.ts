import type { State } from "../../../../../core/battle/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Activation, Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { removeRemotes } from "../remote.js";
import {
    activeSkill,
    candidates,
    createNormal,
    droneHit,
    eligible,
    frighten,
    independent,
    timing,
} from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Lappland } from "./unit.js";

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const hit = droneHit(parameters);
    const remote = independent(
        parameters,
        skill.slots,
        "projectile_chr_whitw2_funnel_s2_",
        (battle, host, target, snapshot) =>
            frighten(
                hit(battle, host, target, snapshot),
                host,
                target,
                skill.fearTicks,
                skill.fearChance,
            ),
        eligible,
        (battle, unit) =>
            candidates(battle, unit).filter(inRange(unit.position, resolveRange(unit))),
    );
    const action = createNormal(
        parameters,
        1,
        "projectile_chr_whitw2_s2",
        timing(39, 12, 1),
        activeSkill,
        remote.initialize,
    );
    const apply = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attackBonus })],
        }),
        setTiles(skill.range),
    );
    const clear = compose(offense.removeAttackContribution(skill.id), setTiles(parameters.range));

    function fill(battle: State, host: Ref<Lappland>, self: Activation) {
        const attack = host.get(battle)?.action.actions.get(action);

        return attack ? remote.fill(battle, host, ref(attack), ref(self)) : battle;
    }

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
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, apply);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return fill(resetAttack(battle, host, action), host, self);
            },
            onTick: fill,
            onEnd(battle, host, self) {
                const attack = host.get(battle)?.action.actions.get(action);
                if (attack) {
                    battle = removeRemotes(battle, attack, ref(self));
                }

                return host.get(battle)
                    ? resetAttack(update(battle, host, clear), host, action)
                    : battle;
            },
        },
    };

    return { action, skill: definition };
}
