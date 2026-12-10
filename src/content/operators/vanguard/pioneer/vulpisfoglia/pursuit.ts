import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & Vitality;

const mark: effects.Definition<object, Target> = {
    id: "vulpisfoglia/pursuit-mark",
    group: {
        id: "vulpisfoglia/pursuit-mark",
        type: "UNIQUE",
        partition: (_battle, source) => source,
    },
    initialize: () => ({}),
};

const timer: effects.Definition<object, Target> = {
    id: "vulpisfoglia/pursuit-timer",
    group: {
        id: "vulpisfoglia/pursuit-timer",
        type: "UNIQUE",
        partition: (_battle, source) => source,
    },
    initialize: () => ({}),
    onEnd(battle, self, reason) {
        const { source } = self;
        if (
            reason !== "EXPIRED" ||
            source === null ||
            source.get(battle)?.lifecycle !== "ACTIVE" ||
            !canReceiveHp(battle, self.ref.host)
        ) {
            return battle;
        }

        return effects.install(battle, self.ref.host, mark, {
            source,
            scopes: [source],
            expiration: { type: "INFINITE" },
            resistable: false,
            durable: true,
            enabled: true,
        }).state;
    },
};

export function pursuitHooks(talent: NonNullable<Parameters["pursuit"]>): Hooks {
    return Hooks.empty().set(damage.output, {
        id: "vulpisfoglia/pursuit",
        priority: 0,
        invoke(battle, { request }, amount) {
            const { source, target } = request;
            const unit = source?.get(battle);
            if (
                source === null ||
                unit?.lifecycle !== "ACTIVE" ||
                !hasOffense(unit) ||
                request.attackType === "ADDITION" ||
                request.nature === "LOSS" ||
                effects
                    .forHost(battle, target)
                    .some(
                        (effect) =>
                            effect.definition === mark &&
                            effect.source === source &&
                            effect.lifecycle !== "ENDING",
                    )
            ) {
                return { state: battle, value: amount };
            }

            const addition = damage.createRequest({
                source,
                target,
                killer: source,
                attackHit: request.attackHit,
                attackType: "ADDITION",
                applyWay: "NONE",
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, unit), multiplier: talent.scale },
                },
            });
            battle = damage.applyDamage(
                addition,
                damage.calculateDamage(battle, addition, null),
                null,
            ).state;

            if (
                source.get(battle)?.lifecycle === "ACTIVE" &&
                canReceiveHp(battle, target) &&
                !effects
                    .forHost(battle, target)
                    .some(
                        (effect) =>
                            (effect.definition === timer || effect.definition === mark) &&
                            effect.source === source &&
                            effect.lifecycle !== "ENDING",
                    )
            ) {
                battle = effects.install(battle, target, timer, {
                    source,
                    scopes: [source],
                    expiration: { type: "DEADLINE", tick: battle.tick + talent.windowTicks },
                    resistable: false,
                    durable: false,
                    enabled: true,
                }).state;
            }

            return { state: battle, value: amount };
        },
    });
}
