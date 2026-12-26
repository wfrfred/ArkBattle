import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { hasDeployable } from "../../../../../../core/unit/capability/deployable/index.js";
import { entered, ref, removing } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import type { TypewriterProgram } from "../unit.js";
import { create } from "./unit.js";

const discount = "typewriter/punch-line-redeploy";

function card(
    owner: Owner,
    { typewriter: { attributes }, skill }: Parameters,
): cards.Definition<object, "UNIQUE"> {
    const hooks =
        skill.type === "S2"
            ? Hooks.empty().set(cards.beforeDeploy, {
                  id: discount,
                  priority: 0,
                  invoke: (battle, request, value) => ({
                      state: replace(
                          battle,
                          cards.supply.removeRedeployTimeContribution(
                              request.card.get(battle)!,
                              discount,
                          ),
                      ),
                      value,
                  }),
              })
            : Hooks.empty();

    return {
        policy: "UNIQUE",
        slot: 0,
        dp: { parameters: cards.dp.create({ cost: attributes.cost }), increase: false },
        supply: {
            stock: 1,
            consumption: 1,
            stockLimit: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(attributes.redeployTime),
        },
        selectionRestrictions: [requireActiveOwner(owner)],
        deployment: cards.standardDeployment,
        acceptsUnitPlacement(battle, { tilePosition, direction }) {
            const tile = getTile(battle.battlefield.map, tilePosition)?.state;

            return (
                direction !== null &&
                (tile?.placement === "RANGED" || tile?.placement === "ALL") &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        initialize: (battle) => ({ state: battle, value: {} }),
        hooks,
    };
}

function redeploy(scale: number) {
    return Hooks.empty().set(removing, {
        id: discount,
        priority: 0,
        invoke(battle, { unit }) {
            const current = hasDeployable(unit) ? unit.deployable.card?.get(battle) : undefined;
            if (current) {
                battle = replace(
                    battle,
                    cards.supply.setRedeployTimeContribution(current, {
                        id: discount,
                        group: null,
                        value: [modifier({ finalScaler: scale })],
                    }),
                );
            }

            return { state: battle, value: undefined };
        },
    });
}

export function supply(parameters: Parameters, program: TypewriterProgram) {
    const { skill, typewriter } = parameters;
    const recycling = skill.type === "S2" ? redeploy(skill.token.redeploy) : Hooks.empty();

    return Hooks.empty().set(entered, {
        id: "pozemka/typewriter",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment === null) {
                return { state: battle, value: undefined };
            }

            if (
                cards
                    .all(battle, deployment)
                    .some(
                        ({ unitDefinition: d }) =>
                            d.id === tokenId &&
                            "typewriterOwner" in d &&
                            d.typewriterOwner === owner.reference,
                    )
            ) {
                return { state: battle, value: undefined };
            }

            const unit = create(owner, typewriter, program);
            const result = cards.initialize(battle, deployment, {
                definition: card(owner, parameters),
                unitDefinition: { ...unit, hooks: unit.hooks.merge(recycling) },
            });

            return { state: cards.add(result.state, result.value), value: undefined };
        },
    });
}
