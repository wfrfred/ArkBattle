import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { paralysisLimit, paralysisOverflow } from "../../../../../core/effects/abnormal/index.js";
import { invisibleImmunity, invisibleRestriction } from "../../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { hasVitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Target } from "./attack.js";
import { bounce } from "./bounce.js";
import type { Parameters } from "./parameters.js";
import type { Mantra } from "./unit.js";

interface Queue {
    readonly start: number;
    readonly lastShot: number | null;
    readonly pending: number;
}

export function overflow(host: Ref<Mantra>, skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const launch = bounce(skill);
    const poll = secondsToTicks(0.1);
    const queue: effects.Definition<Queue, Target> = {
        id: "mantra/overflow",
        group: null,
        initialize: (battle) => ({ start: battle.tick, lastShot: null, pending: 0 }),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(paralysisOverflow, {
                    id: `@effect/${self.id}/overflow`,
                    priority: 0,
                    invoke(current) {
                        const { state } = identity.get(current)!;

                        return {
                            state: effects.setState(current, identity, {
                                ...state,
                                pending: state.pending + 1,
                            }),
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onTick(battle, self) {
            const { start, lastShot, pending } = self.state;
            if (
                pending === 0 ||
                (battle.tick - start) % poll !== 0 ||
                (lastShot !== null && battle.tick - lastShot <= skill.intervalTicks)
            ) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                start,
                lastShot: battle.tick,
                pending: pending - 1,
            });

            return launch(battle, host, self.ref.host, null);
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(paralysisOverflow, `@effect/${self.id}/overflow`),
            ),
        onEnd(battle, self) {
            for (let remaining = self.state.pending; remaining > 0; remaining--) {
                battle = launch(battle, host, self.ref.host, null);
            }

            return battle;
        },
    };
    // Enable the listener before applying the cap, which can itself overflow an existing stack.
    const child = effects.composeEffect(queue, [invisibleImmunity, paralysisLimit(2)]);

    return contactAura(
        "mantra/overflow-aura",
        child,
        (battle, source: Mantra) =>
            all(battle)
                .filter(targeting.damage(source, (r) => r === invisibleRestriction)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(source.position, resolveRange(source))),
        (_battle, _source, target): target is Target => hasVitality(target),
    );
}
