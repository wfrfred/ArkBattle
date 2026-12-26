import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { candidates } from "../targeting.js";
import { behavior, normalBehavior, type Selection } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Mizuki } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    trauma: Parameters["trauma"],
) {
    const enhanced = behavior(
        { ...trauma, scale: trauma.scale * skill.talentScale },
        43,
        skill.attackScale,
        null,
    );

    return replacement.create<object, Selection, Mizuki>({
        ...normalMeleeSlot,
        skill,
        normal: normalBehavior(trauma),
        enhanced: {
            ...enhanced,
            hasTarget: (battle, source) => candidates(battle, source).some(() => true),
            onRelease(battle, host, self, action) {
                const { round } = self.state;
                if (round.targets.some((target) => canReceiveHp(battle, target))) {
                    return enhanced.onRelease(battle, host, self);
                }

                const active = round.data.activation?.get(battle);
                const refund = active?.lifecycle === "ACTIVE" ? active.cost : 0;
                battle = actions.clearCooldown(battle, action);
                battle = actions.cancel(battle, ref(self), "NO_TARGET");

                return refund > 0 && host.get(battle)?.lifecycle === "ACTIVE"
                    ? skills.modify(battle, host, refund, true).state
                    : battle;
            },
        },
    });
}
