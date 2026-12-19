import type { FloatingEventView, UnitStatus, UnitView, WorldCoord } from "../scene/index.js";
import type { BoardCamera } from "./camera.js";
import type { Vector3 } from "three";
import { supportLift, supportTileKeys, unitVisualBaseY, worldToThree } from "./space.js";

// AUE's simple unit bars (not dimensions of the original UI prefab).
const BAR = { width: 0.7, hp: 0.06, skill: 0.04, gap: 0.015, below: 0.08 };
const BAR_COLOR = {
    ally: "#2f9fe0",
    enemy: "#f0902c",
    boss: "#d8382e",
    neutral: "#94a3b8",
    sp: "#b8d84c",
    active: "#f2a33a",
    ammo: "#ecc14a",
    enemyAmmo: "#f4cbf5",
};

// Procedural dial: distinct element colors and simple glyphs, not native sprites.
const ELEMENT_LOOK: Readonly<Record<string, { readonly color: string; readonly glyph: string }>> = {
    NEURAL: { color: "#13806c", glyph: "神" },
    EROSION: { color: "#2d5d86", glyph: "蚀" },
    BURN: { color: "#8f3512", glyph: "灼" },
    NECROSIS: { color: "#64586e", glyph: "凋" },
    MANIA: { color: "#ab487c", glyph: "狂" },
};

function share(value: number, maximum: number): number {
    return maximum > 0 ? Math.max(0, Math.min(1, value / maximum)) : 0;
}

function skillBar({ side, skill }: UnitView) {
    if (skill === null || side === "NEUTRAL") {
        return null;
    }

    const { activation, sp } = skill;
    if (activation?.type === "AMMO") {
        return {
            fill: share(activation.remaining, activation.initial),
            color: side === "ENEMY" ? BAR_COLOR.enemyAmmo : BAR_COLOR.ammo,
            rounds: activation.initial,
        };
    }
    if (side === "ENEMY") {
        return sp?.asAmmo
            ? { fill: share(sp.current, sp.max), color: BAR_COLOR.enemyAmmo, rounds: sp.max }
            : null;
    }
    if (activation !== null) {
        const fill =
            activation.type === "TIME"
                ? share(activation.remainingTicks, activation.totalTicks)
                : 1;
        return { fill, color: BAR_COLOR.active, rounds: 0 };
    }

    return sp === null ? null : { fill: share(sp.current, sp.max), color: BAR_COLOR.sp, rounds: 0 };
}

function formatStatusBadge(status: UnitStatus): string {
    if (status.kind === "BARRIER") {
        return `BARRIER:${status.amount}`;
    }

    return status.kind;
}

