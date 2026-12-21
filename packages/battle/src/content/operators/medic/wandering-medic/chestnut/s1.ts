import { ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { targets } from "../targeting.js";
import { healDirectly, receive } from "../healing.js";
import { outputHooks } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export function createS1(
    parameters: Parameters,
    restore: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const action = createAttack<Chestnut>({
        id: "chestnut/restore",
        normalAttack: false,
        hitType: null,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "NONE",
        timing: {
            type: "FIXED",
            durationTicks: 28,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value:
                    self.skill.activation?.lifecycle === "ACTIVE"
                        ? targets(
                              battle,
                              self,
                              fromTiles(parameters.range, self.occupancy.direction),
                              true,
                          )
                        : [],
            };
        },
        onStart: faceTarget,
        output(battle, host, cast) {
            const target = cast.state.round.targets[0];
            if (target.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const source = host.get(battle)!;

            return healDirectly(
                battle,
                host,
                ref(cast),
                target,
                {
                    attack: resolveAttack(battle, source),
                    ratio: parameters.ratio,
                    scale: 1,
                },
                receive,
            );
        },
        onEnd(battle, host, _cast, _action, end) {
            const active = host.get(battle)?.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return end.type === "FINISHED"
                ? skills.finish(battle, ref(active))
                : skills.cancel(battle, ref(active), end.reason);
        },
    });
    const skill: skills.Definition<object, object, Chestnut> = {
        id: restore.id,
        sp: restore.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: restore.cost,
            requirement: restore.cost,
            ignoreRestrictions: [],
            accepts(battle, host) {
                const self = host.get(battle)!;

                return (
                    targets(
                        battle,
                        self,
                        fromTiles(parameters.range, self.occupancy.direction),
                        true,
                    ).length > 0
                );
            },
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const started = actions.start(battle, ref(unit.action.actions.get(action)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(self), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host) {
                const current = host.get(battle)?.action.actions.get(action)?.execution;

                return current?.lifecycle === "ACTIVE"
                    ? actions.cancel(battle, ref(current), "INTERRUPTED")
                    : battle;
            },
        },
    };

    return {
        action,
        skill,
        hooks: outputHooks(
            parameters.groundScale,
            restore.epScale === 1
                ? undefined
                : (state, request) => {
                      const source = request.source?.get(state);

                      return source !== undefined &&
                          skills.hasSkill(source) &&
                          source.skill.activation?.lifecycle === "ACTIVE"
                          ? restore.epScale
                          : 1;
                  },
        ),
    };
}
