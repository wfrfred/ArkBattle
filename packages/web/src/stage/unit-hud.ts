import type { EpView, UnitStatus, UnitView } from "../scene/index.js";

const ALLY = {
    width: 125,
    down: 54.5,
    hpHeight: 7,
    skillHeight: 7,
    skillOffset: 0,
    color: "#49b2e3b2",
};
const ENEMY = { ...ALLY, width: 105, down: 55.3, color: "#ea4700b2" };
const BOSS = {
    width: 130,
    down: 43,
    hpHeight: 9,
    skillHeight: 6,
    skillOffset: 46.2 - 0.6 - 43,
    color: "#ea2727da",
};
const GIANT = {
    ...BOSS,
    width: 798,
    down: 200 / 2 - 15,
    hpHeight: 10,
    color: "#ff2b2bcc",
    expandSeconds: 0.5,
    fillSeconds: 0.7,
};
const NEUTRAL = { ...ALLY, color: "#94a3b8" };
const READY_HEIGHT = 154.7;
const READY_SIZE = 60;

const ELEMENT_LOOK: Readonly<Record<string, { readonly color: string; readonly glyph: string }>> = {
    NEURAL: { color: "#13806c", glyph: "神" },
    EROSION: { color: "#2d5d86", glyph: "蚀" },
    BURN: { color: "#8f3512", glyph: "灼" },
    NECROSIS: { color: "#64586e", glyph: "凋" },
    MANIA: { color: "#ab487c", glyph: "狂" },
};

function barLayout({ side, rank, giantBossHud }: UnitView) {
    if (giantBossHud) {
        return GIANT;
    }
    if (side === "ENEMY") {
        return rank === "BOSS" ? BOSS : ENEMY;
    }
    return side === "ALLY" ? ALLY : NEUTRAL;
}

function share(value: number, maximum: number): number {
    return maximum > 0 ? Math.max(0, Math.min(1, value / maximum)) : 0;
}

function skillBar({ side, skill }: UnitView) {
    if (skill === null || side === "NEUTRAL") {
        return null;
    }

    const { activation, sp } = skill;
    if (activation?.type === "AMMO") {
        if (side === "ENEMY" && activation.remaining <= 0) {
            return null;
        }
        return {
            fill: share(activation.remaining, activation.initial),
            color: side === "ENEMY" ? "#f4cbf5" : "#ecc14a",
            rounds: activation.initial,
        };
    }
    if (side === "ENEMY") {
        return sp?.asAmmo && sp.current > 0
            ? { fill: share(sp.current, sp.max), color: "#f4cbf5", rounds: sp.max }
            : null;
    }
    if (activation !== null) {
        const fill =
            activation.type === "TIME"
                ? share(activation.remainingTicks, activation.totalTicks)
                : 1;
        return { fill, color: "#ffa800b2", rounds: 0 };
    }
    if (sp === null) {
        return null;
    }
    return {
        fill: share(sp.current + (sp.recoveryProgress ?? 0), sp.max),
        color: "#caec46b2",
        rounds: 0,
    };
}

function ammoMask(rounds: number, width: number): string {
    // UIBulletBar.ShowBulletCount clears the gap at 40 rounds, regardless of resolution.
    if (rounds <= 1 || rounds >= 40 || width / rounds < 2) {
        return "";
    }
    const cell = 100 / rounds;
    return `repeating-linear-gradient(to right, #000 0 calc(${cell}% - 1px), transparent calc(${cell}% - 1px) ${cell}%)`;
}

function formatStatusBadge(status: UnitStatus): string {
    return status.kind === "BARRIER" ? `BARRIER:${status.amount}` : status.kind;
}

function div(className: string, ...children: HTMLElement[]): HTMLDivElement {
    const node = document.createElement("div");
    node.className = className;
    node.append(...children);
    return node;
}

