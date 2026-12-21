import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import type { Parameters, Phase } from "./parameters.js";

type Host = Unit & actions.ActionCapability & offense.Offense & vitality.Vitality;

export function phase(battle: BattleState, host: Ref<Unit>): Phase {
    if (hasEffectiveEffect(battle, host, { id: "quintus/G2" })) {
        return "G2";
    }

    return hasEffectiveEffect(battle, host, { id: "quintus/G1" }) ? "G1" : "Default";
}

function onLoss(self: effects.Effect<object, Host>, threshold: number): vitality.LossCommittedHook {
    return {
        id: `@effect/${self.id}/grow`,
        priority: 0,
        invoke(state, { application }) {
            const owner = self.ref.host.get(state);
            if (owner && vitality.living(owner) && application.hpLoss > 0) {
                const max = vitality.resolveMaxHp(owner.definition.vitality, owner.vitality);
                if ((max - owner.vitality.health.hp) / max > threshold) {
                    state = effects.remove(state, ref(self), "GROWN");
                }
            }

            return { state, value: undefined };
        },
    };
}

export function growth({ phases }: Parameters) {
    function stage(name: Phase): effects.Definition<object, Host> {
        const { attackBonus, growth, skills } = phases[name];

        return {
            id: `quintus/${name}`,
            group: null,
            initialize: () => ({}),
            onInstall(battle, self) {
                const owner = self.ref.host.get(battle)!;

                for (const { id, initialTicks } of skills) {
                    battle = actions.setCooldown(battle, ref(owner.action.actions.get(id)!), {
                        periodTicks: initialTicks,
                        readyAtTick: battle.tick + initialTicks,
                    });
                }

                return battle;
            },
            onEnable(battle, self) {
                const host = self.ref.host;
                if (attackBonus !== 0) {
                    battle = update(
                        battle,
                        host,
                        offense.setAttackContribution({
                            id: `@effect/${self.id}/attack`,
                            group: null,
                            value: [modifier({ multiplier: attackBonus })],
                        }),
                    );
                }

                return growth
                    ? update(
                          battle,
                          host,
                          setHook(vitality.lossCommitted, onLoss(self, growth.lossRatio)),
                      )
                    : battle;
            },
            onDisable(battle, self) {
                const host = self.ref.host;
                if (growth) {
                    battle = update(
                        battle,
                        host,
                        removeHook(vitality.lossCommitted, `@effect/${self.id}/grow`),
                    );
                }

                return attackBonus === 0
                    ? battle
                    : update(
                          battle,
                          host,
                          offense.removeAttackContribution(`@effect/${self.id}/attack`),
                      );
            },
            onEnd(battle, self, reason) {
                if (!growth || (reason !== "EXPIRED" && reason !== "GROWN")) {
                    return battle;
                }

                const host = self.ref.host;
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
                const owner = host.get(battle);

                return owner && vitality.living(owner) ? enter(battle, host, growth.next) : battle;
            },
        };
    }

    const stages = { Default: stage("Default"), G1: stage("G1"), G2: stage("G2") };

    function enter(battle: BattleState, host: Ref<Host>, name: Phase) {
        const { growth } = phases[name];

        return effects.install(battle, host, stages[name], {
            source: host,
            scopes: [],
            expiration: growth
                ? { type: "DEADLINE", tick: battle.tick + growth.ticks }
                : { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        }).state;
    }

    return Hooks.empty().set(entered, {
        id: "quintus/growth",
        priority: 0,
        invoke(battle, self) {
            if (actions.hasAction(self) && offense.hasOffense(self) && vitality.hasVitality(self)) {
                battle = enter(battle, ref(self), "Default");
            }

            return { state: battle, value: undefined };
        },
    });
}
