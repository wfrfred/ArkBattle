import { inCategories } from "../../../../../core/battle/targeting/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace as replaceCard } from "../../../../../core/battle/deployment/deck/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    deploymentOf,
    side,
    hasTagsDefinition,
} from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import { originCost } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const allySide = side("ALLY");

const inDefaultCategory = inCategories(["DEFAULT"]);

const auraId = "gravel/small-support";

function aura({ defense, maxCost }: NonNullable<Parameters["aura"]>) {
    const contribution = [modifier({ multiplier: defense })];

    function eligible(
        state: BattleState,
        source: units.Unit,
        target: units.Unit,
    ): target is units.Unit & vitality.Vitality {
        if (!(
            source.lifecycle === "ACTIVE" &&
            target.lifecycle === "ACTIVE" &&
            isPresent(target) &&
            vitality.hasVitality(target) &&
            vitality.isAlive(target) &&
            allySide(target) &&
            inDefaultCategory(target) &&
            allowsRestrictions(state, source)(target)
        )) {
            return false;
        }

        const cost = originCost(state, target);

        return cost !== null && cost <= maxCost;
    }

    const child = {
        id: "gravel/defense-aura",
        group: { id: "gravel_t_1[aura]", type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: contribution,
                }),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    } satisfies Definition<object, units.Unit & vitality.Vitality>;

    return entryAura(auraId, child, eligible);
}

function kazimierz(card: cards.Card): boolean {
    const definition = card.unitDefinition;

    return hasTagsDefinition(definition) && definition.tags.groups.includes("kazimierz");
}

function shortenRedeployment(battle: BattleState, self: units.Unit, ticks: number): BattleState {
    const deployment = deploymentOf(self);
    if (deployment === null) {
        return battle;
    }

    for (const card of cards.all(battle, deployment)) {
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
                        durable: false,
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
            invoke: (battle, self) => ({
                state: shortenRedeployment(battle, self, ticks),
                value: undefined,
            }),
        });
    }

    return hooks;
}
