import { roundToEven } from "../../../../../core/common/math.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { create as attack, resetAttack } from "../../../../common/actions/attack.js";
import { volley } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Istina } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    slowTicks: number,
    normal: Pick<actions.Definition, "id">,
) {
    const storm = attack<Istina>({
        id: "istina/literary-storm",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing(battle, host) {
            const durationTicks = Math.max(
                1,
                roundToEven(actions.resolveAttackPeriod(host.get(battle)!)),
            );

            return {
                type: "FIXED",
                durationTicks,
                triggers: [{ type: "RELEASE", offsetTicks: Math.min(15, durationTicks) }],
            };
        },
        ...volley("projectile_glassb_s2", slowTicks, skill.maxTargets),
    });
    const bonus = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setTiles(skill.range),
    );
    const definition: SkillDefinition<object, object, Istina> = {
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
                battle = update(battle, host, bonus);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, storm)
                    : battle;
            },
            onEnd(battle, host) {
                const owner = host.get(battle)!;

                return resetAttack(
                    update(
                        battle,
                        host,
                        compose(
                            offense.removeAttackContribution(skill.id),
                            setTiles(owner.definition.range.tiles),
                        ),
                    ),
                    host,
                    normal,
                );
            },
        },
    };

    return { attack: storm, skill: definition };
}
