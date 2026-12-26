import { cardForUnit, dp } from "../../../../../core/battle/deployment/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import * as effects from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    belongsTo,
    deploymentOf,
    groupTag,
    hasProfession,
    side,
} from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";

function eligible(target: Unit): target is Unit & Vitality {
    return (
        living(target) &&
        isPresent(target) &&
        side("ALLY")(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        groupTag("kazimierz")(target) &&
        hasProfession(target) &&
        target.definition.profession.base !== "TOKEN" &&
        target.definition.profession.base !== "TRAP"
    );
}

export function teamDodgeHooks(probability: number): Hooks {
    const id = "flametail/team-dodge";
    const aura = entryAura(
        "flametail/team-aura",
        {
            ...dodge(probability, ["PHYSICAL"]),
            group: { id, type: "DEFAULT", priority: probability },
        },
        (_battle, _source, target): target is Unit & Vitality => eligible(target),
    );

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), aura, {
                source: ref(self),
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
            value: undefined,
        }),
    });
}

export function refundHooks(amount: number): Hooks {
    const id = "flametail/deployment-refund";
    const marker: effects.Definition<object, Unit> = {
        id,
        group: { id, type: "DEFAULT", priority: amount },
        initialize: () => ({}),
    };
    const provider: effects.Definition<object, Unit> = {
        id: "flametail/refund-provider",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const source = self.ref.host;
            const deployment = deploymentOf(source.get(battle)!);
            if (!deployment) {
                return battle;
            }

            const scope = ref(self);
            battle = observers.setHook(battle, observers.entered, {
                id: `@effect/${self.id}/refund-mark`,
                priority: 1,
                invoke(battle, target) {
                    const recipient = ref(target);
                    if (
                        recipient !== source &&
                        source.get(battle)?.lifecycle === "ACTIVE" &&
                        belongsTo(target, deployment) &&
                        eligible(target) &&
                        cardForUnit(battle, recipient) !== null
                    ) {
                        battle = effects.install(battle, recipient, marker, {
                            source,
                            scopes: [scope],
                            expiration: effects.duration(90),
                            enabled: true,
                            resistable: false,
                            durable: false,
                        }).state;
                    }

                    return { state: battle, value: undefined };
                },
            });

            return observers.setHook(battle, observers.entered, {
                id: `@effect/${self.id}/refund-consume`,
                priority: -1,
                invoke(battle, target) {
                    const recipient = ref(target);
                    const winner = effects
                        .forHost(battle, recipient)
                        .find(
                            (effect) =>
                                effect.definition === marker &&
                                effect.source === source &&
                                effect.lifecycle === "ACTIVE",
                        );
                    if (winner !== undefined) {
                        battle = effects.removeMatching(
                            battle,
                            recipient,
                            (effect) => effect.definition.group?.id === id,
                            "DEPLETED",
                        );
                        battle = dp.modify(battle, deployment, amount);
                    }

                    return { state: battle, value: undefined };
                },
            });
        },
        onDisable(battle, self) {
            battle = observers.removeHook(
                battle,
                observers.entered,
                `@effect/${self.id}/refund-mark`,
            );

            return observers.removeHook(
                battle,
                observers.entered,
                `@effect/${self.id}/refund-consume`,
            );
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), provider, {
                source: ref(self),
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
            value: undefined,
        }),
    });
}
