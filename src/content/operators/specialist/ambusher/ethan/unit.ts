import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Initial } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection.js";
import { Hooks } from "../../../../../core/hook.js";
import { update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type {
    Definition,
    SkillCapability,
} from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { create as createAttack } from "./action.js";
import { create as createAura } from "./aura.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Ethan = Operator & actions.ActionCapability<Ethan> & SkillCapability<Ethan>;

function resetAttack(
    battle: BattleState,
    host: Ref<Ethan>,
    normal: ReturnType<typeof createAttack>,
): BattleState {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const unit = host.get(battle);

    return unit?.lifecycle === "ACTIVE"
        ? actions.clearCooldown(battle, actions.ref(unit.action.actions.get(normal)!))
        : battle;
}

function createSkill(
    parameters: Parameters,
    normal: ReturnType<typeof createAttack>,
): Definition<object, object, Ethan> {
    const { skill, dodgeChance, slowScale, range } = parameters;
    const evade = dodge(dodgeChance, ["PHYSICAL", "ARTS"]);
    const aura = slowScale === null ? null : createAura(range, slowScale);
    const base: Definition<object, object, Ethan> = {
        id: skill.id,
        sp: skill.type === "BIND" ? skill.sp : null,
        activation: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter(battle, host) {
            const initial: Initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
            };
            battle = install(battle, host, evade, initial).state;

            return aura === null ? battle : install(battle, host, aura, initial).state;
        },
    };
    if (skill.type === "POISON") {
        return base;
    }

    const { id, cost, trigger, durationTicks, attackBonus } = skill;

    return {
        ...base,
        activation: {
            trigger,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    offense.setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: attackBonus })],
                    }),
                );

                return resetAttack(battle, host, normal);
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);

                return update(battle, host, offense.removeAttackContribution(id));
            },
        },
    };
}

export function create(parameters: Parameters) {
    const normal = createAttack(parameters);

    return {
        ...baseUnit(
            operatorId,
            { profession: "SPECIALIST", subProfession: "AMBUSHER" },
            parameters,
        ),
        hooks: Hooks.empty(),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters, normal) },
    } satisfies Ethan["definition"];
}
