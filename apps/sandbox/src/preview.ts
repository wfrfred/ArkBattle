import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { UnitDefinition } from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Spawn } from "arkbattle/core/battle/schedule/index.js";
import { hasSideDefinition } from "arkbattle/core/unit/capability/classification/index.js";
import type { BoardScene, FacingDirection, TileCoord, UnitView, WorldCoord } from "arkbattle-web";
import { projectUnitAppearance, type ContentPresentation } from "arkbattle-web/integration";
import { benchKey, type Bench } from "./bench.js";
import { placementKey, type Formation, type Placement } from "./formation.js";
import type { SandboxScenario } from "./scenario.js";
import { preparationArea } from "./board/area.js";

function previewUnit(
    key: string,
    definition: UnitDefinition | Spawn["definition"],
    label: string,
    direction: FacingDirection | null,
    tile: TileCoord | null,
    position: WorldCoord,
    preview: "PLAN" | "GHOST",
    content: ContentPresentation,
    clip?: UnitView["clip"],
): UnitView {
    return {
        key,
        id: null,
        definitionId: definition.id,
        label,
        preview,
        ...(clip && { clip }),
        ...projectUnitAppearance(definition, content),
        side: hasSideDefinition(definition) ? definition.side.value : "NEUTRAL",
        occupancySlot: definition.occupancy?.slot ?? null,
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

export function previewEnemies({ plan, resolveLabel, presentation }: SandboxScenario): UnitView[] {
    const { pen, entrances } = preparationArea(plan);
    if (!pen.length || !entrances.length) {
        return [];
    }
    const lane = (row: number) =>
        entrances.reduce((closest, gate) =>
            Math.abs(gate[1] - row) < Math.abs(closest[1] - row) ? gate : closest,
        );
    const enemies: UnitView[] = [];
    const spawns = [...plan.entries].sort((a, b) => a.atTick - b.atTick);
    for (const entrance of entrances) {
        const cells = pen.filter(([, row]) => lane(row) === entrance).sort(([a], [b]) => a - b);
        for (const spawn of spawns) {
            if (lane(spawn.plan.startPosition[1]) !== entrance) {
                continue;
            }
            const tile = cells.shift();
            if (!tile) {
                break;
            }
            const { definition } = spawn;
            enemies.push({
                ...previewUnit(
                    "pen:" + tile.join(","),
                    definition,
                    resolveLabel(definition.id),
                    null,
                    null,
                    tile,
                    "PLAN",
                    presentation,
                ),
                horizontalFacing: "LEFT",
                layer: spawn.mode === "FLY" ? "AIR" : "GROUND",
                draggable: false,
            });
        }
    }
    return enemies;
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
    preparation?: {
        tiles: readonly TileCoord[];
        cards: Bench;
        dragging: Placement["cardRef"] | null;
        enemies: readonly UnitView[];
        clip: (key: string) => UnitView["clip"];
    },
): BoardScene {
    if (formation.length === 0 && ghost === null && !preparation) {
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
            const key = placementKey(placement);
            units.push(
                previewUnit(
                    key,
                    card.unitDefinition,
                    labels(id),
                    direction,
                    tile,
                    tile,
                    "PLAN",
                    content,
                    preparation?.clip(key),
                ),
            );
        }
    }

    if (preparation) {
        units.push(...preparation.enemies);
        for (const [index, tile] of preparation.tiles.entries()) {
            const entry = preparation.cards[index];
            if (!entry || entry.ref === preparation.dragging) {
                continue;
            }
            const card = entry.ref.get(battle);
            if (card) {
                units.push(
                    previewUnit(
                        benchKey(entry, index),
                        card.unitDefinition,
                        entry.label,
                        null,
                        tile,
                        tile,
                        "PLAN",
                        content,
                        preparation.clip(entry.unitDefId),
                    ),
                );
            }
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
