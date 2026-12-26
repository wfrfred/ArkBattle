import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { dealArts, normalBehavior } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Surtr } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const id = "surtr/flame-recovery";
    const normal = normalBehavior(normalTiming);

    return replacement.create<object, object, Surtr>({
        ...normalMeleeSlot,
        skill,
        normal,
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare: normal.prepare,
            onStart(battle, host, self) {
                const execution = ref(self);
                battle = update(
                    battle,
                    host,
                    setHook(targetKilled, {
                        id,
                        priority: 0,
                        accepts: (battle) => execution.get(battle)?.lifecycle === "ACTIVE",
                        invoke: (battle) => ({
                            state: skills.modify(
                                battle,
                                host,
                                skills.resolveSpCapacity(battle, host.get(battle)!),
                                true,
                            ).state,
                            value: undefined,
                        }),
                    }),
                );

                return faceTarget(battle, host, self);
            },
            output: (battle, host, self) =>
                dealArts(battle, host, self, self.state.round.targets, skill.scale),
            onEnd: (battle, host) => update(battle, host, removeHook(targetKilled, id)),
        },
    });
}
