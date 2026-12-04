import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace as replaceCard } from "../../../../../core/battle/deployment/deck/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { defenseAura } from "../../../common/defense-aura.js";
import { resolveBaseDeploymentCost } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const auraId = "gravel/small-support";

function aura({ defense, maxCost }: NonNullable<Parameters["aura"]>) {
    const contribution = [modifier({ multiplier: defense })];

    function eligible(
        state: BattleState,
        source: units.Unit,
        target: units.Unit & vitality.Vitality,
    ): boolean {
        return (
            source.lifecycle === "ACTIVE" &&
            target.lifecycle === "ACTIVE" &&
            isPresent(target) &&
            vitality.isAlive(target) &&
            hasClassification(target) &&
            target.definition.classification.side === "ALLY" &&
            hasTargetable(target) &&
            target.targetable.category === "DEFAULT" &&
            allowsRestrictions(state, source)(target) &&
            resolveBaseDeploymentCost(state, target) <= maxCost
        );
    }

    return defenseAura(
        auraId,
        "gravel_t_1[aura]",
        { id: "gravel_t_1[aura]", type: "DEFAULT", priority: -1 },
        contribution,
        eligible,
    );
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
    for (const card of cards.all(battle)) {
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
    let hooks = Hooks.empty();
    if (parameters.aura !== null) {
        const effect = aura(parameters.aura);
        hooks = hooks.set(units.entered, {
            id: "gravel/deployment",
            priority: 0,
            invoke(battle, self) {
                const host = units.ref(self);

                return {
                    state: install(battle, host, effect, {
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
    if (parameters.redeployReduction !== 0) {
        const ticks = parameters.redeployReduction;
        hooks = hooks.set(units.entered, {
            id: "gravel/vassal",
            priority: 0,
            invoke: (battle) => ({ state: shortenRedeployment(battle, ticks), value: undefined }),
        });
    }

    return hooks;
}
