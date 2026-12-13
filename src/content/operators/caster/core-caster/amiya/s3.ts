import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import {
    setMaxHpContribution,
    removeMaxHpContribution,
} from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { forceRetreat } from "../../../common/forced-retreat.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Amiya } from "./unit.js";

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const { id, cost } = skill;
    const attack = createAttack("CHIMERA");
    const begin = compose(
        setAttackContribution({ id, group: null, value: [modifier({ multiplier: skill.attack })] }),
        setMaxHpContribution({ id, group: null, value: [modifier({ multiplier: skill.maxHp })] }),
        setTiles(skill.range),
    );
    const definition: Definition<object, object, Amiya> = {
        id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onTick: (battle, host, active) =>
                battle.tick - active.startedAtTick === skill.beginTicks
                    ? update(battle, host, begin)
                    : battle,
            onEnd(battle, host, active, _skill, end) {
                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                if (battle.tick - active.startedAtTick >= skill.beginTicks) {
                    battle = update(
                        battle,
                        host,
                        compose(
                            removeAttackContribution(id),
                            removeMaxHpContribution(id),
                            setTiles(unit.definition.range.tiles),
                        ),
                    );
                }

                return end.type === "FINISHED"
                    ? forceRetreat(battle, host)
                    : resetAttack(battle, host, normal);
            },
        },
    };

    return { attack, definition };
}
