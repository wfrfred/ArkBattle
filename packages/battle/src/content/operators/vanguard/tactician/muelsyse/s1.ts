import type { State as BattleState } from "../../../../../core/battle/index.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createRangedAttack } from "./attack.js";
import type { Skill } from "./parameters.js";
import { createSupport } from "./support.js";
import type { Muelsyse } from "./unit.js";

interface Income {
    readonly next: number;
}

export function createS1(skill: Extract<Skill, { type: "S1" }>) {
    const attack = createRangedAttack("muelsyse/s1-attack", 12, "projectile_chr_mlyss");
    const support = createSupport(
        {
            attack: skill.attack,
            speed: skill.speed,
            melee: null,
            ranged: null,
            refreshClonesOnStart: false,
        },
        attack.id,
    );

    function income(battle: BattleState, active: skills.Activation<Income>) {
        const next = active.state.next;
        // 仅对累计时点取整。原表 1.154 秒的第 13 跳比结束时刻多 0.06 帧。
        if (Math.round(next) > battle.tick) {
            return battle;
        }

        battle = skills.setActivationState(battle, ref(active), { next: next + skill.interval });

        return dp.modify(battle, skill.dp);
    }

    const definition: skills.Definition<object, Income, Muelsyse> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: (battle) => ({
                state: { next: battle.tick + skill.interval },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) => support.start(battle, host, ref(self)),
            onTick: (battle, _host, self) => income(battle, self),
            onEnd(battle, host, self, _skill, end) {
                if (end.type === "FINISHED") {
                    battle = income(battle, self);
                }

                return support.end(battle, host);
            },
        },
    };

    return { attack, support, definition, openings: [] };
}
