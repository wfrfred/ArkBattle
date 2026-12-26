import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import {
    cancel,
    receiving,
    type ReceivingHook,
} from "../../../../../core/battle/resource/hp/decrease.js";
import { chance } from "../../../../../core/battle/rng.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { elite } from "./attack.js";
import type { Parameters } from "./parameters.js";

const enemy = side("ENEMY");
const id = "viviana/melee-shield";

function blockMelee(self: effects.Effect): ReceivingHook {
    const identity = ref(self);

    return {
        id: `@effect/${self.id}/block`,
        priority: 0,
        invoke(battle, context, pending) {
            const source = context.request.source?.get(battle);
            const active = identity.get(battle);
            if (
                active?.lifecycle !== "ACTIVE" ||
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                context.request.applyWay !== "MELEE" ||
                pending.type === "CANCELLED" ||
                pending.amount <= 0 ||
                source === undefined ||
                !enemy(source)
            ) {
                return { state: battle, value: pending };
            }

            const value = cancel(pending, "BLOCKED", context.forbidden);
            if (value.type === "CANCELLED") {
                battle = effects.hasStack(active)
                    ? effects.decreaseStack(battle, ref(active), 1)
                    : effects.remove(battle, identity);
            }

            return { state: battle, value };
        },
    };
}

type Host = Unit & Vitality;

function createShield(capacity: number | null): (battle: State, source: Ref<Host>) => State {
    const base: Omit<effects.Definition<object, Host>, "group"> = {
        id,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(battle, self.ref.host, setHook(receiving, blockMelee(self))),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(receiving, `@effect/${self.id}/block`)),
    };

    function initial(source: Ref<Host>): effects.Initial {
        return {
            source,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
        };
    }

    if (capacity === null) {
        const definition: effects.Definition<object, Host> = {
            ...base,
            group: { type: "UNIQUE", id },
        };

        return (battle, source) =>
            effects.install(battle, source, definition, initial(source)).state;
    }

    const definition: effects.StackDefinition<object, Host> = {
        ...base,
        group: {
            type: "STACK",
            merge: (current) => current + 1,
            id,
            maxCount: capacity,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
    };

    return (battle, source) =>
        effects.install(battle, source, definition, { ...initial(source), stackCount: 1 }).state;
}

export function shieldHooks(talent: NonNullable<Parameters["shield"]>, activeScale: number | null) {
    const installShield = createShield(talent.capacity);
    const probability =
        activeScale !== null
            ? (source: Unit) =>
                  hasSkill(source) && source.skill.activation?.lifecycle === "ACTIVE"
                      ? talent.probability * activeScale
                      : talent.probability
            : () => talent.probability;

    return Hooks.empty().set(damage.sourceOutput, {
        id,
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);
            const target = request.target.get(battle);
            if (
                request.nature !== "LOSS" &&
                source?.lifecycle === "ACTIVE" &&
                hasVitality(source) &&
                target !== undefined &&
                elite(target)
            ) {
                const roll = chance(battle, probability(source));
                battle = roll.state;

                if (roll.value) {
                    battle = installShield(battle, ref(source));
                }
            }

            return { state: battle, value: amount };
        },
    });
}
