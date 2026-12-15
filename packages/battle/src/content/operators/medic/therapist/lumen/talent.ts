import type { State } from "../../../../../core/battle/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { resistance } from "../../../../../core/effects/abnormal/index.js";
import { healFree } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import {
    hasRange,
    resolveRange,
    type Range,
} from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    hpRatio,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

export function wish({ ratio, threshold, shortTicks, longTicks }: NonNullable<Parameters["wish"]>) {
    const provider = resistance(ratio);

    return Hooks.empty().set(healing.sourceOutput, {
        id: "lumen/wish",
        priority: 0,
        invoke(battle, { request }, amount) {
            const target = request.target.get(battle);
            if (target !== undefined) {
                const duration = hpRatio(target) >= threshold ? longTicks : shortTicks;
                battle = effects.install(battle, request.target, provider, {
                    source: request.source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: effects.duration(duration),
                }).state;
            }

            return { state: battle, value: amount };
        },
    });
}

export function eligible(
    battle: State,
    source: Unit & Sided,
    target: Unit,
): target is Unit & Vitality {
    return (
        living(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        allowsRestrictions(battle, source)(target) &&
        !effects
            .forHost(battle, ref(target))
            .some((effect) => effect.definition === healFree && effect.lifecycle === "ACTIVE")
    );
}

type Medic = Unit & Sided & Occupancy & Range & Offense;

type Emergency = NonNullable<Parameters["emergency"]>;

const cooldownId = "lumen/emergency-cooldown";
const cooldown: effects.Definition<object, Unit> = {
    id: cooldownId,
    group: { id: cooldownId, type: "UNIQUE" },
    initialize: () => ({}),
};

function startCooldown(battle: State, source: Ref<Medic>, ticks: number) {
    return effects.install(battle, source, cooldown, {
        source,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: effects.duration(ticks),
    }).state;
}

function listener(
    source: Ref<Medic>,
    emergency: Emergency,
): effects.Definition<object, Unit & Vitality> {
    return {
        id: "lumen/emergency-treatment",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const target = self.ref.host;

            return effects.setStartedHook(battle, ref(self), {
                id: `@effect/${self.id}/emergency`,
                priority: 0,
                accepts: (state, input) => input.get(state)?.resistable === true,
                invoke(state) {
                    const host = source.get(state);
                    const recipient = target.get(state);
                    if (
                        host?.lifecycle !== "ACTIVE" ||
                        recipient === undefined ||
                        hpRatio(recipient) >= 1 ||
                        effects
                            .forHost(state, source)
                            .some(
                                (effect) =>
                                    effect.definition === cooldown && effect.lifecycle !== "ENDING",
                            )
                    ) {
                        return { state, value: undefined };
                    }

                    state = healing.heal(state, {
                        source,
                        target,
                        parameters: {
                            power: resolveAttack(state, host),
                            multiplier: emergency.scale,
                        },
                    }).state;

                    return {
                        state:
                            source.get(state)?.lifecycle === "ACTIVE"
                                ? startCooldown(state, source, emergency.cooldownTicks)
                                : state,
                        value: undefined,
                    };
                },
            });
        },
        onDisable: (battle, self) =>
            effects.removeStartedHook(battle, ref(self), `@effect/${self.id}/emergency`),
    };
}

export function emergency(config: Emergency) {
    const id = "lumen/emergency-field";

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self) || !hasRange(self) || !hasOccupancy(self) || !hasOffense(self)) {
                return { state: battle, value: undefined };
            }

            const source = ref(self);
            const field = contactAura(
                id,
                listener(source, config),
                (state, host: Medic) =>
                    all(state)
                        .filter(side(host.side.value))
                        .filter(targeting.inRange(host.position, resolveRange(host))),
                eligible,
            );
            battle = startCooldown(battle, source, config.cooldownTicks);

            return {
                state: effects.install(battle, source, field, {
                    source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: true,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
