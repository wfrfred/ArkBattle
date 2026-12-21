import type { State } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasElemental,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { setHook, removeHook, update, type Unit } from "../../../../../core/unit/index.js";
import { createRelease } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { contactAura } from "../../../../common/aura.js";
import { healDirectly, type receive } from "../healing.js";
import { orderedTargets } from "../targeting.js";
import { nearby, eligible } from "./field.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

const poolId = "eyjafjalla-the-hvit-aska/shield-pool";

type Pool = effects.Effect<
    { readonly remaining: number; readonly field: Ref<effects.Effect> | null },
    Eyjafjalla
>;

function isPool(effect: effects.Effect): effect is Pool {
    return effect.definition.id === poolId;
}

function protection(pool: Ref<Pool>): effects.Definition<object, Unit & Elemental> {
    return {
        id: "eyjafjalla-the-hvit-aska/shared-shield",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(ep.beforeReceive, {
                    id: `@effect/${self.id}/shield`,
                    priority: -2000,
                    invoke(state, _context, pending) {
                        const current = pool.get(state);
                        if (
                            current?.lifecycle !== "ACTIVE" ||
                            pending.type !== "NORMAL" ||
                            pending.amount <= 0 ||
                            current.state.remaining <= 0
                        ) {
                            return { state, value: pending };
                        }

                        const absorbed = Math.min(current.state.remaining, pending.amount);

                        return {
                            state: effects.setState(state, pool, {
                                ...current.state,
                                remaining: current.state.remaining - absorbed,
                            }),
                            value: { ...pending, amount: pending.amount - absorbed },
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(ep.beforeReceive, `@effect/${self.id}/shield`),
            ),
    };
}

function shield(battle: State, host: Ref<Eyjafjalla>, skill: Skill, attack: number) {
    const expiration = { type: "DEADLINE" as const, tick: battle.tick + skill.durationTicks };
    const remaining = attack * skill.shieldScale;
    const old = effects
        .forHost(battle, host)
        .filter(isPool)
        .find((e) => e.lifecycle !== "ENDING");
    if (old) {
        battle = effects.setState(battle, ref(old), { ...old.state, remaining });

        return effects.setExpiration(battle, ref(old), expiration);
    }

    const pool: effects.Definition<Pool["state"], Eyjafjalla> = {
        id: poolId,
        group: null,
        initialize: () => ({ remaining, field: null }),
        onEnable(battle, self) {
            const identity = ref(self);
            const aura = contactAura(
                "eyjafjalla-the-hvit-aska/shield-field",
                protection(identity),
                nearby,
                (state, source, target): target is Unit & Elemental =>
                    eligible(state, source, target) && hasElemental(target),
            );
            const result = effects.install(battle, self.ref.host, aura, {
                source: self.ref.host,
                scopes: [identity],
                resistable: false,
                durable: false,
                enabled: true,
                expiration: { type: "INFINITE" },
            });
            const current = identity.get(result.state);
            if (current?.lifecycle !== "ACTIVE") {
                return result.value === null
                    ? result.state
                    : effects.remove(result.state, result.value);
            }

            return effects.setState(result.state, identity, {
                ...current.state,
                field: result.value,
            });
        },
        onDisable(battle, self) {
            return self.state.field === null ? battle : effects.remove(battle, self.state.field);
        },
    };

    return effects.install(battle, host, pool, {
        source: host,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration,
    }).state;
}

export function createS2(skill: Skill, ratio: number, direct: typeof receive) {
    const cast = createRelease<object, { readonly activation: skills.ActivationRef }, Eyjafjalla>({
        id: "eyjafjalla-the-hvit-aska/cloud-cover",
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "NONE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              hitType: null,
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 30,
                                  triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                              },
                              data: { activation: ref(active) },
                          }
                        : null,
            };
        },
        output(battle, host, self) {
            const unit = host.get(battle)!;
            const recipients = orderedTargets(battle, unit, resolveRange(unit), false);
            battle = shield(battle, host, skill, resolveAttack(battle, unit));

            for (const target of recipients) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    actions.ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = healDirectly(
                    battle,
                    host,
                    ref(self),
                    target,
                    {
                        attack: resolveAttack(battle, source),
                        scale: 1,
                        ratio,
                    },
                    direct,
                );
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, object, Eyjafjalla> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd: (battle, host, active) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                ),
        },
    };

    return { skill: definition, cast };
}
