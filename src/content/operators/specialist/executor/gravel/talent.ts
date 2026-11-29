import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace as replaceCard } from "../../../../../core/battle/deployment/deck/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    all,
    forHost,
    install,
    ref as effectRef,
    remove,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { resolveBaseDeploymentCost } from "../../../operator.js";
import type { Parameters } from "./parameters.js";

const auraId = "gravel/small-support";

function aura({
    defense,
    maxCost,
}: NonNullable<Parameters["aura"]>): Definition<object, units.Unit> {
    const contribution = [modifier({ multiplier: defense })];

    function eligible(
        state: BattleState,
        source: units.Unit,
        target: units.Unit,
    ): target is units.Unit & vitality.Vitality {
        return (
            source.lifecycle === "ACTIVE" &&
            target.lifecycle === "ACTIVE" &&
            isPresent(target) &&
            vitality.hasVitality(target) &&
            vitality.isAlive(target) &&
            hasClassification(target) &&
            target.definition.classification.side === "ALLY" &&
            hasTargetable(target) &&
            target.targetable.category === "DEFAULT" &&
            allowsRestrictions(state, source)(target) &&
            resolveBaseDeploymentCost(state, target) <= maxCost
        );
    }

    const defenseBuff: Definition<object, units.Unit & vitality.Vitality> = {
        id: "gravel_t_1[aura]",
        group: { id: "gravel_t_1[aura]", type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value(state, target) {
                        const source = self.source?.get(state);

                        return source !== undefined && eligible(state, source, target)
                            ? contribution
                            : [];
                    },
                }),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };

    function refresh(
        battle: BattleState,
        self: Effect<object, units.Unit>,
        candidate: units.Unit,
    ): BattleState {
        const host = self.ref.host;
        const source = host.get(battle);
        const targetRef = units.ref(candidate);
        const target = targetRef.get(battle);
        if (
            source === undefined ||
            target === undefined ||
            effectRef(self).get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        const existing = forHost(battle, targetRef).find(
            (effect) =>
                effect.definition === defenseBuff &&
                effect.source === host &&
                effect.lifecycle !== "ENDING",
        );

        if (eligible(battle, source, target)) {
            return existing === undefined
                ? install(battle, units.ref(target), defenseBuff, {
                      source: host,
                      scopes: [effectRef(self)],
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state
                : battle;
        }

        return existing === undefined ? battle : remove(battle, effectRef(existing));
    }

    function refreshAll(battle: BattleState, self: Effect<object, units.Unit>): BattleState {
        for (const target of units.all(battle)) {
            battle = refresh(battle, self, target);
        }

        return battle;
    }

    return {
        id: auraId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `${auraId}/${self.id}`;
            battle = observers.setHook(battle, observers.entered, {
                id,
                priority: 0,
                invoke: (state, target) => ({
                    state: refresh(state, self, target),
                    value: undefined,
                }),
            });

            return refreshAll(battle, self);
        },
        onTick: refreshAll,
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `${auraId}/${self.id}`);

            for (const child of all(battle).filter(
                (effect) => effect.definition === defenseBuff && effect.source === self.ref.host,
            )) {
                battle = remove(battle, effectRef(child));
            }

            return battle;
        },
    };
}

function kazimierz(card: cards.Card): boolean {
    const definition = card.unitDefinition;
    if (!("classification" in definition)) {
        return false;
    }

    const classification = definition.classification;

    return (
        typeof classification === "object" &&
        classification !== null &&
        "type" in classification &&
        classification.type === "OPERATOR" &&
        "groupTags" in classification &&
        Array.isArray(classification.groupTags) &&
        classification.groupTags.includes("kazimierz")
    );
}

function shortenRedeployment(battle: BattleState, ticks: number): BattleState {
    if (ticks === 0) {
        return battle;
    }

    for (const candidate of cards.all(battle)) {
        const card = cards.ref(candidate).get(battle)!;
        if (
            card.policy === "UNIQUE" &&
            card.units.length === 0 &&
            card.supply.cooldown > 0 &&
            kazimierz(card)
        ) {
            battle = replaceCard(battle, cards.supply.reduceCooldown(card, ticks));
        }
    }

    return battle;
}

export function hooks(parameters: Parameters): Hooks {
    if (parameters.aura === null && parameters.redeployReduction === 0) {
        return Hooks.empty();
    }

    const effect = parameters.aura === null ? null : aura(parameters.aura);

    return Hooks.empty().set(units.entered, {
        id: "gravel/deployment",
        priority: 0,
        invoke(battle, self) {
            const host = units.ref(self);
            if (effect !== null) {
                battle = install(battle, host, effect, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            return {
                state: shortenRedeployment(battle, parameters.redeployReduction),
                value: undefined,
            };
        },
    });
}
