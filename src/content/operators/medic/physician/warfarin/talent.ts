import { inCategories, inRange } from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { Hooks } from "../../../../../core/hook.js";
import { rank, side } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { hasRange, resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as unitHooks from "../../../../../core/unit/hook.js";
import { ref } from "../../../../../core/unit/index.js";
import { lowHpHealing } from "../../../common/low-hp-healing.js";
import type { Parameters } from "./parameters.js";
import { randomAlly } from "./targeting.js";

const enemy = side("ENEMY");
const ordinary = inCategories(["DEFAULT"]);
const elite = rank(["ELITE", "BOSS"]);
const id = "warfarin/blood-sample";

export function createHooks(parameters: Parameters) {
    const { talent, lowHpHealing: bonus } = parameters;
    const hooks = bonus === null ? Hooks.empty() : lowHpHealing("physician/low-hp-healing", bonus);
    if (talent === null) {
        return hooks;
    }

    return hooks
        .set(unitHooks.entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (!skills.hasSkill(self) || !hasRange(self) || !hasOccupancy(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);
                battle = observers.setHook(battle, observers.removed, {
                    id: `${id}/${host.id}`,
                    priority: 0,
                    accepts(state, { unit, reason }) {
                        const owner = host.get(state);

                        return (
                            reason === "DEATH" &&
                            owner?.lifecycle === "ACTIVE" &&
                            enemy(unit) &&
                            ordinary(unit) &&
                            isPresent(unit) &&
                            inRange(owner.position, resolveRange(owner))(unit)
                        );
                    },
                    invoke(state, { unit }) {
                        const amount = elite(unit) ? talent.elite : talent.normal;
                        state = skills.modify(state, host, amount.self, false).state;
                        const owner = host.get(state);
                        if (owner?.lifecycle !== "ACTIVE") {
                            return { state, value: undefined };
                        }

                        const chosen = randomAlly(state, owner);
                        state = chosen.state;
                        const target = chosen.value[0]?.get(state);
                        if (target !== undefined && skills.hasSkill(target)) {
                            state = skills.modify(state, ref(target), amount.ally, false).state;
                        }

                        return { state, value: undefined };
                    },
                });

                return { state: battle, value: undefined };
            },
        })
        .set(unitHooks.removing, {
            id,
            priority: 0,
            invoke: (battle, { unit }) => ({
                state: observers.removeHook(battle, observers.removed, `${id}/${unit.ref.id}`),
                value: undefined,
            }),
        });
}
