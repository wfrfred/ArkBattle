import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { State } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { slow } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Earthspirit } from "./unit.js";

interface Timers {
    readonly next: ReadonlyMap<Ref<Unit>, number>;
}

export function createS2(s: Extract<Parameters["skill"], { type: "S2" }>, slowTicks: number) {
    const base = { id: s.id, sp: s.sp, initialize: (state: State) => ({ state, value: {} }) };
    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        cost: s.cost,
        requirement: s.cost,
        ignoreRestrictions: [],
    };

    const pulse: skills.ActivationCallback<object, Timers, Earthspirit> = (
        battle,
        host,
        active,
    ) => {
        const self = host.get(battle)!;

        const current = new Map<Ref<Unit>, number>();
        const due: Ref<Unit>[] = [];

        for (const unit of all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    self.position,
                    fromTiles(self.range.tiles, self.occupancy.direction),
                ),
            )) {
            const target = ref(unit);
            const next = active.state.next.get(target) ?? battle.tick;
            if (battle.tick >= next) {
                due.push(target);
            }

            current.set(target, battle.tick >= next ? battle.tick + s.interval : next);
        }

        battle = skills.setActivationState(battle, ref(active), { next: current });

        for (const target of due) {
            if (
                host.get(battle)?.lifecycle !== "ACTIVE" ||
                ref(active).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                break;
            }
            if (target.get(battle)?.lifecycle === "ACTIVE") {
                battle = slow(battle, host, target, slowTicks);
            }
        }

        return battle;
    };

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: { next: new Map() },
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active, skill) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                const current = ref(active).get(battle);

                return current?.lifecycle === "ACTIVE" && host.get(battle)?.lifecycle === "ACTIVE"
                    ? pulse(battle, host, current, skill)
                    : battle;
            },
            onTick: pulse,
        },
    } satisfies skills.Definition<object, Timers, Earthspirit>;
}
