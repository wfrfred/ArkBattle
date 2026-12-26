import { initialCard } from "../../../../../../core/battle/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { hasDeployable } from "../../../../../../core/unit/capability/deployable/index.js";
import { removing } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import { requireActiveOwner } from "../../../../common/summon-owner.js";
import type { Parameters } from "../parameters.js";
import type { TypewriterProgram } from "../unit.js";
import { create } from "./unit.js";

const discount = "typewriter/punch-line-redeploy";

function card({
    typewriter: { attributes },
    skill,
}: Parameters): cards.Definition<object, "UNIQUE"> {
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
        selectionRestrictions: [requireActiveOwner],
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

export function typewriterCard(parameters: Parameters, program: TypewriterProgram) {
    const { skill, typewriter } = parameters;
    const unit = create(typewriter, program);

    return initialCard({
        definition: card(parameters),
        unitDefinition:
            skill.type === "S2"
                ? { ...unit, hooks: unit.hooks.merge(redeploy(skill.token.redeploy)) }
                : unit,
    });
}
