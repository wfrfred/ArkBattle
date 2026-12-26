import type { Deployment } from "../../../../../../core/battle/deployment/index.js";
import * as card from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as rng from "../../../../../../core/battle/rng.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Tile, World } from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import {
    resolveRange,
    resolveRangeTiles,
} from "../../../../../../core/unit/capability/range/index.js";
import type { ActivationRef } from "../../../../../../core/unit/capability/skill/index.js";
import { all, entered, type Unit } from "../../../../../../core/unit/index.js";
import { hatred } from "../../../../../common/targeting.js";
import { normal } from "../../../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import type { Operator } from "../../../../common/unit.js";
import { tokenId, type Equipment } from "../parameters.js";
import { create, bindEquipment } from "./unit.js";

export function belongsTo(definition: Unit["definition"], owner: Owner) {
    return (
        definition.id === tokenId &&
        "rosmontisOwner" in definition &&
        definition.rosmontisOwner === owner.reference
    );
}

function equipmentCard(battle: BattleState, deployment: Ref<Deployment>, owner: Owner) {
    return card.all(battle, deployment).find((member) => belongsTo(member.unitDefinition, owner));
}

// Only the skill can submit the free quote. The card has no stock for manual deployment.
const quote = { dp: null, stock: 0, slots: 0 } as const;

function supply(owner: Owner, token: Equipment): card.Definition<object, "DEFAULT"> {
    return {
        policy: "DEFAULT",
        slot: 0,
        dp: { parameters: card.dp.create({ cost: token.attributes.cost }) },
        supply: { stock: 0, stockLimit: 0, consumption: 1, activeLimit: 2, cooldown: 0 },
        selectionRestrictions: [requireActiveOwner(owner)],
        deployment: card.standardDeployment,
        acceptsUnitPlacement(battle, request) {
            const tile = getTile(battle.battlefield.map, request.tilePosition)?.state;

            return (
                request.quote === quote &&
                tile?.elevation === "LOWLAND" &&
                (tile.placement === token.position || tile.placement === "ALL") &&
                (tile.siteCondition === null || tile.siteCondition === normal) &&
                at(battle.battlefield, request.tilePosition)?.support == null
            );
        },
        hooks: Hooks.empty(),
        initialize: (battle) => ({ state: battle, value: {} }),
    };
}

export function equipment(token: Equipment) {
    return Hooks.empty().set(entered, {
        id: "rosmontis/equipment-card",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment === null) {
                return { state: battle, value: undefined };
            }

            if (!equipmentCard(battle, deployment, owner)) {
                const created = card.initialize(battle, deployment, {
                    definition: supply(owner, token),
                    unitDefinition: create(owner, token),
                });
                battle = card.add(created.state, created.value);
            }

            return { state: battle, value: undefined };
        },
    });
}

function choose(battle: BattleState, source: Operator, member: Ref<card.Card>) {
    const direction = source.occupancy.direction ?? "RIGHT";
    const requests = resolveRangeTiles(source)
        .map((offset) => ({
            card: member,
            direction,
            quote,
            tilePosition: Vec2.add(source.occupancy.tile, Tile.rotate(offset, direction)),
        }))
        .filter((request) => card.canDeploy(battle, request));
    if (!requests.length) {
        return { state: battle, value: null };
    }

    const enemies = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, resolveRange(source)))
        .toArray();
    const compare = hatred(battle);
    const sites = requests.map((request) => {
        const tile = request.tilePosition;
        const occupants = enemies.filter((enemy) => Vec2.equal(World.toTile(enemy.position), tile));
        const representative = occupants.reduce<(typeof enemies)[number] | undefined>(
            (worst, enemy) => (!worst || compare(enemy, worst) > 0 ? enemy : worst),
            undefined,
        );
        const distance = enemies.reduce(
            (nearest, enemy) =>
                occupants.includes(enemy)
                    ? nearest
                    : Math.min(nearest, Vec2.distanceSquared(tile, enemy.position)),
            Infinity,
        );

        return { request, representative, distance };
    });

    const order = (a: (typeof sites)[number], b: (typeof sites)[number]) => {
        if (a.representative && b.representative) {
            const rank = compare(a.representative, b.representative);
            if (rank) {
                return rank;
            }
        } else if (a.representative || b.representative) {
            return a.representative ? -1 : 1;
        }

        return a.distance === b.distance ? 0 : a.distance - b.distance;
    };

    const best = sites.reduce((a, b) => (order(a, b) <= 0 ? a : b));
    const tied = sites.filter((site) => order(best, site) === 0);
    if (tied.length === 1) {
        return { state: battle, value: best.request };
    }

    const roll = rng.int(battle, tied.length);

    return { state: roll.state, value: tied[roll.value]!.request };
}

export function summon(battle: BattleState, host: Ref<Operator>, activation: ActivationRef) {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return battle;
    }

    const member = equipmentCard(battle, deployment, owner);
    if (!member) {
        return battle;
    }
    for (let i = 0; i < 2; i++) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        const selected = choose(battle, source, ref(member));
        if (!selected.value) {
            break;
        }

        const request = selected.value;
        const id = "rosmontis/s3-deployment";
        battle = card.setHook(selected.state, request.card, card.beforeDeploy, {
            id,
            priority: 0,
            accepts: (_current, input) => input === request,
            invoke: (current, _request, input) => ({
                state: current,
                value: { ...input, hooks: input.hooks.set(entered, bindEquipment(activation)) },
            }),
        });
        battle = card.deploy(battle, request);
        battle = card.removeHook(battle, request.card, card.beforeDeploy, id);
    }

    return battle;
}
