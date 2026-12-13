import type { State } from "../../../../../../core/battle/index.js";
import * as ep from "../../../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { periodic, advance, type PeriodicTimer } from "../../../../../../core/common/timer.js";
import * as effects from "../../../../../../core/effect/index.js";
import { sluggish } from "../../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { hasElemental } from "../../../../../../core/unit/capability/elemental/index.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import type { Target } from "../../attack.js";
import type { S2 } from "../parameters.js";

export function aftershock(
    battle: State,
    owner: Ref<Unit>,
    targets: readonly Ref<Target>[],
    skill: S2,
    attack: number,
) {
    const start = battle.tick;
    const dot: effects.Definition<PeriodicTimer, Target> = {
        id: "tragodia/aftershock",
        group: null,
        initialize: () => periodic(skill.intervalTicks, secondsToTicks(0.1)),
        onTick(state, self) {
            if (state.tick === start) {
                return state;
            }

            const { triggered, timer } = advance(self.state, effects.resolveRate(state, self));
            state = effects.setState(state, effects.ref(self), timer);

            if (!triggered) {
                return state;
            }

            const target = self.ref.host;
            const enemy = target.get(state)!;
            if (hasElemental(enemy)) {
                const parameters = { type: "NEURAL", power: attack * skill.ratio } as const;
                // Only this fixed injury skips Formula. Output still belongs to the operator.
                state = ep.apply(
                    ep.output({
                        state,
                        request: {
                            source: owner,
                            target: ref(enemy),
                            nature: "DAMAGE",
                            attackType: "BUFF",
                            applyWay: "NONE",
                            parameters,
                        },
                        value: { basis: parameters, amount: parameters.power },
                    }),
                ).state;
            }

            if (target.get(state)?.lifecycle !== "ACTIVE") {
                return state;
            }

            const request = damage.createRequest({
                source: owner,
                target,
                attackType: "BUFF",
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "ARTS", attack: { power: attack * skill.scale } },
            });

            return damage.apply(damage.output(damage.formula(state, request, null))).state;
        },
    };

    for (const target of targets) {
        if (target.get(battle)?.lifecycle !== "ACTIVE") {
            continue;
        }

        const initial = {
            source: owner,
            scopes: [],
            enabled: true,
            durable: false,
            resistable: false,
        };
        battle = effects.install(battle, target, sluggish, {
            ...initial,
            expiration: effects.duration(skill.slowTicks),
        }).state;

        if (target.get(battle)?.lifecycle === "ACTIVE") {
            battle = effects.install(battle, target, dot, {
                ...initial,
                expiration: effects.duration(skill.durationTicks),
            }).state;
        }
    }

    return battle;
}
