import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as hp from "../../../../../core/battle/resource/hp/healing/index.js";
import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { topK } from "../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { forHost } from "../../../../../core/effect/index.js";
import { healFree } from "../../../../../core/effects/protection.js";
import { Hooks } from "../../../../../core/hook.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { hasElemental, resolveMaxEp } from "../../../../../core/unit/capability/elemental/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    hasVitality,
    hpRatio,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export function targets(
    battle: State,
    self: Chestnut,
    range: Parameters["range"],
    epFirst: boolean,
) {
    const direction = self.occupancy.direction;
    if (direction === null) {
        return [];
    }

    const healing = targeting.healing(self)(battle);
    const elemental = targeting.elementHealing(self)(battle);
    const candidates = all(battle)
        .filter(hasTargetable)
        .filter(hasVitality)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inRange(self.position, fromTiles(range, direction)))
        .filter(
            (target) =>
                healing(target) ||
                (elemental(target) &&
                    !forHost(battle, ref(target)).some(
                        (e) => e.lifecycle === "ACTIVE" && e.definition === healFree,
                    )),
        );

    // Healing filters compare absolute available EP, with burst targets treated as full.
    function effectiveEp(target: Unit) {
        if (!hasElemental(target)) {
            return Infinity;
        }

        const maxEp = resolveMaxEp(battle, target);

        return target.elemental.burst === null
            ? Math.min(maxEp, ...Object.values(target.elemental.ep))
            : maxEp;
    }

    return topK(candidates, 1, (a, b) => {
        const hpOrder = hpRatio(a) - hpRatio(b);
        const epOrder = effectiveEp(a) - effectiveEp(b);

        return (epFirst ? epOrder || hpOrder : hpOrder || epOrder) || a.ref.id - b.ref.id;
    }).map(ref);
}

export function outputHooks({ groundScale, skill }: Parameters) {
    return Hooks.empty().set(ep.output, {
        id: "chestnut/elemental-healing",
        priority: 0,
        invoke(state, { request }, amount) {
            const target = request.target.get(state);
            const ground =
                target !== undefined &&
                hasOccupancy(target) &&
                getTile(state.battlefield.map, target.occupancy.tile)?.state.elevation ===
                    "LOWLAND";
            const source = request.source?.get(state);
            const restore =
                skill.type === "RESTORE" &&
                source !== undefined &&
                hasSkill(source) &&
                source.skill.activation?.lifecycle === "ACTIVE";

            return {
                state,
                value: amount * (ground ? groundScale : 1) * (restore ? skill.epScale : 1),
            };
        },
    });
}

interface Snapshot {
    readonly attack: number;
    readonly scale: number;
    readonly ratio: number;
}

export function receive(
    battle: State,
    source: Ref<Chestnut>,
    target: Ref<Unit & Vitality>,
    data: Snapshot,
) {
    const caster = source.get(battle);
    const restore = {
        source: caster === undefined ? null : source,
        target,
        parameters: {
            power: caster === undefined ? data.attack : resolveAttack(battle, caster),
            multiplier: data.scale,
        },
    };
    battle = hp.applyHealing(restore, hp.calculateHealing(battle, restore, null), null).state;

    const current = target.get(battle);
    if (current?.lifecycle !== "ACTIVE" || !hasElemental(current)) {
        return battle;
    }

    const liveSource = source.get(battle);
    const attack = liveSource === undefined ? data.attack : resolveAttack(battle, liveSource);
    const request = {
        source: liveSource === undefined ? null : source,
        target: ref(current),
        parameters: { power: attack * data.ratio * data.scale },
    };

    return ep.applyHealing(request, ep.calculateHealing(battle, request, null), null).state;
}

export const normal = createBolt<Chestnut, Snapshot>("projectile_chr_chnut", 7, receive);

export const focus = createBolt<Chestnut, Snapshot>("projectile_chr_chnut_2", 7, receive);

export const repeat = createBolt<Chestnut, Snapshot>("projectile_chr_chnut_3", 7, receive);
