import * as THREE from "three";
import {
    loadScenery,
    ProceduralBoardSurface,
    type BoardFraming,
    type BoardMapView,
    type BoardSurface,
    type Scenery,
    type TileCoord,
    type TileView,
    type WorldCoord,
} from "arkbattle-web";
import type { BattlePlan } from "../scenario.js";
import { preparationArea, type PreparationArea } from "./area.js";
import { Gates } from "./gates.js";

function framing(area: PreparationArea, shop: boolean): BoardFraming {
    if (area.group === "sub_03" && !shop) {
        return { center: [8, 2.2], width: 21, height: 12 };
    }
    return shop
        ? { center: [4.3, 2.08 - area.bottom], width: 16, height: 10.45 }
        : { center: [4, 1.7], width: 12, height: 7.9 };
}

function displayTile([col, row]: TileCoord, elevation: TileView["elevation"]): TileView {
    return {
        col,
        row,
        elevation,
        placement: "NONE",
        terrain: "NORMAL",
        walkable: false,
        walkCost: 0,
        allowsBlocking: false,
    };
}

export class SandboxSurface implements BoardSurface {
    readonly group = new THREE.Group();
    private readonly grid = new ProceduralBoardSurface();
    private readonly gates = new Gates();
    private area: PreparationArea;
    private preparing = false;
    private lastMap: BoardMapView | null = null;
    private scenery: Scenery | null = null;
    private request: Promise<Scenery | null> | null = null;
    private stageId = "";
    framing: BoardFraming;

    constructor(
        plan: BattlePlan,
        readonly url: (group: string, key: string) => string | undefined,
    ) {
        this.group.add(this.grid.group, this.gates.group);
        this.area = preparationArea(plan);
        this.framing = framing(this.area, true);
    }

    configure(plan: BattlePlan, shop: boolean): void {
        const area = preparationArea(plan);
        this.framing = framing(area, shop);
        this.preparing = shop;
        this.lastMap = null;
        if (this.stageId === plan.map.stageId && this.area.group === area.group) {
            return;
        }
        this.area = area;
        this.stageId = plan.map.stageId;
        this.scenery?.dispose();
        this.scenery = null;
        this.grid.group.visible = true;
        const request = loadScenery(this.stageId, area.group, this.url);
        this.request = request;
        void request.then((scenery) => {
            if (!scenery) {
                return;
            }
            if (this.request !== request) {
                scenery.dispose();
                return;
            }
            this.scenery = scenery;
            scenery.group.rotation.x = -Math.PI / 2;
            scenery.group.position.set(-area.left, 0, area.bottom);
            this.group.add(scenery.group);
            this.grid.group.visible = false;
        });
    }

    pan(dx: number): void {
        const [x, y] = this.framing.center;
        const right = this.area.group === "sub_03" ? 11.7 : 12;
        const center = Math.min(right, Math.max(4.3, x + dx));
        if (center !== x) {
            this.framing = { ...this.framing, center: [center, y] };
        }
    }

    private displayTiles(map: BoardMapView): readonly TileView[] {
        if (!this.preparing) {
            return map.tiles;
        }
        const { hand, equipment, entrances, pen } = this.area;
        // The paired map includes equipment cells inside the cropped battle rectangle.
        const tiles = map.tiles.filter(
            (tile) => !equipment.some(([x, y]) => tile.col === x && tile.row === y),
        );
        for (const tile of [...hand, ...equipment]) {
            tiles.push(displayTile(tile, "HIGHLAND"));
        }
        for (const tile of [...entrances, ...pen]) {
            tiles.push(displayTile(tile, "LOWLAND"));
        }
        return tiles;
    }

    sync(map: BoardMapView): void {
        if (this.lastMap !== map) {
            // The board mesh also supplies ray targets while the scenery covers it.
            const markers = map.markers.filter(
                ({ type }) => type === "TELEPORT_IN" || type === "TELEPORT_OUT",
            );
            this.grid.sync({ ...map, markers, tiles: this.displayTiles(map) });
            this.gates.sync(map.markers, this.area.entrances);
            this.lastMap = map;
        }
        this.scenery?.update?.(performance.now() / 1000);
    }

    surfaceHeightAt(world: WorldCoord) {
        return this.grid.surfaceHeightAt(world);
    }
    tileTopHeight(tile: TileCoord) {
        return this.grid.tileTopHeight(tile);
    }
    pickTile(raycaster: THREE.Raycaster) {
        return this.grid.pickTile(raycaster);
    }
    dispose() {
        this.request = null;
        this.scenery?.dispose();
        this.grid.dispose();
        this.gates.dispose();
        this.group.clear();
    }
}
