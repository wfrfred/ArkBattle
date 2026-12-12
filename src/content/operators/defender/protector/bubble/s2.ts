import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { disarm } from "../../../../../core/effects/abnormal/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, ref, setHook, removeHook } from "../../../../../core/unit/index.js";
import type { Bubble } from "./unit.js";
import type { Parameters } from "./parameters.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";

const enemySide = side("ENEMY");

function reflection(id: string, scale: number): ReceivingHook {
    return {
        id,
        priority: 0,
        invoke(battle, context, pending) {
            if (context.type !== "DAMAGE" || context.request.nature === "LOSS") {
                return { state: battle, value: pending };
            }

            const host = context.request.target.get(battle);
            const source = context.request.source?.get(battle);
            if (
                host?.lifecycle !== "ACTIVE" ||
                source?.lifecycle !== "ACTIVE" ||
                !vitality.hasVitality(source) ||
                !vitality.isAlive(source) ||
                !enemySide(source)
            ) {
                return { state: battle, value: pending };
            }

            const request = damage.createRequest({
                attackHit: null,
                source: context.request.target,
                target: ref(source),
                applyWay: "NONE",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: vitality.resolveDefense(battle, host),
                        multiplier: scale,
                    },
                },
            });
            // DamageViaAttr preserves the source identity but omits source calculation modifiers.
            const formulated = damage.formula(battle, request, request.source, {
                exclude: [[damage.sourceFormula, null]],
            });

            return {
                state: damage.apply(damage.output(formulated)).state,
                value: pending,
            };
        },
    };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Bubble> {
    const { id, sp, cost, durationTicks, defense } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };
    const { reflect } = skill;

    const start = compose(
        bonus,
        targetable.setTauntContribution({
            id,
            group: null,
            value: [modifier({ addition: reflect.taunt })],
        }),
        setHook(receiving, reflection(id, reflect.scale)),
    );
    const end = compose(clear, targetable.removeTauntContribution(id), removeHook(receiving, id));

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart(state, host, self) {
                state = update(state, host, start);

                return install(state, host, disarm, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (state, host) => update(state, host, end),
        },
    };
}
