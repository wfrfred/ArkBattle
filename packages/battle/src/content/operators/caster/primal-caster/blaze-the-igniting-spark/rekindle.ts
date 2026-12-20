import type { State } from "../../../../../core/battle/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as control from "../../../../../core/effects/abnormal/index.js";
import {
    barrier,
    healFree,
    invincible,
    isUndead,
    undead,
} from "../../../../../core/effects/protection/index.js";
import { allyUntargetable } from "../../../../../core/effects/visibility.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { dealWithInjury } from "../trait.js";
import type { Parameters } from "./parameters.js";

type Talent = NonNullable<Parameters["rekindle"]>;

type Host = Unit &
    vitality.Vitality &
    Offense &
    Sided &
    Blocker &
    Targetable &
    actions.ActionCapability &
    skills.SkillCapability;

const id = "blaze2/rekindle";
const enterTicks = 30;
const returnTicks = 24;

interface Recovery {
    readonly enteredAt: number;
    readonly restoredAt: number | null;
}

type Form = effects.Effect<Recovery, Host>;

export function rebornMode(battle: State, self: Unit) {
    const form = effects.forHost(battle, ref(self)).find((e): e is Form => e.definition.id === id);

    return form?.lifecycle === "ACTIVE" && battle.tick >= form.state.enteredAt + enterTicks
        ? "Reborn"
        : null;
}

function protect(battle: State, self: Form, ticks: number) {
    for (const definition of [undead, invincible]) {
        battle = effects.install<object, Host>(battle, self.ref.host, definition, {
            source: self.ref.host,
            scopes: [ref(self)],
            expiration: { type: "DEADLINE", tick: battle.tick + ticks },
            enabled: true,
            durable: true,
            resistable: false,
        }).state;
    }

    return battle;
}

function restore(battle: State, form: Ref<Form>, talent: Talent) {
    const self = form.get(battle);
    const unit = form.host.get(battle);
    if (
        self?.lifecycle !== "ACTIVE" ||
        self.state.restoredAt !== null ||
        unit?.lifecycle !== "ACTIVE" ||
        vitality.hpRatio(unit) < 1
    ) {
        return battle;
    }

    battle = effects.setState(battle, form, { ...self.state, restoredAt: battle.tick });
    battle = protect(battle, self, returnTicks);

    if (talent.inverse) {
        battle = skills.modify(battle, form.host, talent.inverse.sp, false).state;
    }

    const source = form.host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || form.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const targets = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.7 }]),
        )
        .map(ref)
        .toArray();

    for (const target of targets) {
        battle = effects.install(battle, target, control.stun, {
            source: form.host,
            scopes: [],
            expiration: effects.duration(talent.stunTicks),
            enabled: true,
            durable: false,
            resistable: true,
        }).state;
    }

    return battle;
}

function counter(self: Form, inverse: NonNullable<Talent["inverse"]>): decrease.ReceivingHook {
    return {
        id: `@effect/${self.id}/inverse`,
        priority: 0,
        invoke(battle, context, pending) {
            const form = ref(self);
            const current = form.get(battle);
            const host = form.host.get(battle);
            const enemy = context.request.source?.get(battle);
            if (
                context.type === "DAMAGE" &&
                context.request.nature === "DAMAGE" &&
                current?.lifecycle === "ACTIVE" &&
                current.state.restoredAt === null &&
                battle.tick >= current.state.enteredAt + enterTicks &&
                host?.lifecycle === "ACTIVE" &&
                enemy &&
                side("ENEMY")(enemy) &&
                vitality.living(enemy)
            ) {
                const request = damage.createRequest({
                    source: form.host,
                    target: ref(enemy),
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, host), multiplier: inverse.scale },
                    },
                });
                battle = dealWithInjury(battle, request, "BURN", inverse.epRatio).state;
            }

            return { state: battle, value: pending };
        },
    };
}

