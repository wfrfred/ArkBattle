import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type {
    SkillCapability,
    Definition as Skill,
} from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import * as attacks from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Click = Operator & actions.ActionCapability<Click> & SkillCapability<Click>;

export function create(parameters: Parameters): Click["definition"] {
    const normal = attacks.create(parameters);
    const { skill, attributes } = parameters;

    function reset(battle: BattleState, host: Ref<Click>) {
        const previous = host.get(battle)?.action.actions.get(normal);
        if (previous === undefined || skill.type !== "SYNCHRONIZED_ATTACK") {
            return battle;
        }
        if (previous.execution !== null) {
            battle = actions.cancel(battle, ref(previous.execution), "INTERRUPTED");
        }

        const current = ref(previous).get(battle);

        return current === undefined ? battle : actions.clearCooldown(battle, ref(current));
    }

    const definition: Skill<object, object, Click> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter(battle, host) {
            return parameters.attackSpeed === 0
                ? battle
                : update(
                      battle,
                      host,
                      actions.setSpeedContribution({
                          id: "click/talent",
                          group: null,
                          value: [modifier.create({ addition: parameters.attackSpeed })],
                      }),
                  );
        },
        activation: {
            trigger: skill.trigger,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                const attack = offense.setAttackContribution({
                    id: skill.id,
                    group: null,
                    value: [modifier.create({ multiplier: skill.attackBonus })],
                });
                battle = update(
                    battle,
                    host,
                    skill.type === "SYNCHRONIZED_ATTACK"
                        ? compose(attack, setTiles(skill.range))
                        : attack,
                );

                return reset(battle, host);
            },
            onEnd(battle, host) {
                const drone = host.get(battle)?.action.actions.get(normal)?.state.remote;
                if (drone?.get(battle) !== undefined) {
                    battle = projectiles.remove(battle, drone, "EXPLICIT");
                }

                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                const attack = offense.removeAttackContribution(skill.id);
                battle = update(
                    battle,
                    host,
                    skill.type === "SYNCHRONIZED_ATTACK"
                        ? compose(attack, setTiles(unit.definition.range.tiles))
                        : attack,
                );

                return reset(battle, host);
            },
        },
    };

    return {
        ...baseUnit(
            operatorId,
            { profession: "CASTER", subProfession: "MECH_ACCORD_CASTER" },
            parameters,
        ),
        hooks: Hooks.empty(),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition },
    } satisfies Click["definition"];
}
