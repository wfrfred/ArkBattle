import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { get as getTile, type Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import type { Terrain } from "arkbattle/core/battlefield/map/terrain.js";
import { all as allUnits, ref as unitRef, type Unit } from "arkbattle/core/unit/index.js";
import { hasClassification } from "arkbattle/core/unit/capability/classification/index.js";
import { hasVitality, resolveMaxHp } from "arkbattle/core/unit/capability/vitality/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import {
    currentType as currentElementType,
    damageRatio as elementalDamageRatio,
    getCurrentBurst,
    hasElemental,
    resolveMaxEp,
} from "arkbattle/core/unit/capability/elemental/index.js";
import { usedCapacity } from "arkbattle/core/battle/blocking/index.js";
import { blocker } from "arkbattle/core/unit/capability/blocking/index.js";
import { hasOccupancy } from "arkbattle/core/unit/capability/occupancy/index.js";
import { hasFacing } from "arkbattle/core/unit/capability/facing/index.js";
import { hasLayer } from "arkbattle/core/unit/capability/layer/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import { hasHitbox } from "arkbattle/core/unit/capability/hitbox/capability.js";
import { forHost } from "arkbattle/core/effect/index.js";
import {
    bind,
    cold,
    disarm,
    frozen,
    silence,
    sluggish,
    stun,
} from "arkbattle/core/effects/control.js";
import { liftoff } from "arkbattle/core/effects/liftoff.js";
import { healFree, invincible } from "arkbattle/core/effects/protection.js";
import { camouflage, invisible } from "arkbattle/core/effects/visibility.js";
import { all as allProjectiles } from "arkbattle/core/projectile/index.js";
import { deepsea, hole, infection, mire, normal, smog } from "arkbattle/content/terrain/definition.js";
import type {
    BlockLinkView,
    BoardMapView,
    BoardSnapshot,
    OccupancySlot,
    ProjectileSnapshot,
    TerrainKind,
    TileView,
    UnitRole,
    UnitSide,
    UnitSnapshot,
    UnitStatus,
    UnitVisualKind,
    WorldCoord,
} from "../scene/index.js";

export type UnitLabelResolver = (definitionId: string) => string;

function terrainKind(terrain: Terrain): TerrainKind {
    if (terrain.definition === normal) {
        return "NORMAL";
    }
    if (terrain.definition === hole) {
        return "HOLE";
    }
    if (terrain.definition === infection) {
        return "INFECTION";
    }
    if (terrain.definition === mire) {
        return "MIRE";
    }
    if (terrain.definition === deepsea) {
        return "DEEPSEA";
    }
    if (terrain.definition === smog) {
        return "SMOG";
    }

    return "OTHER";
}

const DEVICE_VISUAL_KINDS: Readonly<Record<string, UnitVisualKind>> = {
    trap_1105_accrate: "CRATE",
    trap_1106_achplat: "PLATFORM",
};

function resolveVisualKind(unit: Unit, role: UnitRole): UnitVisualKind {
    if (role === "OPERATOR") {
        return "OPERATOR";
    }
    if (role === "ENEMY") {
        return "ENEMY";
    }
    if (role === "SUMMON") {
        return "SUMMON";
    }
    if (role === "DEVICE") {
        return DEVICE_VISUAL_KINDS[unit.definition.id] ?? "DEVICE";
    }

    return "OTHER";
}

export function projectMap(map: BattlefieldMap): BoardMapView {
    const tiles: TileView[] = [];

    for (let row = 0; row < map.rows; row++) {
        for (let col = 0; col < map.columns; col++) {
            const tile = getTile(map, [col, row])!;
            tiles.push({
                col,
                row,
                // Devices such as shooting platforms supply their own surface geometry.
                elevation: tile.definition.initial.elevation,
                placement: tile.state.placement,
                terrain: terrainKind(tile.definition.terrain),
                allowsBlocking: tile.state.allowsBlocking,
                walkCost: tile.state.walkCost,
            });
        }
    }

    return {
        rows: map.rows,
        columns: map.columns,
        tiles,
        markers: map.markers.map((marker) => ({
            type: marker.type,
            position: [marker.position[0], marker.position[1]],
        })),
    };
}