interface UnitHudElements {
    readonly root: HTMLDivElement;
    readonly head: HTMLDivElement;
    readonly bars: HTMLDivElement;
    readonly label: HTMLDivElement;
    readonly hpBar: HTMLDivElement;
    readonly hpFill: HTMLDivElement;
    readonly spBar: HTMLDivElement;
    readonly spFill: HTMLDivElement;
    readonly epDial: HTMLDivElement;
    readonly epCenter: HTMLDivElement;
    readonly ready: HTMLDivElement;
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
.ark-hud-layer .ark-unit-hud {
    position: absolute;
    top: 0;
    left: 0;
}
.ark-hud-layer .ark-unit-hud-head,
.ark-hud-layer .ark-unit-hud-bars {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    will-change: transform;
}
.ark-hud-layer .ark-unit-hud-head { gap: 2px; }
.ark-hud-layer .ark-unit-badges {
    display: flex;
    gap: 3px;
}
.ark-hud-layer .ark-unit-badge {
    padding: 1px 4px;
    font-size: 9px;
    font-weight: 700;
    background: rgba(15, 23, 42, 0.88);
    border: 1px solid rgba(250, 204, 21, 0.7);
    color: #fef08a;
    border-radius: 3px;
    white-space: nowrap;
}
.ark-hud-layer .ark-unit-label {
    font-size: 10px;
    font-weight: 600;
    color: #f8fafc;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95);
    white-space: nowrap;
}
.ark-hud-layer .ark-bar {
    background: rgba(16, 16, 16, 0.6);
    overflow: hidden;
}
.ark-hud-layer .ark-bar-fill {
    height: 100%;
}
.ark-hud-layer .ark-unit-ready {
    background: #facc15;
    transform: rotate(45deg);
    flex: none;
}
.ark-hud-layer .ark-element-dial {
    border-radius: 50%;
    align-items: center;
    justify-content: center;
    flex: none;
}
.ark-hud-layer .ark-element-center {
    width: 65%;
    height: 65%;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    color: #fff;
    line-height: 1;
}
.ark-hud-layer .ark-float-text {
    position: absolute;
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
    private readonly unitNodes = new Map<string, UnitHudElements>();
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
        headHeightOffset: (unit: UnitView) => number,
        width: number,
        height: number,
        headAnchor?: (unit: UnitView) => Vector3 | null,
    ): void {
        const activeUnitKeys = new Set<string>();
        const supportTiles = supportTileKeys(units);

        for (const unit of units) {
            if (!unit.present || unit.preview === "GHOST") {
                continue;
            }

            activeUnitKeys.add(unit.key);
            let nodes = this.unitNodes.get(unit.key);
            if (nodes === undefined) {
                nodes = this.createUnitNode();
                this.unitNodes.set(unit.key, nodes);
                this.unitLayer.append(nodes.root);
            }

            const baseY = unitVisualBaseY(unit, surfaceHeightAt(unit.position));
            const foot = worldToThree(unit.position, baseY + supportLift(unit, supportTiles));
            const footScreen = camera.projectWorldPoint(foot, width, height);
            const scale = camera.screenScale(foot, width, height);
            // Custom name/status information retains the model-aware head anchor.
            const anchor = headAnchor?.(unit) ?? null;
            const screen =
                anchor === null
                    ? camera.worldToScreen(
                          unit.position,
                          baseY + headHeightOffset(unit),
                          width,
                          height,
                      )
                    : camera.projectWorldPoint(anchor, width, height);

            nodes.head.style.display = screen.visible ? "flex" : "none";
            nodes.head.style.transform = `translate(${screen.x.toFixed(1)}px, ${screen.y.toFixed(1)}px) translate(-50%, -100%)`;
            nodes.bars.style.display = footScreen.visible && scale.y > 0 ? "flex" : "none";
            nodes.bars.style.transform = `translate(${footScreen.x.toFixed(1)}px, ${(footScreen.y + BAR.below * scale.y).toFixed(1)}px) translateX(-50%)`;
            nodes.bars.style.gap = `${(BAR.gap * scale.y).toFixed(1)}px`;
            const barWidth = Math.max(1, BAR.width * scale.x);
            nodes.hpBar.style.width = `${barWidth.toFixed(1)}px`;
            nodes.hpBar.style.height = `${Math.max(1, BAR.hp * scale.y).toFixed(1)}px`;
            nodes.spBar.style.width = nodes.hpBar.style.width;
            nodes.spBar.style.height = `${Math.max(1, BAR.skill * scale.y).toFixed(1)}px`;

            nodes.label.textContent = unit.label;
            const skill = unit.side === "ALLY" ? unit.skill : null;
            const ready = skill?.trigger === "MANUAL" && skill.canActivate;
            nodes.ready.style.display = ready ? "block" : "none";
            const readySize = `${Math.max(6, 0.11 * scale.y).toFixed(1)}px`;
            nodes.ready.style.width = readySize;
            nodes.ready.style.height = readySize;

            if (unit.hp !== null) {
                nodes.hpBar.style.display = "block";
                nodes.hpFill.style.width = `${(share(unit.hp.current, unit.hp.max) * 100).toFixed(1)}%`;
                nodes.hpFill.style.background =
                    unit.side === "ENEMY"
                        ? unit.rank === "BOSS"
                            ? BAR_COLOR.boss
                            : BAR_COLOR.enemy
                        : unit.side === "ALLY"
                          ? BAR_COLOR.ally
                          : BAR_COLOR.neutral;
            } else {
                nodes.hpBar.style.display = "none";
            }

            const bar = skillBar(unit);
            nodes.spBar.style.display = bar === null ? "none" : "block";
            if (bar !== null) {
                nodes.spFill.style.width = `${(bar.fill * 100).toFixed(1)}%`;
                nodes.spFill.style.background = bar.color;
                const cell = bar.rounds > 1 ? 100 / bar.rounds : 0;
                nodes.spBar.style.maskImage =
                    cell > 0 && barWidth / bar.rounds >= 2
                        ? `repeating-linear-gradient(to right, #000 0 calc(${cell}% - 1px), transparent calc(${cell}% - 1px) ${cell}%)`
                        : "";
            }

            if (unit.ep !== null) {
                const ep = unit.ep;
                const look = ELEMENT_LOOK[ep.type] ?? { color: "#64748b", glyph: "?" };
                const bursting = ep.phase === "BURST";
                const fraction = bursting
                    ? 1 - share(ep.remaining, ep.duration)
                    : share(ep.current, ep.max);
                const arc = (fraction * 360).toFixed(1);
                const enemy = unit.role === "ENEMY";
                const diameter = Math.max(8, scale.y * (enemy ? 0.17 : 0.22));
                nodes.epDial.style.display = "flex";
                nodes.epDial.style.width = `${diameter.toFixed(1)}px`;
                nodes.epDial.style.height = `${diameter.toFixed(1)}px`;
                nodes.epDial.style.background = `conic-gradient(#f8fafc 0deg ${arc}deg, rgba(16, 16, 16, 0.7) ${arc}deg 360deg)`;
                nodes.epDial.style.boxShadow = bursting ? `0 0 0 1px ${look.color}` : "none";
                nodes.epCenter.style.background = look.color;
                nodes.epCenter.style.fontSize = `${Math.max(6, diameter * 0.43).toFixed(1)}px`;
                nodes.epCenter.textContent = enemy ? "" : look.glyph;
                nodes.epDial.title = ep.type;
            } else {
                nodes.epDial.style.display = "none";
            }

            const labels = unit.statuses.map(formatStatusBadge);
            if (skill?.startup) {
                labels.push("STARTUP");
            }
            const badgeSig = labels.join("|");
            if (nodes.lastBadgeSignature !== badgeSig) {
                nodes.lastBadgeSignature = badgeSig;
                nodes.badges.innerHTML = "";
                for (const label of labels) {
                    const chip = document.createElement("span");
                    chip.className = "ark-unit-badge";
                    chip.textContent = label;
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

    private createUnitNode(): UnitHudElements {
        const root = document.createElement("div");
        root.className = "ark-unit-hud";

        const head = document.createElement("div");
        head.className = "ark-unit-hud-head";
        const bars = document.createElement("div");
        bars.className = "ark-unit-hud-bars";
        const ready = document.createElement("div");
        ready.className = "ark-unit-ready";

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

        const epDial = document.createElement("div");
        epDial.className = "ark-element-dial";
        const epCenter = document.createElement("div");
        epCenter.className = "ark-element-center";
        epDial.append(epCenter);

        head.append(ready, badges, label);
        bars.append(hpBar, spBar, epDial);
        root.append(head, bars);

        return {
            root,
            head,
            bars,
            label,
            hpBar,
            hpFill,
            spBar,
            spFill,
            epDial,
            epCenter,
            ready,
            badges,
            lastBadgeSignature: "",
        };
    }
}
