import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { settling } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { profession } from "../../../../../core/unit/capability/classification/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { hasHitCount } from "../../../../common/effects/hit-count.js";
import { createMaxHp } from "../../../../common/effects/steal.js";
import { candleMark, marked, passive, permanent } from "./effect.js";
import type { Parameters } from "./parameters.js";

type Extraction = NonNullable<Parameters["extraction"]>;

type Host = Unit & vitality.Vitality;

const trap = profession(["TRAP"], false);

export function nonBuffDamage(request: damage.Request) {
    return request.nature !== "LOSS" && request.attackType !== "BUFF";
}

function regeneration(ratio: number): effects.Definition<object, Host> {
    const id = "entelechia/regeneration";

    return {
        id,
        group: { type: "DEFAULT", id, priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoveryRatio", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: ratio })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoveryRatio", `@effect/${self.id}/recovery`),
            ),
    };
}

interface Bleeding {
    readonly installedAt: number;
    readonly timer: PeriodicTimer;
    readonly recovery: Ref<effects.Effect> | null;
}

function bleeding({
    power,
    intervalTicks,
    recoveryRatio,
}: Extraction): effects.Definition<Bleeding, Host> {
    const id = "entelechia/bleeding";
    const recovery = recoveryRatio === null ? null : regeneration(recoveryRatio);

    return {
        id,
        group: {
            id,
            type: "EXTEND",
            partition: (battle, source) =>
                source === null ? null : (cardForUnit(battle, source) ?? source),
        },
        initialize: (battle) => ({
            installedAt: battle.tick,
            timer: periodic(intervalTicks),
            recovery: null,
        }),
        onEnable(battle, self) {
            const source = self.source?.get(battle);
            if (
                recovery === null ||
                source?.lifecycle !== "ACTIVE" ||
                !vitality.hasVitality(source)
            ) {
                return battle;
            }

            const child = effects.install(battle, ref(source), recovery, {
                ...permanent,
                source: self.source,
                scopes: [ref(self)],
            });
            const current = ref(self).get(child.state);

            if (current?.lifecycle !== "ACTIVE") {
                return child.value === null
                    ? child.state
                    : effects.remove(child.state, child.value);
            }

            return effects.setState(child.state, ref(self), {
                ...current.state,
                recovery: child.value,
            });
        },
        onDisable(battle, self) {
            if (self.state.recovery === null) {
                return battle;
            }

            const child = self.state.recovery;
            battle = effects.setState(battle, ref(self), { ...self.state, recovery: null });

            return effects.remove(battle, child);
        },
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            battle = effects.setState(battle, ref(self), { ...self.state, timer });

            if (!triggered) {
                return battle;
            }

            const source = self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null;
            const request = damage.createRequest({
                source,
                killer: self.source,
                target: self.ref.host,
                attackHit: null,
                attackType: "BUFF",
                applyWay: "NONE",
                parameters: { type: "ARTS", attack: { power } },
            });

            const formula = damage.formula(battle, request, source, {
                exclude: [[damage.sourceFormula, null]],
            });

            return damage.apply(damage.output(formula)).state;
        },
    };
}

export function extraction(parameters: Extraction) {
    const dot = bleeding(parameters);
    const steal = createMaxHp("entelechia/stolen-hp", parameters.amount, parameters.limit);
    const applyDot = passive({
        id: "entelechia/inflict-bleeding",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(damage.sourceOutput, {
                    id: `@effect/${self.id}/bleeding`,
                    priority: 0,
                    invoke(battle, { request }, value) {
                        if (
                            !nonBuffDamage(request) ||
                            !vitality.canReceiveHp(battle, request.target)
                        ) {
                            return { state: battle, value };
                        }

                        return {
                            state: effects.install(battle, request.target, dot, {
                                ...permanent,
                                source: self.ref.host,
                                expiration: {
                                    type: "DEADLINE",
                                    tick: battle.tick + parameters.durationTicks,
                                },
                            }).state,
                            value,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceOutput, `@effect/${self.id}/bleeding`),
            ),
    });

    return applyDot.merge(
        passive({
            id: "entelechia/extraction",
            group: null,
            initialize: () => ({}),
            onEnable(battle, self) {
                return update(
                    battle,
                    self.ref.host,
                    setHook(settling, {
                        id: `@effect/${self.id}/steal`,
                        priority: 0,
                        invoke(battle, context, value) {
                            if (
                                context.type !== "DAMAGE" ||
                                value.type === "CANCELLED" ||
                                !nonBuffDamage(context.request)
                            ) {
                                return { state: battle, value };
                            }

                            const { target } = context.request;
                            const victim = target.get(battle);
                            if (
                                victim === undefined ||
                                !vitality.living(victim) ||
                                trap(victim) ||
                                hasHitCount(battle, target) ||
                                marked(battle, target, candleMark)
                            ) {
                                return { state: battle, value };
                            }

                            return { state: steal.apply(battle, self.ref.host, target, []), value };
                        },
                    }),
                );
            },
            onDisable: (battle, self) =>
                update(battle, self.ref.host, removeHook(settling, `@effect/${self.id}/steal`)),
        }),
    );
}
