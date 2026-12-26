import type { Deployment } from "../../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { State } from "../../../../../../core/battle/index.js";
import { inRange } from "../../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { isPresent } from "../../../../../../core/unit/capability/presence/index.js";
import { hasRange, resolveRange } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { all, entered, type Unit } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import type { Coverage, Bard } from "../../trait.js";
import { tokenId } from "../parameters.js";
import { create, type Seaborn } from "./unit.js";

function find(battle: State, deployment: Ref<Deployment>, owner: Owner) {
    return cards
        .all(battle, deployment)
        .find(
            ({ unitDefinition: d }) =>
                d.id === tokenId && "seabornOwner" in d && d.seabornOwner === owner.reference,
        );
}

function current(battle: State, host: Ref<Unit>) {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return undefined;
    }

    const token = find(battle, deployment, owner)?.units[0]?.get(battle);

    return token?.lifecycle === "ACTIVE" && skills.hasSkill(token) ? token : undefined;
}

export function synchronize(battle: State, host: Ref<Unit>, active: boolean) {
    const token = current(battle, host);
    if (!token) {
        return battle;
    }
    if (active) {
        return skills.activate(battle, ref(token.skill), null).state;
    }

    const activation = token.skill.activation;

    return activation ? skills.finish(battle, ref(activation)) : battle;
}

function seabornRange(token: ReturnType<typeof current>) {
    return token && isPresent(token) && hasRange(token)
        ? inRange(token.position, fromTiles(token.range.tiles, "RIGHT"))
        : null;
}

function singing(battle: State, host: Ref<Unit>) {
    const token = current(battle, host);

    return token?.skill.activation?.lifecycle === "ACTIVE" ? token : undefined;
}

function union(battle: State, source: Bard, token: ReturnType<typeof current>) {
    const local = inRange(source.position, resolveRange(source));
    const area = seabornRange(token);

    return all(battle).filter((target) => local(target) || !!area?.(target));
}

export const combined: Coverage = (battle, source) =>
    union(battle, source, current(battle, ref(source)));

export const resonant: Coverage = (battle, source) =>
    union(battle, source, singing(battle, ref(source)));

export const remote: Coverage = (battle, source) => {
    const range = seabornRange(singing(battle, ref(source)));

    return range ? all(battle).filter(range) : [];
};

function card(owner: Owner, { attributes }: Seaborn): cards.Definition<object, "UNIQUE"> {
    return {
        policy: "UNIQUE",
        slot: 0,
        dp: { parameters: cards.dp.create({ cost: attributes.cost }), increase: false },
        supply: {
            stock: 1,
            stockLimit: 1,
            consumption: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(attributes.redeployTime),
        },
        deployment: cards.standardDeployment,
        selectionRestrictions: [requireActiveOwner(owner)],
        acceptsUnitPlacement(battle, { tilePosition, direction }) {
            const tile = get(battle.battlefield.map, tilePosition)?.state;

            return (
                direction === null &&
                tile !== undefined &&
                tile.placement !== "NONE" &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        initialize: (state) => ({ state, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function supply(token: Seaborn) {
    return Hooks.empty().set(entered, {
        id: "skadi-the-corrupting-heart/seaborn",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment === null) {
                return { state: battle, value: undefined };
            }

            if (find(battle, deployment, owner)) {
                return { state: battle, value: undefined };
            }

            const result = cards.initialize(battle, deployment, {
                definition: card(owner, token),
                unitDefinition: create(owner, token),
            });

            return { state: cards.add(result.state, result.value), value: undefined };
        },
    });
}
