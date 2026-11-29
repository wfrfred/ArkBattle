import type {
    BoardOverlay,
    BoardScene,
    BoardSnapshot,
    FloatingEventTone,
    FloatingEventView,
    ProjectileView,
    SceneEvent,
    UnitView,
    WorldCoord,
} from "../scene/index.js";

interface ActiveFloat {
    readonly id: string;
    readonly position: WorldCoord;
    readonly text: string;
    readonly tone: FloatingEventTone;
    ageSeconds: number;
    readonly durationSeconds: number;
}

const FLOAT_DURATION_SECONDS = 0.85;
const PULSE_DURATION_SECONDS = 0.26;
const FLASH_DURATION_SECONDS = 0.2;

function lerpCoord(from: WorldCoord, to: WorldCoord, alpha: number): WorldCoord {
    return [from[0] + (to[0] - from[0]) * alpha, from[1] + (to[1] - from[1]) * alpha];
}

/**
 * Display-rate presentation state: manages transient visual cues (floating
 * damage/heal popups, attack release pulses, hit flashes) and interpolates
 * between consecutive BoardSnapshots at the browser's actual refresh rate.
 * Explicitly resets on any timeline jump (seek/restart).
 */
export class BoardPresentation {
    private floats: ActiveFloat[] = [];
    private attackPulses = new Map<string, number>();
    private hitFlashes = new Map<string, number>();
    private nextFloatId = 1;

    reset(): void {
        this.floats = [];
        this.attackPulses.clear();
        this.hitFlashes.clear();
    }

    ingestEvents(events: readonly SceneEvent[]): void {
        for (const event of events) {
            switch (event.type) {
                case "FLOATING_TEXT": {
                    const jitterX = (((this.nextFloatId * 37) % 11) - 5) * 0.035;
                    this.floats.push({
                        id: `float-${this.nextFloatId++}`,
                        position: [event.position[0] + jitterX, event.position[1]],
                        text: event.text,
                        tone: event.tone,
                        ageSeconds: 0,
                        durationSeconds: FLOAT_DURATION_SECONDS,
                    });
                    break;
                }

                case "UNIT_HIT":
                    this.hitFlashes.set(event.unitKey, FLASH_DURATION_SECONDS);
                    break;

                case "UNIT_ACTION_RELEASED":
                    this.attackPulses.set(event.unitKey, PULSE_DURATION_SECONDS);
                    break;
            }
        }
    }

    advance(deltaSeconds: number): void {
        const dt = Math.max(0, Math.min(0.1, deltaSeconds));

        for (const item of this.floats) {
            item.ageSeconds += dt;
        }

        this.floats = this.floats.filter((item) => item.ageSeconds < item.durationSeconds);

        for (const [key, remaining] of this.attackPulses) {
            const next = remaining - dt;
            if (next <= 0) {
                this.attackPulses.delete(key);
            } else {
                this.attackPulses.set(key, next);
            }
        }

        for (const [key, remaining] of this.hitFlashes) {
            const next = remaining - dt;
            if (next <= 0) {
                this.hitFlashes.delete(key);
            } else {
                this.hitFlashes.set(key, next);
            }
        }
    }

    composeScene(
        previous: BoardSnapshot,
        current: BoardSnapshot,
        alpha: number,
        overlay: BoardOverlay,
    ): BoardScene {
        const clampedAlpha = Math.max(0, Math.min(1, alpha));

        const prevUnits = new Map<string, { readonly position: WorldCoord; readonly present: boolean }>();

        for (const unit of previous.units) {
            prevUnits.set(unit.key, { position: unit.position, present: unit.present });
        }

        const prevProjectiles = new Map<string, WorldCoord>();

        for (const proj of previous.projectiles) {
            prevProjectiles.set(proj.key, proj.position);
        }

        const interpolatedUnitPositions = new Map<string, WorldCoord>();
        const units: UnitView[] = current.units.map((unit) => {
            const prev = prevUnits.get(unit.key);
            const position =
                prev !== undefined && prev.present && unit.present
                    ? lerpCoord(prev.position, unit.position, clampedAlpha)
                    : unit.position;
            interpolatedUnitPositions.set(unit.key, position);

            return {
                ...unit,
                position,
                attackPulse: Math.min(
                    1,
                    (this.attackPulses.get(unit.key) ?? 0) / PULSE_DURATION_SECONDS,
                ),
                hitFlash: Math.min(1, (this.hitFlashes.get(unit.key) ?? 0) / FLASH_DURATION_SECONDS),
            };
        });

        const projectiles: ProjectileView[] = current.projectiles.map((proj) => {
            const prevPos = prevProjectiles.get(proj.key) ?? proj.position;

            return {
                ...proj,
                position: lerpCoord(prevPos, proj.position, clampedAlpha),
                previousPosition: prevPos,
            };
        });

        const links = current.links.map((link) => {
            const [fromKey, toKey] = link.key.split("->");
            const from = (fromKey !== undefined ? interpolatedUnitPositions.get(fromKey) : undefined) ?? link.from;
            const to = (toKey !== undefined ? interpolatedUnitPositions.get(toKey) : undefined) ?? link.to;

            return { key: link.key, from, to };
        });

        const floatingEvents: FloatingEventView[] = this.floats.map((item) => ({
            id: item.id,
            position: item.position,
            text: item.text,
            tone: item.tone,
            progress: Math.min(1, item.ageSeconds / item.durationSeconds),
        }));

        return {
            tick: current.tick,
            alpha: clampedAlpha,
            map: current.map,
            units,
            projectiles,
            links,
            floatingEvents,
            overlay,
        };
    }
}
