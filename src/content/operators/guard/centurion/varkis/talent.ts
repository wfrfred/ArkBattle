import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as battleUnits from "../../../../../core/battle/unit-hook.js";
import { ref } from "../../../../../core/common/ref.js";
import { forHost, install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasClassification,
    hasGroupTag,
} from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { hasVitality, hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { shieldController } from "./shield.js";

const id = "varkis/minos-talent";

function aura(scale: number): Definition<object, units.Unit> {
    const child: Definition<object, units.Unit> = {
        id,
        group: { id, type: "DEFAULT", priority: scale },
        initialize: () => ({}),
        onInstall(battle, self) {
            return units.update(
                battle,
                self.ref.host,
                units.setHook(damage.sourceFormula, {
                    id: `${id}/${self.id}`,
                    priority: 0,
                    invoke(state, { request }, parameters) {
                        const owner = self.ref.host.get(state);
                        const target = request.target.get(state);
                        if (
                            ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                            owner === undefined ||
                            !hasVitality(owner) ||
                            target === undefined ||
                            hpRatio(target) > hpRatio(owner)
                        ) {
                            return { state, value: parameters };
                        }

                        return {
                            state,
                            value: {
                                ...parameters,
                                attack: {
                                    ...parameters.attack,
                                    multiplier: parameters.attack.multiplier * scale,
                                },
                            },
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.removeHook(damage.sourceFormula, `${id}/${self.id}`),
            ),
    };

    return {
        id: `${id}/aura`,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            function apply(state: BattleState, candidate: units.Unit) {
                const target = ref(candidate).get(state);
                if (
                    target?.lifecycle !== "ACTIVE" ||
                    !hasClassification(target) ||
                    !isPresent(target) ||
                    target.definition.classification.side !== "ALLY" ||
                    target.definition.classification.type !== "OPERATOR" ||
                    !hasGroupTag(target, "minos") ||
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    forHost(state, ref(target)).some(
                        (effect) => effect.definition === child && effect.source === self.ref.host,
                    )
                ) {
                    return state;
                }

                return install(state, ref(target), child, {
                    source: self.ref.host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            battle = battleUnits.setHook(battle, battleUnits.entered, {
                id: `${id}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({ state: apply(state, target), value: undefined }),
            });

            for (const unit of units.all(battle)) {
                battle = apply(battle, unit);
            }

            return battle;
        },
        onDisable: (battle, self) =>
            battleUnits.removeHook(battle, battleUnits.entered, `${id}/${self.id}`),
    };
}

export function createHooks(parameters: Parameters) {
    const talent = parameters.talentScale === 1 ? null : aura(parameters.talentScale);
    const shield = parameters.skill.type === "S2" ? shieldController(parameters.skill) : null;
    let hooks = Hooks.empty().set(units.entered, {
        id: "varkis/entered",
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);
            if (talent !== null) {
                battle = install(battle, host, talent, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }
            if (shield !== null && hasVitality(unit)) {
                battle = install(battle, ref(unit), shield, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
    const { protection } = parameters;
    if (protection !== null) {
        hooks = hooks.set(damage.beforeReceive, {
            id: "varkis/physical-resistance",
            priority: 0,
            accepts(state, { request, calculated }, pending) {
                const target = request.target.get(state);

                return (
                    pending.type === "NORMAL" &&
                    calculated.type === "PHYSICAL" &&
                    request.nature !== "LOSS" &&
                    target !== undefined &&
                    hpRatio(target) > protection.threshold
                );
            },
            invoke: (state, _context, pending) => ({
                state,
                value: { ...pending, amount: pending.amount * (1 - protection.reduction) },
            }),
        });
    }

    return hooks;
}
