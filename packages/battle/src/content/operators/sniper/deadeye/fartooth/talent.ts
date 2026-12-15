import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import {
    hasTargetable,
    setTauntContribution,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { compose, entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & offense.Offense & actions.ActionCapability;

export function focusHooks(focus: Parameters["focus"]) {
    if (focus === null) {
        return Hooks.empty();
    }

    const id = "fartooth/focus";
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: focus.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: focus.speed })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
    );
    const delay: effects.Definition<object, Host> = {
        id: "fartooth/focus-delay",
        group: { id: "fartooth/focus-delay", type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (battle, self) => update(battle, self.ref.host, clear),
        onDisable: (battle, self) => update(battle, self.ref.host, bonus),
    };

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (offense.hasOffense(self) && actions.hasAction(self)) {
                    battle = update(battle, ref(self), bonus);
                }

                return { state: battle, value: undefined };
            },
        })
        .set(damage.targetApplied, {
            id,
            priority: 0,
            invoke(battle, { request, received }) {
                const self = request.target.get(battle);
                if (
                    request.nature !== "LOSS" &&
                    received.amount > 0 &&
                    self?.lifecycle === "ACTIVE" &&
                    offense.hasOffense(self) &&
                    actions.hasAction(self)
                ) {
                    battle = effects.install(battle, ref(self), delay, {
                        source: request.target,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: true,
                        expiration: { type: "DEADLINE", tick: battle.tick + focus.delayTicks },
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        });
}

export function breathHooks(breath: Parameters["breath"]) {
    if (breath === null) {
        return Hooks.empty();
    }

    const id = "fartooth/hold-breath";
    const taunt = [modifier({ addition: breath.taunt })];
    const change = setTauntContribution({
        id,
        group: null,
        value: (_battle, self) =>
            hasSkill(self) && self.skill.activation?.lifecycle === "ACTIVE" ? taunt : [],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: hasTargetable(self) ? update(battle, ref(self), change) : battle,
            value: undefined,
        }),
    });
}
