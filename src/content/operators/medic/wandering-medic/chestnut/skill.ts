import * as modifier from "../../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export function focus(selected: Extract<Parameters["skill"], { type: "FOCUS" }>) {
    const activation = {
        trigger: "MANUAL" as const,
        requirement: selected.cost,
        cost: selected.cost,
        ignoreRestrictions: [],
    };

    return {
        id: selected.id,
        sp: selected.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: secondsToTicks(selected.duration) },
            }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const direction = current.occupancy.direction;
                if (direction === "LEFT" || direction === "RIGHT") {
                    battle = turn(battle, host, direction, "FORCED");
                }

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                return update(
                    battle,
                    host,
                    compose(
                        actions.setSpeedContribution({
                            id: selected.id,
                            group: null,
                            value: [modifier.create({ addition: selected.speed })],
                        }),
                        setTiles(selected.range),
                    ),
                );
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                const current = host.get(battle);

                return current === undefined
                    ? battle
                    : update(
                          battle,
                          host,
                          compose(
                              actions.removeSpeedContribution(selected.id),
                              setTiles(current.definition.range.tiles),
                          ),
                      );
            },
        },
    } satisfies skills.Definition<object, object, Chestnut>;
}
