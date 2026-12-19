import { emitContentEvent } from "../../../core/battle/index.js";
import { assertNonnegativeSafeInteger } from "../../../core/common/assert.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as skills from "../../../core/unit/capability/skill/index.js";
import { update } from "../../../core/unit/index.js";
import { skillStartupStarted, skillStartupEnded } from "./event.js";

/** The unit's action.select must explicitly exclude this request-driven action. */
export function create(
    id: string,
    ticks: number,
): actions.Definition<object, object, skills.SkillCapability> {
    assertNonnegativeSafeInteger(ticks, "skill startup duration ticks");
    const restriction = `@startup/${id}`;

    return {
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({ state: battle, value: {} }),
        onStart(battle, host, self) {
            battle = update(
                battle,
                host,
                actions.setRestriction({
                    id: restriction,
                    group: null,
                    value: { allows: (_battle, { definition }) => !definition.normalAttack },
                }),
            );
            battle = emitContentEvent(battle, skillStartupStarted, {
                execution: actions.ref(self),
            });

            return actions.cancelForUnit(
                battle,
                host,
                "MODE_CHANGED",
                (_battle, { definition }) => definition.normalAttack,
            );
        },
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + ticks
                ? actions.finish(battle, actions.ref(self))
                : battle,
        onEnd(battle, host, self, _action, end) {
            battle = update(battle, host, actions.removeRestriction(restriction));

            if (end.type === "FINISHED") {
                battle = skills.completeStartup(
                    battle,
                    skills.ref(host.get(battle)!.skill),
                    actions.ref(self),
                    end,
                ).state;
            }

            return emitContentEvent(battle, skillStartupEnded, { execution: actions.ref(self) });
        },
    };
}
