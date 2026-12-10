import { dp } from "../../../../../core/battle/deployment/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import * as effects from "../../../../../core/effect/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Flametail } from "./unit.js";

const id = "flametail/s1-dodge";
const dodgeOnce: effects.Definition<object, Unit & Vitality> = {
    id,
    group: { id, type: "UNIQUE" },
    initialize: () => ({}),
    onEnable(battle, self) {
        const reference = ref(self);

        return update(
            battle,
            self.ref.host,
            setHook(decrease.receiving, {
                id: `@effect/${self.id}/${id}`,
                priority: 0,
                invoke(battle, context, pending) {
                    if (
                        reference.get(battle)?.lifecycle !== "ACTIVE" ||
                        context.type !== "DAMAGE" ||
                        context.request.nature === "LOSS" ||
                        context.calculated.type !== "PHYSICAL" ||
                        pending.type === "CANCELLED"
                    ) {
                        return { state: battle, value: pending };
                    }

                    const rolled = rng.chance(battle, 1);
                    const missed = rolled.value
                        ? decrease.cancel(pending, "MISS", context.forbidden)
                        : pending;

                    return {
                        state:
                            missed.type === "CANCELLED"
                                ? effects.remove(rolled.state, reference, "DEPLETED")
                                : rolled.state,
                        value: missed,
                    };
                },
            }),
        );
    },
    onDisable: (battle, self) =>
        update(battle, self.ref.host, removeHook(decrease.receiving, `@effect/${self.id}/${id}`)),
};

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host) {
                battle = dp.modify(battle, skill.dp);

                return effects.install(battle, host, dodgeOnce, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
        },
    } satisfies Definition<object, object, Flametail>;
}