function unitRadius(unit: Unit): number {
    if (!hasHitbox(unit)) {
        return 0.28;
    }

    const { shape } = unit.definition.hitbox;
    if (shape.type === "CIRCLE") {
        return Math.max(0.18, shape.radius);
    }
    if (shape.type === "CAPSULE") {
        return Math.max(0.18, shape.radius + shape.halfLength * 0.5);
    }

    return Math.max(0.24, Math.min(shape.halfExtents[0], shape.halfExtents[1]));
}

type FlagStatusKind = Exclude<UnitStatus["kind"], "SHIELD" | "BARRIER">;

function collectStatuses(battle: BattleState, unit: Unit): readonly UnitStatus[] {
    const flags = new Set<FlagStatusKind>();
    const shields: { readonly kind: "SHIELD"; readonly charges: number | null }[] = [];
    let hasUnknownShield = false;
    let barrierTotal = 0;

    for (const effect of forHost(battle, unitRef(unit))) {
        if (effect.lifecycle !== "ACTIVE") {
            continue;
        }
        if (effect.definition === stun) {
            flags.add("STUN");
        } else if (effect.definition === bind) {
            flags.add("BIND");
        } else if (effect.definition === sluggish) {
            flags.add("SLUGGISH");
        } else if (effect.definition === cold.PAIR || effect.definition === cold.REFRESH) {
            flags.add("COLD");
        } else if (effect.definition === frozen.PAIR || effect.definition === frozen.REFRESH) {
            flags.add("FROZEN");
        } else if (effect.definition === silence) {
            flags.add("SILENCE");
        } else if (effect.definition === disarm) {
            flags.add("DISARM");
        } else if (effect.definition === liftoff) {
            flags.add("LIFTOFF");
        } else if (effect.definition === invincible) {
            flags.add("INVINCIBLE");
        } else if (effect.definition === invisible) {
            flags.add("INVISIBLE");
        } else if (effect.definition === camouflage) {
            flags.add("CAMOUFLAGE");
        } else if (effect.definition === healFree) {
            flags.add("HEAL_FREE");
        } else if (effect.definition.id === "mudrock/shield") {
            const layers = (effect.state as { readonly layers?: number }).layers;
            if (typeof layers === "number" && layers > 0) {
                shields.push({ kind: "SHIELD", charges: layers });
            }
        } else if (effect.definition.id === "protection/shield") {
            const charges = (effect.state as { readonly charges?: number }).charges;
            if (typeof charges === "number") {
                if (charges > 0) {
                    shields.push({ kind: "SHIELD", charges });
                }
            } else {
                // External-provider shields (e.g. Roberta's Makeup Machine) do not own the charge counter.
                hasUnknownShield = true;
            }
        } else if (effect.definition.id === "protection/barrier") {
            const amount = (effect.state as { readonly amount?: number }).amount;
            if (typeof amount === "number" && amount > 0) {
                barrierTotal += amount;
            }
        }
    }

    const statuses: UnitStatus[] = [...flags].map((kind) => ({ kind }));
    for (const entry of shields) {
        statuses.push(entry);
    }
    if (hasUnknownShield) {
        statuses.push({ kind: "SHIELD", charges: null });
    }
    if (barrierTotal > 0) {
        statuses.push({ kind: "BARRIER", amount: Math.round(barrierTotal) });
    }

    return statuses;
}

export function unitKeyForId(id: number): string {
    return `unit:${id}`;
}

/**
 * Pure, stateless conversion from a single ArkBattle BattleState into a
 * renderer-agnostic BoardSnapshot. Does not interpolate or hold visual timers.
 */
