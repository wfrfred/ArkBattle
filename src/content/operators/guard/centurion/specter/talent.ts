import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { blocker, blockable } from "../../../../../core/unit/capability/blocking/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update } from "../../../../../core/unit/index.js";
import { abyssalAura } from "./effect.js";
import type { Parameters } from "./parameters.js";

export function createHooks({
    maxHpBonus,
    recoveryRatio,
    blockedAttackScale,
    abyssalDamageScale,
}: Parameters) {
    let hooks = Hooks.empty();
    if (maxHpBonus !== 0 || recoveryRatio !== 0) {
        const bonus = compose(
            vitality.setMaxHpContribution({
                id: "specter/regeneration",
                group: null,
                value: [modifier({ multiplier: maxHpBonus })],
            }),
            vitality.setContribution("recoveryRatio", {
                id: "specter/regeneration",
                group: null,
                value: [modifier({ addition: recoveryRatio })],
            }),
        );
        hooks = hooks.set(entered, {
            id: "specter/regeneration",
            priority: 0,
            invoke: (battle, self) => ({
                state: vitality.hasVitality(self) ? update(battle, ref(self), bonus) : battle,
                value: undefined,
            }),
        });
    }
    if (abyssalDamageScale !== 1) {
        const aura = abyssalAura(abyssalDamageScale);
        hooks = hooks.set(entered, {
            id: "specter/abyssal-experience",
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);

                return {
                    state: install(battle, host, aura, {
                        source: host,
                        scopes: [],
                        resistable: false,
                        expiration: { type: "INFINITE" },
                        enabled: true,
                    }).state,
                    value: undefined,
                };
            },
        });
    }
    if (blockedAttackScale !== 1) {
        hooks = hooks.set(damage.sourceFormula, {
            id: "specter/blocked-attack",
            priority: 0,
            accepts(state, { request }) {
                const target = request.target.get(state);

                return (
                    request.nature !== "LOSS" &&
                    target !== undefined &&
                    ((blocker.hasBlocker(target) && target.blocker.relations.length > 0) ||
                        (blockable.hasBlockable(target) && target.blockable.relation !== null))
                );
            },
            invoke: (state, _context, value) => ({
                state,
                value: {
                    ...value,
                    attack: {
                        ...value.attack,
                        multiplier: value.attack.multiplier * blockedAttackScale,
                    },
                },
            }),
        });
    }

    return hooks;
}