function translate(x: number, y: number): string {
    return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

interface ScreenPoint {
    readonly x: number;
    readonly y: number;
    readonly visible: boolean;
}

export class UnitHud {
    private readonly hpFill = div("ark-bar-fill");
    private readonly hp = div("ark-bar ark-bar-hp", this.hpFill);
    private readonly spFill = div("ark-bar-fill");
    private readonly sp = div("ark-bar ark-bar-sp", this.spFill);
    private readonly bars = div("ark-unit-hud-bars", this.hp, this.sp);
    private readonly center = div("ark-element-center");
    private readonly dial = div("ark-element-dial", this.center);
    private readonly ready = div("ark-unit-ready");
    private readonly panel = div("ark-unit-panel", this.bars, this.dial, this.ready);
    readonly root = div("ark-unit-hud", this.panel);
    private debug: DebugLabel | undefined;

    sync(unit: UnitView, foot: ScreenPoint, scale: number, head?: ScreenPoint): void {
        this.panel.style.display = foot.visible ? "block" : "none";
        this.panel.style.transform = `${translate(foot.x, foot.y)} scale(${scale})`;

        const skill = unit.side === "ALLY" ? unit.skill : null;
        const ready = skill?.trigger === "MANUAL" && skill.canActivate;
        this.ready.style.display = ready ? "block" : "none";
        this.updateBars(unit, scale);
        this.dial.style.display = unit.ep === null ? "none" : "flex";
        if (unit.ep !== null) {
            this.updateDial(unit.ep, unit);
        }

        if (head?.visible) {
            if (!this.debug) {
                this.debug = new DebugLabel();
                this.root.append(this.debug.root);
            }
            const top = ready
                ? Math.min(head.y, foot.y - (READY_HEIGHT + READY_SIZE / 2) * scale)
                : head.y;
            this.debug.sync(unit, head.x, top);
        } else if (this.debug) {
            this.debug.root.remove();
            this.debug = undefined;
        }
    }

    private updateBars(unit: UnitView, scale: number): void {
        const { hp, giantBossHud } = unit;
        const showHp =
            hp !== null &&
            (giantBossHud !== undefined ||
                unit.side !== "ENEMY" ||
                hp.alwaysShow ||
                hp.current < hp.max);
        const bar = giantBossHud ? null : skillBar(unit);
        this.panel.className = giantBossHud ? "ark-unit-panel ark-giant-boss" : "ark-unit-panel";
        this.bars.style.display = showHp || bar ? "flex" : "none";
        this.hp.style.display = showHp ? "block" : "none";
        this.sp.style.display = bar === null ? "none" : "block";

        const layout = barLayout(unit);
        const elapsed = giantBossHud?.elapsedSeconds;
        const expansion = elapsed === undefined ? 1 : share(elapsed, GIANT.expandSeconds);
        this.bars.style.width = `${layout.width * (giantBossHud?.scaleX ?? 1) * expansion}px`;
        this.hp.style.transform =
            elapsed === undefined
                ? ""
                : `scaleX(${share(elapsed - GIANT.expandSeconds, GIANT.fillSeconds)})`;
        this.bars.style.top = `${layout.down}px`;
        if (showHp) {
            this.hpFill.style.height = `${layout.hpHeight}px`;
            const percent = share(hp.current, hp.max) * 100;
            this.hpFill.style.width = `${giantBossHud ? percent : percent.toFixed(1)}%`;
            this.hpFill.style.backgroundImage = `linear-gradient(${layout.color}, ${layout.color})`;
        }
        if (bar !== null) {
            this.sp.style.top = `${layout.skillOffset}px`;
            this.spFill.style.height = `${layout.skillHeight}px`;
            this.spFill.style.width = `${(bar.fill * 100).toFixed(1)}%`;
            this.spFill.style.background = bar.color;
            this.sp.style.maskImage = ammoMask(bar.rounds, layout.width * scale);
        }
    }

    private updateDial(ep: EpView, unit: UnitView): void {
        const enemy = unit.side === "ENEMY";
        const look = ELEMENT_LOOK[ep.type] ?? { color: "#64748b", glyph: "?" };
        const bursting = ep.phase === "BURST";
        const fraction = bursting
            ? 1 - share(ep.remaining, ep.duration)
            : share(ep.current, ep.max);
        const arc = (fraction * 360).toFixed(1);
        this.dial.style.top = unit.giantBossHud ? "135px" : enemy ? "26.5px" : "25.9px";
        this.dial.style.width = unit.giantBossHud ? "30.6px" : enemy ? "20.4px" : "33.6px";
        this.dial.style.background = `conic-gradient(#f8fafc 0deg ${arc}deg, rgba(16, 16, 16, 0.7) ${arc}deg 360deg)`;
        this.dial.style.boxShadow = bursting ? `0 0 0 2px ${look.color}` : "none";
        this.center.style.background = look.color;
        const glyph = enemy ? "" : look.glyph;
        if (this.center.textContent !== glyph) {
            this.center.textContent = glyph;
        }
        this.dial.title = ep.type;
    }
}

class DebugLabel {
    private readonly badges = div("ark-unit-badges");
    private readonly label = div("ark-unit-label");
    readonly root = div("ark-unit-hud-head", this.badges, this.label);
    private signature = "";

    sync(unit: UnitView, x: number, y: number): void {
        this.root.style.transform = `${translate(x, y)} translate(-50%, -100%)`;
        if (this.label.textContent !== unit.label) {
            this.label.textContent = unit.label;
        }
        const labels = unit.statuses.map(formatStatusBadge);
        if (unit.side === "ALLY" && unit.skill?.startup) {
            labels.push("STARTUP");
        }
        const signature = labels.join("|");
        if (signature !== this.signature) {
            this.signature = signature;
            this.badges.replaceChildren(
                ...labels.map((label) => {
                    const chip = div("ark-unit-badge");
                    chip.textContent = label;
                    return chip;
                }),
            );
        }
    }
}

export const UNIT_HUD_STYLES = `
.ark-hud-layer .ark-unit-panel,
.ark-hud-layer .ark-unit-hud-head {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
}
.ark-hud-layer .ark-unit-hud-bars,
.ark-hud-layer .ark-element-dial,
.ark-hud-layer .ark-unit-ready {
    position: absolute;
    left: 0;
    transform: translate(-50%, -50%);
}
.ark-hud-layer .ark-unit-hud-bars {
    flex-direction: column;
    background: #00000080;
    box-shadow: 0 0 0 2px #0006, 0 1px 5px 3px #0003;
}
.ark-hud-layer .ark-bar { position: relative; height: 7px; }
.ark-hud-layer .ark-bar-fill {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
}
.ark-hud-layer .ark-bar-hp .ark-bar-fill { background-color: #ffffffb2; }
.ark-hud-layer .ark-giant-boss { z-index: 1; }
.ark-hud-layer .ark-giant-boss::before {
    content: "";
    position: absolute;
    width: 88.5px;
    height: 100.5px;
    top: 96.6px;
    transform: translate(-50%, -50%);
    background: var(--ark-boss-icon, none) center / contain no-repeat;
    filter: drop-shadow(0 1px 3px #000);
}
.ark-hud-layer .ark-giant-boss .ark-unit-hud-bars {
    background: #00000064;
    box-shadow: 0 0 0 1px #0009, 0 0 0 3px #ffffff40, 0 2px 9px 4px #0007;
}
.ark-hud-layer .ark-giant-boss .ark-bar { height: 10px; transform-origin: left; }
.ark-hud-layer .ark-giant-boss .ark-bar-fill { background-color: transparent; }
.ark-hud-layer .ark-unit-ready {
    top: -${READY_HEIGHT}px;
    width: ${READY_SIZE}px;
    height: ${READY_SIZE}px;
    filter: drop-shadow(0 2px 3px #0006);
}
.ark-hud-layer .ark-unit-ready::before,
.ark-hud-layer .ark-unit-ready::after {
    position: absolute;
    content: "";
    inset: 0;
    clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
}
.ark-hud-layer .ark-unit-ready::before {
    background: #ffd900;
    animation: ark-ready-pulse 0.5s ease-out infinite;
}
.ark-hud-layer .ark-unit-ready::after {
    background: var(--ark-skill-ready-icon, linear-gradient(#fff27a, #ffab00)) center/contain no-repeat;
}
@keyframes ark-ready-pulse {
    from { transform: scale(${47 / READY_SIZE}); opacity: 1; }
    to { transform: scale(${100 / READY_SIZE}); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
    .ark-hud-layer .ark-unit-ready::before { animation: none; opacity: 0.35; }
}
.ark-hud-layer .ark-element-dial {
    aspect-ratio: 1;
    border-radius: 50%;
    align-items: center;
    justify-content: center;
}
.ark-hud-layer .ark-element-center {
    width: 65%;
    height: 65%;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 700;
    color: #fff;
    line-height: 1;
}
.ark-hud-layer .ark-unit-hud-head {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
}
.ark-hud-layer .ark-unit-badges { display: flex; gap: 3px; }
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
`;
