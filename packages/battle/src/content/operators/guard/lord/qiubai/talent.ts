import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind, isBound, isSluggish } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { artsAddition } from "../action.js";
import type { Parameters } from "./parameters.js";

function delayedDamage(
    scale: number,
    dualScale: number,
): effects.Definition<object, Unit & Vitality> {
    return {
        id: "qiubai/gap",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self) {
            const target = self.ref.host;
            const source = self.source?.get(battle);
            if (source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
                return battle;
            }

            const bound = isBound(battle, target);
            const slowed = isSluggish(battle, target);
            if (!bound && !slowed) {
                return battle;
            }

            return artsAddition(
                battle,
                source,
                target,
                scale * (bound && slowed ? dualScale : 1),
                null,
            );
        },
    };
}

export function gapDamage(gap: Parameters["gap"], talentScale: number) {
    if (gap === null) {
        return Hooks.empty();
    }

    const normal = delayedDamage(gap.scale, gap.dualScale);
    const enhanced = delayedDamage(gap.scale * talentScale, gap.dualScale);

    return Hooks.empty().set(damage.sourceFormula, {
        id: "qiubai/gap",
        priority: 0,
        invoke(battle, { source, request }, value) {
            const host = source?.get(battle);
            const bonus =
                host !== undefined &&
                hasSkill(host) &&
                host.skill.activation?.lifecycle === "ACTIVE";

            return {
                state: effects.install(battle, request.target, bonus ? enhanced : normal, {
                    source,
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(0.1) },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state,
                value,
            };
        },
    });
}

const mark: effects.Definition<object, Unit> = {
    id: "qiubai/first-bind",
    group: { id: "qiubai/first-bind", type: "UNIQUE", partition: (_battle, source) => source },
    initialize: () => ({}),
};

export function fallingBlossoms(talent: Parameters["bind"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const { chance: probability, durationTicks, firstTicks } = talent;

    return Hooks.empty().set(damage.sourceFormula, {
        id: "qiubai/falling-blossoms",
        priority: 0,
        invoke(battle, { source, request: { target } }, value) {
            if (source === null) {
                return { state: battle, value };
            }

            let ticks = durationTicks;
            if (
                firstTicks !== null &&
                !effects
                    .forHost(battle, target)
                    .some(
                        (effect) =>
                            effect.definition === mark &&
                            effect.source === source &&
                            effect.lifecycle !== "ENDING",
                    )
            ) {
                battle = effects.install(battle, target, mark, {
                    source,
                    scopes: [source],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
                ticks = firstTicks;
            } else {
                const roll = chance(battle, probability);
                battle = roll.state;

                if (!roll.value) {
                    return { state: battle, value };
                }
            }

            return {
                state: effects.install(battle, target, bind, {
                    source,
                    scopes: [],
                    expiration: effects.duration(ticks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state,
                value,
            };
        },
    });
}