export function projectBattleSnapshot(
    battle: BattleState,
    resolveLabel: UnitLabelResolver,
): BoardSnapshot {
    const unitPositions = new Map<string, WorldCoord>();
    const units: UnitSnapshot[] = [];

    for (const unit of allUnits(battle)) {
        if (unit.lifecycle !== "ACTIVE") {
            continue;
        }

        const key = unitKeyForId(unit.ref.id);
        unitPositions.set(key, unit.position);

        let side: UnitSide = "NEUTRAL";
        let role: UnitRole = "OTHER";
        let profession: string | null = null;

        if (hasClassification(unit)) {
            const cls = unit.definition.classification;
            side = cls.side;
            role = cls.type;
            if (cls.type === "OPERATOR") {
                profession = cls.profession;
            }
        }

        const occupancySlot: OccupancySlot | null = hasOccupancy(unit)
            ? unit.definition.occupancy.slot
            : null;

        const hp = hasVitality(unit)
            ? {
                  current: unit.vitality.health.hp,
                  max: resolveMaxHp(unit.definition.vitality, unit.vitality),
              }
            : null;

        let sp: UnitSnapshot["sp"] = null;
        if (hasSkill(unit)) {
            const activationDef = unit.skill.definition.activation;
            const currentSp = unit.skill.sp?.value ?? 0;
            const cost = activationDef?.requirement ?? 0;
            const max = unit.skill.definition.sp?.capacity ?? Math.max(1, cost);
            sp = {
                current: currentSp,
                cost,
                max,
                active: unit.skill.activation !== null,
                trigger: activationDef?.trigger ?? null,
            };
        }

        let ep: UnitSnapshot["ep"] = null;
        if (hasElemental(unit)) {
            const maxEp = resolveMaxEp(battle, unit);
            const ratio = elementalDamageRatio(unit, maxEp);
            const burst =
                unit.elemental.burst === null
                    ? undefined
                    : getCurrentBurst(battle, unit.elemental.burst);
            const bursting = burst !== undefined;
            const type = bursting ? burst.state.type : (currentElementType(unit, maxEp) ?? null);
            if (ratio > 0 || bursting) {
                ep = { ratio, type, bursting };
            }
        }

        const block = blocker.hasBlocker(unit)
            ? {
                  current: usedCapacity(battle, unitRef(unit)),
                  capacity: blocker.resolveCapacity(unit.definition.blocker, unit.blocker),
              }
            : null;

        units.push({
            key,
            id: unit.ref.id,
            definitionId: unit.definition.id,
            label: resolveLabel(unit.definition.id),
            side,
            role,
            visualKind: resolveVisualKind(unit, role),
            occupancySlot,
            profession,
            layer: hasLayer(unit) ? unit.layer.type : "GROUND",
            position: unit.position,
            tile: hasOccupancy(unit) ? [unit.occupancy.tile[0], unit.occupancy.tile[1]] : null,
            deployDirection: hasOccupancy(unit) ? unit.occupancy.direction : null,
            horizontalFacing: hasFacing(unit) ? unit.facing.direction : null,
            present: isPresent(unit),
            radius: unitRadius(unit),
            hp,
            sp,
            ep,
            block,
            statuses: collectStatuses(battle, unit),
            draggable: false,
        });
    }

    const links: BlockLinkView[] = [];

    for (const unit of allUnits(battle)) {
        if (unit.lifecycle !== "ACTIVE" || !blocker.hasBlocker(unit)) {
            continue;
        }

        const fromKey = unitKeyForId(unit.ref.id);
        const from = unitPositions.get(fromKey);
        if (from === undefined) {
            continue;
        }

        for (const relation of unit.blocker.relations) {
            const blocked = relation.blocked.get(battle);
            if (blocked === undefined) {
                continue;
            }

            const toKey = unitKeyForId(blocked.ref.id);
            const to = unitPositions.get(toKey);
            if (to !== undefined) {
                links.push({
                    key: `${fromKey}->${toKey}`,
                    from,
                    to,
                });
            }
        }
    }

    const projectiles: ProjectileSnapshot[] = [];

    for (const projectile of allProjectiles(battle)) {
        if (projectile.lifecycle !== "ACTIVE") {
            continue;
        }

        projectiles.push({
            key: `proj:${projectile.id}`,
            position: projectile.position,
            side: projectile.side,
            kind: projectile.definition.id,
        });
    }

    return {
        tick: battle.tick,
        map: projectMap(battle.battlefield.map),
        units,
        projectiles,
        links,
    };
}
