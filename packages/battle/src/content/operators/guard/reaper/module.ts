import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import {
    hasRange,
    resolveRangeTiles,
    type Range,
} from "../../../../core/unit/capability/range/index.js";
import { all, entered, update, type Unit } from "../../../../core/unit/index.js";
import { presentEnemy } from "../../../common/targeting.js";

type Host = Unit & Range & Occupancy & actions.ActionCapability;

interface RangeSpeed {
    readonly count: number;
    readonly speed: number;
}

const interval = secondsToTicks(0.5);
const id = "reaper/range-speed";

export function rangeSpeed(parameters: RangeSpeed | null) {
    if (parameters === null) {
        return Hooks.empty();
    }

    const definition: effects.Definition<
        { readonly installedAt: number; readonly timer: PeriodicTimer; readonly active: boolean },
        Host
    > = {
        id,
        group: null,
        initialize: (battle) => ({
            installedAt: battle.tick,
            timer: periodic(interval),
            active: false,
        }),
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            if (!triggered) {
                return effects.setState(battle, ref(self), { ...self.state, timer });
            }

            const host = self.ref.host.get(battle)!;
            const contains = containsTile(
                World.toTile(host.position),
                resolveRangeTiles(host),
                host.occupancy.direction,
            );
            const active =
                all(battle)
                    .filter(presentEnemy)
                    .filter((target) => contains(World.toTile(target.position)))
                    .take(parameters.count)
                    .toArray().length === parameters.count;
            battle = effects.setState(battle, ref(self), { ...self.state, timer, active });

            if (active === self.state.active) {
                return battle;
            }

            const key = `@effect/${self.id}/speed`;

            return update(
                battle,
                self.ref.host,
                active
                    ? actions.setSpeedContribution({
                          id: key,
                          group: null,
                          value: [modifier({ addition: parameters.speed })],
                      })
                    : actions.removeSpeedContribution(key),
            );
        },
        onDisable(battle, self) {
            battle = effects.setState(battle, ref(self), { ...self.state, active: false });

            return update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`@effect/${self.id}/speed`),
            );
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!actions.hasAction(self) || !hasOccupancy(self) || !hasRange(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state,
                value: undefined,
            };
        },
    });
}
