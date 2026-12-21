import type { State as BattleState } from "../../../../core/battle/index.js";
import { damage, decrease } from "../../../../core/battle/resource/hp/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, silence } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { barrier } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { burstStarting } from "../../../../core/unit/capability/elemental/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    resolveMaxHp,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import { deal as elementalDamage } from "../../common/elemental-damage.js";
import type { Parameters, Shield } from "./parameters.js";
import { transfer, transferApplied } from "./transfer.js";

type Host = Unit & Vitality;

function initial(source: Ref<Unit>): effects.Initial {
    return {
        source,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
}

function retaliate(
    battle: BattleState,
    shield: Extract<Shield, { type: "ARTS" }>,
    { source, target }: damage.Request,
) {
    const spring = target.get(battle);
    const attacker = source?.get(battle);
    if (!spring || !hasOffense(spring) || !attacker || !hasVitality(attacker)) {
        return battle;
    }

    const power = resolveAttack(battle, spring);
    const hit = damage.deal(
        battle,
        damage.createRequest({
            source: null,
            target: ref(attacker),
            attackHit: null,
            attackType: "ADDITION",
            applyWay: "NONE",
            parameters: { type: "PHYSICAL", attack: { power, multiplier: shield.counter } },
        }),
    );

    return hit.value.type === "APPLIED"
        ? elementalDamage(hit.state, target, ref(attacker), "EROSION", power * shield.erosion)
        : hit.state;
}

function counter(shield: Extract<Shield, { type: "ARTS" }>) {
    return receivingEffect(
        "hunter-spring/counter",
        null,
        () => ({}),
        0,
        (state, _self, { basis, request }, pending) => {
            if (basis.type !== "PHYSICAL" || request.attackType !== "NORMAL") {
                return { state, value: pending };
            }

            return {
                state: retaliate(state, shield, request),
                value:
                    pending.type === "NORMAL"
                        ? { ...pending, amount: pending.amount * shield.scale }
                        : pending,
            };
        },
    );
}

export function protection({ shield, regenerateTicks }: Parameters) {
    const charged: effects.Definition<{ readonly remaining: number }, Host> = {
        id: "hunter-spring/shield",
        group: null,
        initialize: () => ({ remaining: shield.type === "COUNT" ? shield.charges : 1 }),
    };

    function active(battle: BattleState, host: Ref<Unit>) {
        const effect = effects
            .forHost(battle, host)
            .find((item) => item.definition === charged && item.lifecycle === "ACTIVE");

        return effect && effects.get(battle, ref(effect), charged);
    }

    const regenerate: effects.Definition<object, Host> = {
        id: "hunter-spring/regenerate",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            const owner = self.ref.host.get(battle);
            if (owner && skills.hasSkill(owner) && skills.hasSp(owner)) {
                battle = skills.modify(battle, ref(owner), -owner.skill.sp.value, true).state;
            }

            return grant(battle, self.ref.host);
        },
    };
    const cooldown =
        shield.type === "ARTS" ? regenerate : effects.composeEffect(regenerate, [silence]);

    function broken(battle: BattleState, host: Ref<Host>) {
        return effects.install(battle, host, cooldown, {
            ...initial(host),
            expiration: effects.duration(regenerateTicks),
        }).state;
    }

    function grant(battle: BattleState, host: Ref<Host>): BattleState {
        const owner = host.get(battle);
        if (owner?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (shield.type !== "ARTS") {
            return effects.install(battle, host, charged, initial(host)).state;
        }

        const amount = resolveMaxHp(owner.definition.vitality, owner.vitality) * shield.ratio;
        const arts = barrier(amount, true, 0, ["ARTS"]);

        const protection = effects.composeEffect(
            {
                ...arts,
                onEnd(state, self, reason) {
                    state = arts.onEnd!(state, self, reason);

                    return reason === "DEPLETED" ? broken(state, self.ref.host) : state;
                },
            },
            [counter(shield)],
        );

        return effects.install(battle, host, protection, initial(host)).state;
    }

    const hooks = Hooks.empty().set(entered, {
        id: "hunter-spring/shield",
        priority: 0,
        invoke(state, self) {
            const host = ref(self);
            state = effects.install(state, host, blockFree, initial(host)).state;

            return { state: hasVitality(self) ? grant(state, ref(self)) : state, value: undefined };
        },
    });

    if (shield.type === "ARTS") {
        return hooks.merge(transferApplied);
    }

    function deplete(battle: BattleState, self: effects.Effect<object, Host>) {
        return broken(effects.remove(battle, ref(self), "DEPLETED"), self.ref.host);
    }

    const receive = hooks.set(decrease.receiving, {
        id: "hunter-spring/receive",
        priority: 0,
        invoke(state, context, pending) {
            if (
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                pending.type === "CANCELLED"
            ) {
                return { state, value: pending };
            }

            const host = context.request.target;
            const current = active(state, host);
            if (current && shield.type === "COUNT") {
                const value = decrease.cancel(pending, "BLOCKED", context.forbidden);
                if (value.type === "CANCELLED") {
                    const remaining = current.state.remaining - 1;
                    state =
                        remaining === 0
                            ? deplete(state, current)
                            : effects.setState(state, ref(current), { remaining });

                    return { state, value };
                }
            }

            const value =
                current &&
                shield.type === "ELEMENTAL" &&
                pending.type === "NORMAL" &&
                (context.basis.type === "PHYSICAL" || context.basis.type === "ARTS")
                    ? { ...pending, amount: pending.amount * shield.scale }
                    : pending;

            return { state: transfer(state, host, value.amount), value };
        },
    });

    return shield.type === "COUNT"
        ? receive
        : receive.set(burstStarting, {
              id: "hunter-spring/elemental",
              priority: 0,
              invoke(state, { host }) {
                  const current = active(state, host);

                  return { state: current ? deplete(state, current) : state, value: undefined };
              },
          });
}
