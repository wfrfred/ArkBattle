import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { setTauntContribution } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "./attack.js";
import { burn } from "./hospitality.js";
import type { Parameters } from "./parameters.js";
import type { Yu } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, normal: string) {
    const { id, sp, cost } = skill;
    const attack = createAttack("yu/s1-attack", "PHYSICAL");
    const start = compose(
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.maxHp })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        setHook(receiving, {
            id,
            priority: 0,
            invoke(battle, context, pending) {
                if (context.type === "DAMAGE" && context.request.nature !== "LOSS") {
                    const source = context.request.source?.get(battle);
                    if (source !== undefined && side("ENEMY")(source)) {
                        battle = burn(battle, context.request.target, source, skill.burn);
                    }
                }

                return { state: battle, value: pending };
            },
        }),
    );
    const end = compose(
        vitality.removeMaxHpContribution(id),
        vitality.removeContribution("defense", id),
        removeHook(receiving, id),
    );
    const definition: skills.Definition<object, object, Yu> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter: (battle, host) =>
            update(
                battle,
                host,
                setTauntContribution({
                    id,
                    group: null,
                    value: [modifier({ addition: skill.taunt })],
                }),
            ),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, start), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    return { attack, skill: definition, opening: null };
}
