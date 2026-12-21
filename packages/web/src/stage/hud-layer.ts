import type { FloatingEventView, UnitView, WorldCoord } from "../scene/index.js";
import type { BoardCamera } from "./camera.js";
import type { Vector3 } from "three";
import { supportLift, supportTileKeys, unitVisualBaseY, worldToThree } from "./space.js";
import { UNIT_HUD_STYLES, UnitHud } from "./unit-hud.js";

const UI_CAMERA_HEIGHT = 2 * 5.4;

const TONE_COLORS: Readonly<Record<FloatingEventView["tone"], string>> = {
    PHYSICAL: "#fb923c",
    ARTS: "#60a5fa",
    TRUE: "#f8fafc",
    ELEMENTAL: "#e879f9",
    HEAL: "#4ade80",
    SKILL: "#facc15",
    BURST: "#f43f5e",
    BARRIER: "#67e8f9",
};

const SCOPED_HUD_STYLES = `
.ark-hud-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    font-family: "Inter", "Noto Sans SC", system-ui, -apple-system, sans-serif;
}
${UNIT_HUD_STYLES}
.ark-hud-layer .ark-float-text {
    position: absolute;
    z-index: 2;
    top: 0;
    left: 0;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.02em;
    text-shadow:
        0 1px 4px rgba(0, 0, 0, 0.95),
        0 0 8px rgba(0, 0, 0, 0.75);
    white-space: nowrap;
    will-change: transform, opacity;
}
`;

/**
 * Imperative 3D-to-2D projected DOM overlay layer updated in sync with the
 * WebGL render loop, keeping overhead tiny at any display refresh rate.
 */
export class HudLayer {
    private readonly container: HTMLDivElement;
    private readonly unitLayer: HTMLDivElement;
    private readonly floatLayer: HTMLDivElement;
    private readonly unitNodes = new Map<string, UnitHud>();
    private readonly floatNodes = new Map<string, HTMLDivElement>();

    constructor(host: HTMLElement) {
        this.container = document.createElement("div");
        this.container.className = "ark-hud-layer";

        const style = document.createElement("style");
        style.textContent = SCOPED_HUD_STYLES;

        this.unitLayer = document.createElement("div");
        this.floatLayer = document.createElement("div");
        this.container.append(style, this.unitLayer, this.floatLayer);
        host.append(this.container);
    }

    sync(
        units: readonly UnitView[],
        floats: readonly FloatingEventView[],
        camera: BoardCamera,
        surfaceHeightAt: (world: WorldCoord) => number,
        width: number,
        height: number,
        debugAnchor?: (unit: UnitView, baseY: number) => Vector3,
    ): void {
        const activeUnitKeys = new Set<string>();
        const supportTiles = supportTileKeys(units);
        // Fit the widest plate once for the entire board, even on maps with narrow columns.
        const scale = Math.min(width / 1920, height / 1080, camera.farTileWidth / 140);

        for (const unit of units) {
            const giant = unit.giantBossHud;
            if (!unit.present || unit.preview === "GHOST" || (giant?.elapsedSeconds ?? 0) < 0) {
                continue;
            }

            activeUnitKeys.add(unit.key);
            let nodes = this.unitNodes.get(unit.key);
            if (nodes === undefined) {
                nodes = new UnitHud();
                this.unitNodes.set(unit.key, nodes);
                this.unitLayer.append(nodes.root);
            }

            const baseY = unitVisualBaseY(unit, surfaceHeightAt(unit.position));
            const foot = worldToThree(unit.position, baseY + supportLift(unit, supportTiles));
            const footScreen = camera.projectWorldPoint(foot, width, height);
            // UIFollower adds the boss offset after projection, in the orthographic UI camera.
            const anchor = giant
                ? {
                      x: footScreen.x + (giant.offset[0] * height) / UI_CAMERA_HEIGHT,
                      y: footScreen.y - (giant.offset[1] * height) / UI_CAMERA_HEIGHT,
                      visible: footScreen.visible,
                  }
                : footScreen;
            const head = debugAnchor?.(unit, baseY);
            nodes.sync(
                unit,
                anchor,
                giant ? width / 1920 : scale,
                head && camera.projectWorldPoint(head, width, height),
            );
        }

        for (const [key, nodes] of this.unitNodes) {
            if (!activeUnitKeys.has(key)) {
                nodes.root.remove();
                this.unitNodes.delete(key);
            }
        }

        const activeFloatIds = new Set<string>();
        const rows = new Map<string, number>();

        for (const item of floats) {
            activeFloatIds.add(item.id);
            let node = this.floatNodes.get(item.id);
            if (node === undefined) {
                node = document.createElement("div");
                node.className = "ark-float-text";
                node.textContent = item.text;
                node.style.color = TONE_COLORS[item.tone];
                this.floatNodes.set(item.id, node);
                this.floatLayer.append(node);
            }

            const riseY = surfaceHeightAt(item.position) + 0.9 + item.progress * 0.7;
            const screen = camera.worldToScreen(item.position, riseY, width, height);
            if (!screen.visible) {
                node.style.display = "none";
                continue;
            }

            const cell = [Math.round(item.position[0] * 2), Math.round(item.position[1] * 2)].join(
                ",",
            );
            const row = rows.get(cell) ?? 0;
            rows.set(cell, row + 1);
            node.style.display = "block";
            node.style.opacity = Math.max(0, 1 - item.progress * item.progress).toFixed(2);
            node.style.transform = `translate(${screen.x.toFixed(1)}px, ${(screen.y - 18 * row).toFixed(1)}px) translate(-50%, -50%)`;
        }

        for (const [id, node] of this.floatNodes) {
            if (!activeFloatIds.has(id)) {
                node.remove();
                this.floatNodes.delete(id);
            }
        }
    }

    dispose(): void {
        this.container.remove();
        this.unitNodes.clear();
        this.floatNodes.clear();
    }
}
