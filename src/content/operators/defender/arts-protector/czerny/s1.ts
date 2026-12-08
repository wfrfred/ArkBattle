import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { moduleHookId, reflectArts } from "../trait.js";
import type { Parameters } from "./parameters.js";
import type { Czerny } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    moduleScale: number | undefined,
    normal: string,
    special: string,
) {
    const entry = (amount: number) => ({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: amount })],
    });
    const start = compose(
        offense.setAttackContribution(entry(skill.attack)),
        vitality.setContribution("resistance", entry(skill.resistance)),
    );
    const end = compose(
        offense.removeAttackContribution(skill.id),
        vitality.removeContribution("resistance", skill.id),
        removeHook(receiving, moduleHookId),
    );

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(battle, host, start);

                if (moduleScale !== undefined) {
                    battle = update(
                        battle,
                        host,
                        setHook(receiving, reflectArts(moduleHookId, moduleScale)),
                    );
                }

                return resetAttack(battle, host, special);
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    } satisfies Definition<object, object, Czerny>;
}
