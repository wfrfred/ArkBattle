import type { Definition as ActionDefinition } from "../../../../../../core/unit/capability/action/index.js";
import type * as skills from "../../../../../../core/unit/capability/skill/index.js";
import type { Parameters } from "../parameters.js";
import type { Varkis } from "../unit.js";
import * as healing from "../../../../../../core/battle/resource/hp/healing/index.js";
import { isAlive, resolveMaxHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { createPrepared, resetAttack } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { normal, slot, strikeIfAlive } from "../attack.js";
import { createHooks } from "./shield.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttack: Pick<ActionDefinition, "id">,
) {
    const opening = startup.create("varkis/skill-startup", 10);
    const attack = createPrepared<object, object, Varkis>({
        ...slot,
        id: "varkis/healing-strike",
        prepare: normal.prepare,
        onStart: normal.onStart,
        output(battle, host, self) {
            const source = host.get(battle)!;
            if (!isAlive(source)) {
                return battle;
            }

            const request: healing.Request = {
                source: host,
                target: host,
                parameters: {
                    power:
                        resolveMaxHp(source.definition.vitality, source.vitality) *
                        skill.healingRatio,
                    multiplier: 1,
                },
            };
            battle = healing.applyHealing(
                request,
                healing.calculateHealing(battle, request, null),
                null,
            ).state;

            return strikeIfAlive(battle, host, self, skill.attackScale);
        },
    });

    return {
        attack,
        opening,
        skill: createSkill(skill, normalAttack, attack, opening),
        hooks: createHooks(skill),
    };
}

function createSkill(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttack: Pick<ActionDefinition, "id">,
    attack: Pick<ActionDefinition, "id">,
    opening: Pick<ActionDefinition, "id">,
): skills.Definition<object, object, Varkis> {
    return {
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
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onEnd: (battle, host) => resetAttack(battle, host, normalAttack),
        },
    };
}
