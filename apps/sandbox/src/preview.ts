import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { UnitDefinition } from "arkbattle/core/battle/deployment/deck/card/index.js";
import { hasSideDefinition } from "arkbattle/core/unit/capability/classification/index.js";
import type { BoardScene, FacingDirection, TileCoord, UnitView, WorldCoord } from "arkbattle-web";
import { projectUnitAppearance, type ContentPresentation } from "arkbattle-web/integration";
import { placementKey, type Formation, type Placement } from "./formation.js";

function previewUnit(
    key: string,
    definition: UnitDefinition,
    label: string,
    direction: FacingDirection | null,
    tile: TileCoord | null,
    position: WorldCoord,
    preview: "PLAN" | "GHOST",
    content: ContentPresentation,
): UnitView {
    return {
        key,
        id: null,
        definitionId: definition.id,
        label,
        preview,
        ...projectUnitAppearance(definition, content),
        side: hasSideDefinition(definition) ? definition.side.value : "NEUTRAL",
        occupancySlot: definition.occupancy.slot,
        layer: "GROUND",
        position,
        tile,
        deployDirection: direction,
        horizontalFacing: direction === "LEFT" ? "LEFT" : "RIGHT",
        present: true,
        radius: 0.3,
        hp: null,
        skill: null,
        ep: null,
        statuses: [],
        draggable: preview === "PLAN",
        attackPulse: 0,
        hitFlash: 0,
    };
}

export function previewScene(
    scene: BoardScene,
    battle: BattleState,
    formation: Formation,
    labels: (id: string) => string,
    ghost: {
        definition: UnitDefinition;
        direction: FacingDirection | null;
        moving: Placement | null;
    } | null,
    content: ContentPresentation,
): BoardScene {
    if (formation.length === 0 && ghost === null) {
        return scene;
    }

    const units = [...scene.units];
    for (const placement of formation) {
        if (placement === ghost?.moving) {
            continue;
        }
        const { id, cardRef, tile, direction } = placement;
        const card = cardRef.get(battle);
        if (card !== undefined) {
            units.push(
                previewUnit(
                    placementKey(placement),
                    card.unitDefinition,
                    labels(id),
                    direction,
                    tile,
                    tile,
                    "PLAN",
                    content,
                ),
            );
        }
    }

    const drag = scene.overlay.dragGhost;
    if (ghost !== null && drag !== null) {
        const position = drag.tile ?? drag.worldPosition;
        if (position !== null) {
            units.push(
                previewUnit(
                    "ghost:" + ghost.definition.id,
                    ghost.definition,
                    labels(ghost.definition.id),
                    ghost.direction,
                    drag.tile,
                    position,
                    "GHOST",
                    content,
                ),
            );
        }
    }

    return { ...scene, units };
}
