import { assertPositiveNumber } from "../../../core/common/assert.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../core/unit/capability/skill/index.js";
import { ref } from "../../../core/unit/index.js";
import { value, type Blackboard } from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import { faceTarget, type AttackDefinition } from "../../common/actions/attack.js";
import { numeric, readSpData } from "../common/parameters.js";

export function readHeadshot(data: EnemyData, board: Blackboard) {
    const spData = readSpData(data);
    if (spData.spType !== "INCREASE_WITH_TIME" || spData.increment !== 0) {
        throw new TypeError("expected HeadShot SP without natural recovery");
    }

    const sp: skills.SpPoolDefinition = {
        initial: numeric(spData, "initSp"),
        capacity: numeric(spData, "maxSp"),
        recovery: { type: "TIME" },
        recoverySpeed: { default: 0, min: 0, max: null },
        recoveryMultiplier: { default: 1, min: 0, max: null },
    };
    const spDelta = value(board, "shotbuff.attack@headshot_sp");
    if (spDelta !== -1) {
        throw new TypeError("expected HeadShot to cost one SP");
    }

    const scale = value(board, "shotbuff.attack@headshot_atk_scale");
    assertPositiveNumber(scale, "HeadShot attack scale");

    return { sp, scale, rangeRadius: numeric(data.fields, "rangeRadius") };
}

export interface Mode {
    readonly ranged: boolean;
    readonly nextCheck: number;
}

export function createMode(
    sp: skills.SpPoolDefinition,
): skills.Definition<Mode, object, Blockable & actions.ActionCapability> {
    const interval = 3;

    return {
        id: "HeadShot",
        sp,
        activation: null,
        initialize: (battle) => ({
            state: battle,
            value: { ranged: false, nextCheck: battle.tick + interval },
        }),
        onTick(battle, host, self) {
            if (battle.tick < self.state.nextCheck) {
                return battle;
            }

            const idle =
                host.get(battle)!.blockable.relation === null &&
                !actions.hasExecution(battle, host, null);

            return skills.setState(battle, ref(self), {
                ranged: idle ? self.sp!.value >= 1 : self.state.ranged,
                nextCheck: battle.tick + interval,
            });
        },
    };
}

type MixedMode = Blockable & skills.SkillCapability & { readonly skill: skills.Skill<Mode> };

export function selectMode(
    melee: string,
    headshot: string,
): NonNullable<actions.CapabilityDefinition<MixedMode>["select"]> {
    return (battle, self) => {
        if (actions.hasExecution(battle, ref(self), null)) {
            return { state: battle, value: [] };
        }

        // Holder 738 opens ranged acquisition while idle. Holder 742 also checks SP before a blocker strike.
        const ready = self.skill.state.ranged || self.blockable.relation !== null;
        const ranged = ready && self.skill.sp!.value >= 1;

        return { state: battle, value: [ranged ? headshot : melee] };
    };
}

export const spendSp: NonNullable<AttackDefinition<skills.SkillCapability>["onRelease"]> = (
    battle,
    host,
) => skills.modify(battle, host, -1, true).state;

export function sharePeriod(
    ...otherIds: readonly string[]
): NonNullable<AttackDefinition<object>["onStart"]> {
    return (battle, host, self, current) => {
        const cooldown = current.get(battle)!.cooldown;
        const actionsById = host.get(battle)!.action.actions;

        for (const id of otherIds) {
            battle = actions.setCooldown(battle, ref(actionsById.get(id)!), cooldown);
        }

        return faceTarget(battle, host, self);
    };
}