function formDefinition(talent: Talent): effects.Definition<Recovery, Host> {
    const shield = barrier(talent.barrier, true, 0, ["PHYSICAL", "ARTS", "TRUE"]);
    const protections: readonly effects.Definition<object, Host>[] = [
        control.stunAnti,
        control.frozenAnti,
        control.unableToActAnti,
        control.stunImmunity,
        control.frozenImmunity,
        control.unableToActImmunity,
        control.sleepImmunity,
        control.forceDisarm,
        control.silence,
        allyUntargetable,
        healFree,
    ];

    return {
        id,
        group: null,
        initialize: (battle) => ({ enteredAt: battle.tick, restoredAt: null }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const form = ref(self);
            battle = protect(battle, self, 9);
            battle = effects.clear(battle, host);
            const active = host.get(battle)?.skill.activation;
            if (active) {
                battle = skills.cancel(battle, ref(active), "MODE_CHANGED");
            }

            battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

            if (form.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const initial: effects.Initial = {
                source: host,
                scopes: [form],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            };
            battle = update(
                battle,
                host,
                compose(
                    blocker.setCapacityContribution({ id, group: null, value: [{ type: "ZERO" }] }),
                    vitality.setContribution("recoveryRatio", {
                        id,
                        group: null,
                        value: [modifier({ addition: talent.recovery })],
                    }),
                    setHook(healing.targetApplied, {
                        id: `@effect/${self.id}/full`,
                        priority: 0,
                        invoke: (battle) => ({
                            state: restore(battle, form, talent),
                            value: undefined,
                        }),
                    }),
                ),
            );

            // The native inverse listener precedes absorption even for a fully blocked hit.
            if (talent.inverse) {
                battle = update(
                    battle,
                    host,
                    setHook(decrease.receiving, counter(self, talent.inverse)),
                );
            }

            battle = effects.install(battle, host, shield, initial).state;

            for (const definition of protections) {
                if (form.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, host, definition, initial).state;
            }

            return battle;
        },
        onTick(battle, self) {
            if (self.state.restoredAt === null) {
                return restore(battle, ref(self), talent);
            }

            return battle.tick >= self.state.restoredAt + returnTicks
                ? effects.remove(battle, ref(self))
                : battle;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    blocker.removeCapacityContribution(id),
                    vitality.removeContribution("recoveryRatio", id),
                    removeHook(healing.targetApplied, `@effect/${self.id}/full`),
                    removeHook(decrease.receiving, `@effect/${self.id}/inverse`),
                ),
            ),
    };
}

export function rekindle(talent: Parameters["rekindle"]) {
    if (!talent) {
        return Hooks.empty();
    }

    const form = formDefinition(talent);

    return Hooks.empty().set(vitality.lossCommitting, {
        id,
        priority: 0,
        invoke(battle, { request, received }, pending) {
            const unit = request.target.get(battle);
            if (
                pending.hp > 0 ||
                unit?.lifecycle !== "ACTIVE" ||
                isUndead(battle, request.target) ||
                effects.forHost(battle, request.target).some((e) => e.definition === form) ||
                !blocker.hasBlocker(unit) ||
                !hasSide(unit) ||
                !hasOffense(unit) ||
                !hasTargetable(unit) ||
                !actions.hasAction(unit) ||
                !skills.hasSkill(unit)
            ) {
                return { state: battle, value: pending };
            }

            const host = ref(unit);
            // Interrupt the skill only once this particular loss has been published.
            battle = update(
                battle,
                host,
                setHook(vitality.lossCommitted, {
                    id,
                    priority: 0,
                    accepts: (_battle, context) =>
                        context.request === request && context.received === received,
                    invoke(battle) {
                        battle = update(battle, host, removeHook(vitality.lossCommitted, id));

                        return {
                            state: effects.install(battle, host, form, {
                                source: host,
                                scopes: [],
                                expiration: { type: "INFINITE" },
                                enabled: true,
                                durable: true,
                                resistable: false,
                            }).state,
                            value: undefined,
                        };
                    },
                }),
            );

            return { state: battle, value: { hp: 1, minusHp: 0 } };
        },
    });
}
