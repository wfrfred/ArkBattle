import { get } from "arkbattle/core/battlefield/map/map.js";
import { remove } from "arkbattle/core/battlefield/unit.js";
import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { Tile } from "arkbattle/core/geometry/coordinate.js";
import { containsTile } from "arkbattle/core/geometry/range.js";
import { Hooks } from "arkbattle/core/hook.js";
import {
    canPlace,
    type Deployable,
    type PlacementRestriction,
} from "arkbattle/core/unit/capability/deployable/index.js";
import {
    hasDirection,
    type Initial as Destination,
} from "arkbattle/core/unit/capability/occupancy/index.js";
import type { Unit } from "arkbattle/core/unit/index.js";
import type { Chess } from "../chess/chess.js";
import type {
    FormationUnit,
    Placement,
    PlacementDefinition,
    State,
    SummonDefinition,
} from "./board.js";
import { getUnit, remainingDeployments } from "./query.js";

function assertPlacement(placement: PlacementDefinition): void {
    assertNonnegativeSafeInteger(placement.deploymentCost, "deployment cost");
    assert(["MELEE", "RANGED", "ALL"].includes(placement.position), "invalid position", RangeError);
    assert(["OCCUPANT", "SUPPORT"].includes(placement.slot), "invalid placement slot", RangeError);
}

export function assertPlacementRules(
    placement: PlacementDefinition,
    summons: readonly SummonDefinition[],
): void {
    assertPlacement(placement);
    const ids = new Set<string>();

    for (const summon of summons) {
        assert(!ids.has(summon.id), `duplicate summon type ${summon.id}`, RangeError);
        ids.add(summon.id);
        assertNonnegativeSafeInteger(summon.limit, "summon limit");

        if (summon.range !== null) {
            assert(
                summon.range.every((tile) => Tile.is(tile)),
                "invalid summon range",
                RangeError,
            );
        }

        assertPlacement(summon.placement);
    }
}

function placementRestriction(
    { position, allowsSiteCondition, accepts }: PlacementDefinition,
    summon: SummonDefinition | null,
): PlacementRestriction {
    return {
        allows(field, { destination, owner }) {
            const { tile, direction } = destination;
            const site = get(field.map, tile)!.state;
            if (site.siteCondition !== null && !allowsSiteCondition?.(site.siteCondition)) {
                return false;
            }

            const rangedOnGround = !summon && position === "RANGED" && site.elevation === "LOWLAND";
            if (
                !rangedOnGround &&
                position !== "ALL" &&
                site.placement !== "ALL" &&
                site.placement !== position
            ) {
                return false;
            }

            if (!summon) {
                return (
                    direction !== null &&
                    (!accepts || accepts({ tile, direction, site, owner: null }))
                );
            }
            if (!owner || !hasDirection(owner)) {
                return false;
            }

            const origin = owner.occupancy;

            return (
                (summon.range === null ||
                    containsTile(origin.tile, summon.range, origin.direction)(tile)) &&
                (!accepts || accepts({ tile, direction, site, owner: origin }))
            );
        },
    };
}

function spatialDefinition(
    id: string,
    placement: PlacementDefinition,
    summon: SummonDefinition | null,
): Unit["definition"] & Deployable["definition"] {
    return {
        id,
        hooks: Hooks.empty(),
        occupancy: { slot: placement.slot },
        deployable: {
            placement: placement.position,
            refund: null,
            retreatRestrictions: [],
            placementRestrictions: [
                {
                    id: "board/placement",
                    group: null,
                    value: placementRestriction(placement, summon),
                },
            ],
        },
    };
}

function operatorDefinition(chess: Chess) {
    return spatialDefinition(chess.definition.operatorId, chess.form.placement, null);
}

export function unitDefinition(board: State, unit: FormationUnit) {
    return unit.type === "OPERATOR"
        ? operatorDefinition(board.chess.get(unit.chess)!)
        : spatialDefinition(unit.definition.id, unit.definition.placement, unit.definition);
}

export function canPlaceOperator(board: State, chess: Chess, destination: Destination): boolean {
    return (
        remainingDeployments(board) >= chess.form.placement.deploymentCost &&
        canPlace(board.battlefield, operatorDefinition(chess), destination, null)
    );
}

export function acceptsPlacement(
    board: State,
    placement: Placement,
    owner: Placement | null,
): boolean {
    const unit = getUnit(board, placement);
    // 在换位后的场地复核，受检单位不能占住自己的目标格。
    const field = remove(board.battlefield, placement.ref);

    return canPlace(field, unit.definition, unit.occupancy, owner && getUnit(board, owner));
}
