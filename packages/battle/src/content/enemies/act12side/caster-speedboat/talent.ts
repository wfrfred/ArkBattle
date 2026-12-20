import { setEnableRestriction } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { entered, ref, removing } from "../../../../core/unit/index.js";
import { isFalling } from "../../../terrain/controller.js";
import { spawnAfter, walkableOrigin, type Summon } from "../../common/summon.js";

export function crew(caster: Summon) {
    const id = "caster-speedboat/swim";

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (battle, unit) => ({
                state: setEnableRestriction(battle, ref(unit), {
                    id,
                    group: null,
                    value: {
                        allows: (_battle, { self }) => self.definition.id !== "terrain/deepsea",
                    },
                }),
                value: undefined,
            }),
        })
        .set(removing, {
            id: "caster-speedboat/disembark",
            priority: 0,
            invoke(battle, departure) {
                if (departure.reason !== "DEATH") {
                    return { state: battle, value: undefined };
                }

                const { unit } = departure;
                if (isFalling(battle, ref(unit))) {
                    return { state: battle, value: undefined };
                }

                const from = walkableOrigin(battle, unit);

                return {
                    state: spawnAfter(battle, from, caster, 0.1, secondsToTicks(0.8)),
                    value: undefined,
                };
            },
        });
}
