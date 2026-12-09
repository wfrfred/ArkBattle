import * as rng from "../../../../../core/battle/rng.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { duration, forHost, install } from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import type { Attachment } from "../aftershock.js";

export interface Talent {
    readonly chance: number;
    readonly sluggishTicks: number;
}

export function sluggishAttachment(talent: Talent): Attachment {
    return (battle, source, target) => {
        const roll = rng.chance(battle, talent.chance);
        battle = roll.state;

        return roll.value
            ? install(battle, target, sluggish, {
                  source: source.get(battle) === undefined ? null : source,
                  scopes: [],
                  enabled: true,
                  resistable: false,
                  durable: false,
                  expiration: duration(talent.sluggishTicks),
              }).state
            : battle;
    };
}

export function sluggishDamage(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.output, {
        id: "greyy-the-lightningbearer/sluggish-damage",
        priority: 0,
        invoke(battle, { request }, amount) {
            return {
                state: battle,
                value:
                    request.nature !== "LOSS" &&
                    forHost(battle, request.target).some(
                        (effect) =>
                            effect.definition === sluggish &&
                            effect.lifecycle === "ACTIVE" &&
                            effect.enabled,
                    )
                        ? amount * scale
                        : amount,
            };
        },
    });
}
