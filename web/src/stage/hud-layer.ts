import type { FloatingEventView, UnitView, WorldCoord } from "../scene/index.js";
import type { BoardCamera } from "./camera.js";
import { AIR_HOVER_Y } from "./space.js";

interface UnitHudElements {
    readonly root: HTMLDivElement;
    readonly label: HTMLDivElement;
    readonly hpFill: HTMLDivElement;
    readonly spBar: HTMLDivElement;
    readonly spFill: HTMLDivElement;
    readonly epBar: HTMLDivElement;
    readonly epFill: HTMLDivElement;
    readonly badges: HTMLDivElement;
    lastBadgeSignature: string;
}

const TONE_COLORS: Readonly<Record<FloatingEventView["tone"], string>> = {
    PHYSICAL: "#fb923c",
    ARTS: "#60a5fa",
    TRUE: "#f8fafc",
    ELEMENTAL: "#e879f9",
    HEAL: "#4ade80",
    SKILL: "#facc15",
    BURST: "#f43f5e",
};

/**
 * Imperative 3D-to-2D projected DOM overlay layer updated in sync with the
 * WebGL render loop, keeping overhead tiny at any display refresh rate.
 */
export class HudLayer {
    private readonly container: HTMLDivElement;
    private readonly unitLayer: HTMLDivElement;
    private readonly floatLayer: HTMLDivElement;
    private readonly unitNodes = new Map<string, UnitHudElements>();
    private readonly floatNodes = new Map<string, HTMLDivElement>();

    constructor(host: HTMLElement) {
        this.container = document.createElement("div");
        this.container.className = "ark-hud-layer";
        this.container.style.position = "absolute";
        this.container.style.inset = "0";
        this.container.style.pointerEvents = "none";
        this.container.style.overflow = "hidden";

        this.unitLayer = document.createElement("div");
        this.floatLayer = document.createElement("div");
        this.container.append(this.unitLayer, this.floatLayer);
        host.append(this.container);
    }

    sync(
        units: readonly UnitView[],
        floats: readonly FloatingEventView[],
        camera: BoardCamera,
        surfaceHeightAt: (world: WorldCoord) => number,
        headHeightOffset: (unit: UnitView) => number,
        width: number,
        height: number,
    ): void {
        const activeUnitKeys = new Set<string>();

        for (const unit of units) {
            activeUnitKeys.add(unit.key);
            let nodes = this.unitNodes.get(unit.key);
            if (nodes === undefined) {
                nodes = this.createUnitNode();
                this.unitNodes.set(unit.key, nodes);
                this.unitLayer.append(nodes.root);
            }

            const worldY =
                surfaceHeightAt(unit.position) +
                (unit.layer === "AIR" ? AIR_HOVER_Y : 0) +
                headHeightOffset(unit);
            const screen = camera.worldToScreen(unit.position, worldY, width, height);
            if (!screen.visible) {
                nodes.root.style.display = "none";
                continue;
            }

            nodes.root.style.display = "flex";
            nodes.root.style.transform = `translate(${screen.x.toFixed(1)}px, ${screen.y.toFixed(1)}px) translate(-50%, -100%)`;

            const blockSuffix =
                unit.block !== null && unit.block.capacity > 0
                    ? ` [${unit.block.current}/${unit.block.capacity}]`
                    : "";
            nodes.label.textContent = `${unit.label}${blockSuffix}`;

            if (unit.hp !== null) {
                const pct = Math.max(0, Math.min(100, (unit.hp.current / Math.max(1, unit.hp.max)) * 100));
                nodes.hpFill.style.width = `${pct.toFixed(1)}%`;
                nodes.hpFill.style.background =
                    unit.side === "ENEMY"
                        ? "#f43f5e"
                        : unit.role === "DEVICE"
                          ? "#f59e0b"
                          : "#38bdf8";
            }

            if (unit.sp !== null && unit.sp.max > 0) {
                nodes.spBar.style.display = "block";
                const pct = unit.sp.active
                    ? 100
                    : Math.max(0, Math.min(100, (unit.sp.current / Math.max(1, unit.sp.cost || unit.sp.max)) * 100));
                nodes.spFill.style.width = `${pct.toFixed(1)}%`;
                const charged =
                    !unit.sp.active &&
                    unit.sp.trigger === "MANUAL" &&
                    unit.sp.cost > 0 &&
                    unit.sp.current >= unit.sp.cost;
                nodes.spFill.style.background = unit.sp.active
                    ? "#facc15"
                    : charged
                      ? "#4ade80"
                      : "#94a3b8";
            } else {
                nodes.spBar.style.display = "none";
            }

            if (unit.ep !== null) {
                nodes.epBar.style.display = "block";
                nodes.epFill.style.width = `${(unit.ep.ratio * 100).toFixed(1)}%`;
                nodes.epFill.style.background = unit.ep.bursting ? "#f43f5e" : "#c084fc";
            } else {
                nodes.epBar.style.display = "none";
            }

            const badgeSig = unit.statuses.join("|");
            if (nodes.lastBadgeSignature !== badgeSig) {
                nodes.lastBadgeSignature = badgeSig;
                nodes.badges.innerHTML = "";
                for (const status of unit.statuses) {
                    const chip = document.createElement("span");
                    chip.className = "ark-unit-badge";
                    chip.textContent = status;
                    nodes.badges.append(chip);
                }
            }
        }

        for (const [key, nodes] of this.unitNodes) {
            if (!activeUnitKeys.has(key)) {
                nodes.root.remove();
                this.unitNodes.delete(key);
            }
        }

        const activeFloatIds = new Set<string>();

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

            node.style.display = "block";
            node.style.opacity = Math.max(0, 1 - item.progress * item.progress).toFixed(2);
            node.style.transform = `translate(${screen.x.toFixed(1)}px, ${screen.y.toFixed(1)}px) translate(-50%, -50%)`;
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

    private createUnitNode(): UnitHudElements {
        const root = document.createElement("div");
        root.className = "ark-unit-hud";

        const badges = document.createElement("div");
        badges.className = "ark-unit-badges";

        const label = document.createElement("div");
        label.className = "ark-unit-label";

        const hpBar = document.createElement("div");
        hpBar.className = "ark-bar ark-bar-hp";
        const hpFill = document.createElement("div");
        hpFill.className = "ark-bar-fill";
        hpBar.append(hpFill);

        const spBar = document.createElement("div");
        spBar.className = "ark-bar ark-bar-sp";
        const spFill = document.createElement("div");
        spFill.className = "ark-bar-fill";
        spBar.append(spFill);

        const epBar = document.createElement("div");
        epBar.className = "ark-bar ark-bar-ep";
        const epFill = document.createElement("div");
        epFill.className = "ark-bar-fill";
        epBar.append(epFill);

        root.append(badges, label, hpBar, spBar, epBar);

        return {
            root,
            label,
            hpFill,
            spBar,
            spFill,
            epBar,
            epFill,
            badges,
            lastBadgeSignature: "",
        };
    }
}
