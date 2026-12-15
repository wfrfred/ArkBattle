import type { BoardScene, FacingDirection, TileCoord, UnitView, WorldCoord } from "arkbattle-web";
import type { Formation } from "./formation.js";

function previewUnit(
    id: string,
    label: string,
    direction: FacingDirection | null,
    tile: TileCoord | null,
    position: WorldCoord,
    preview: "PLAN" | "GHOST",
): UnitView {
    return {
        key: "plan:" + id,
        id: null,
        definitionId: id,
        label,
        preview,
        side: "ALLY",
        role: "OPERATOR",
        rank: null,
        visualKind: "OPERATOR",
        occupancySlot: "OCCUPANT",
        profession: null,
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
    formation: Formation,
    labels: (id: string) => string,
    ghost: { id: string; direction: FacingDirection | null } | null,
): BoardScene {
    if (formation.length === 0 && ghost === null) {
        return scene;
    }

    const units = [...scene.units];
    for (const { id, tile, direction } of formation) {
        if (id !== ghost?.id) {
            units.push(previewUnit(id, labels(id), direction, tile, tile, "PLAN"));
        }
    }

    const drag = scene.overlay.dragGhost;
    if (ghost !== null && drag !== null) {
        const position = drag.tile ?? drag.worldPosition;
        if (position !== null) {
            units.push(
                previewUnit(
                    ghost.id,
                    labels(ghost.id),
                    ghost.direction,
                    drag.tile,
                    position,
                    "GHOST",
                ),
            );
        }
    }

    return { ...scene, units };
}
