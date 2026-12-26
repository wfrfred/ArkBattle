import * as card from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { Tile, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import { hasVitality, isAlive } from "../../../../../../core/unit/capability/vitality/index.js";
import { entered, remove, removing, type Unit } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import { tokenId, type Parameters, type Freeling } from "../parameters.js";
import type { Dusk } from "../unit.js";
import { create, renew } from "./unit.js";

const quote = { dp: null, stock: 0, slots: 0 } as const;

function supply(owner: Owner, token: Freeling): card.Definition<object, "DEFAULT"> {
    return {
        policy: "DEFAULT",
        slot: 0,
        dp: { parameters: card.dp.create({ cost: token.attributes.cost }) },
        supply: { stock: 0, stockLimit: 0, consumption: 1, activeLimit: null, cooldown: 0 },
        selectionRestrictions: [requireActiveOwner(owner)],
        deployment: card.standardDeployment,
        acceptsUnitPlacement(battle, request) {
            const tile = getTile(battle.battlefield.map, request.tilePosition)?.state;

            return (
                request.quote === quote &&
                tile !== undefined &&
                (tile.placement === token.position || tile.placement === "ALL") &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        hooks: Hooks.empty(),
        initialize: (state) => ({ state, value: {} }),
    };
}

function findCard(battle: BattleState, owner: Owner) {
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return undefined;
    }

    return card
        .all(battle, deployment)
        .find(
            ({ unitDefinition }) =>
                unitDefinition.id === tokenId &&
                "duskOwner" in unitDefinition &&
                unitDefinition.duskOwner === owner.reference,
        );
}

const pending: effects.Definition<object, Unit> = {
    id: "dusk/finishing-touch",
    group: null,
    initialize: () => ({}),
};

export function finishingTouch(hooks: Hooks, token: Freeling, talent: Parameters["mastery"]) {
    return hooks
        .set(entered, {
            id: pending.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                const owner = ownerOf(battle, host);
                const deployment = ownerDeployment(battle, owner);
                if (deployment !== null && !findCard(battle, owner)) {
                    const created = card.initialize(battle, deployment, {
                        definition: supply(owner, token),
                        unitDefinition: create(owner, token, talent),
                    });
                    battle = card.add(created.state, created.value);
                }

                return {
                    state: effects.install(battle, host, pending, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: true,
                        expiration: { type: "INFINITE" },
                    }).state,
                    value: undefined,
                };
            },
        })
        .set(removing, {
            id: "dusk/clear-freelings",
            priority: 0,
            invoke(battle, { unit }) {
                const member = findCard(battle, ownerOf(battle, ref(unit)));

                for (const token of member?.units ?? []) {
                    if (token.get(battle)?.lifecycle === "ACTIVE") {
                        battle = remove(battle, token, { reason: "RETREAT" });
                    }
                }

                return { state: battle, value: undefined };
            },
        });
}

const offsets: readonly TilePosition[] = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];

export function firstRelease(
    battle: BattleState,
    host: Ref<Dusk>,
    tile: TilePosition,
    token: Freeling,
) {
    const effect = effects
        .forHost(battle, host)
        .find((effect) => effect.definition === pending && effect.lifecycle === "ACTIVE");
    if (!effect) {
        return battle;
    }

    battle = effects.remove(battle, ref(effect), "CONSUMED");
    const member = findCard(battle, ownerOf(battle, host));
    const direction = host.get(battle)?.occupancy.direction;
    if (!member || !direction) {
        return battle;
    }

    let remaining = token.pair ? 2 : 1;

    for (const offset of token.pair ? offsets : offsets.slice(0, 1)) {
        const request = {
            card: ref(member),
            direction,
            quote,
            tilePosition: Vec2.add(tile, Tile.rotate(offset, direction)),
        };
        if (!card.canDeploy(battle, request)) {
            continue;
        }

        battle = card.deploy(battle, request);

        if (--remaining === 0 || host.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
    }

    return battle;
}

export function paint(battle: BattleState, host: Ref<Dusk>, tile: TilePosition, token: Freeling) {
    const occupant = at(battle.battlefield, tile)?.occupant?.get(battle);
    if (
        occupant?.definition.id === tokenId &&
        occupant.lifecycle === "ACTIVE" &&
        hasVitality(occupant) &&
        isAlive(occupant)
    ) {
        return renew(battle, occupant, token.durationTicks);
    }

    const member = findCard(battle, ownerOf(battle, host));
    const direction = host.get(battle)?.occupancy.direction;

    return member && direction
        ? card.deploy(battle, { card: ref(member), tilePosition: tile, direction, quote })
        : battle;
}
