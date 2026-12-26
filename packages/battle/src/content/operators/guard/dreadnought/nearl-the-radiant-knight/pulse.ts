import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    deploymentOf,
    hasProfessionDefinition,
    hasTagsDefinition,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

// The deployment record fixes the same prefix for entry and rebirth, even after nested deployments.
export function hasCombo(battle: BattleState, owner: Unit, at: "ENTRY" | "CURRENT") {
    const deployment = deploymentOf(owner);
    if (deployment === null) {
        return false;
    }

    const { history } = deployment.get(battle)!;
    const end =
        at === "CURRENT" ? history.length : history.findIndex((entry) => entry.unit === ref(owner));

    for (let i = end - 1; i >= 0; i--) {
        const definition = history[i]!.card.get(battle)!.unitDefinition;
        if (
            !hasProfessionDefinition(definition) ||
            definition.profession.base === "TOKEN" ||
            definition.profession.base === "TRAP"
        ) {
            continue;
        }

        return hasTagsDefinition(definition) && definition.tags.groups.includes("kazimierz");
    }

    return false;
}

export function groundTargets(battle: BattleState, source: Unit & Sided) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
}

export function pulse(
    battle: BattleState,
    source: Ref<Unit & Sided & Offense>,
    owner: Ref<Unit & Offense>,
    { range, scale, stunTicks }: NonNullable<Parameters["appearance"]>,
    combo: boolean,
    primaryScale = scale,
) {
    const caster = source.get(battle);
    if (caster?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const targets = groundTargets(battle, caster)
        .filter(targeting.inRange(caster.position, fromTiles(range, "RIGHT")))
        .map(ref)
        .toArray();

    for (const target of targets) {
        for (let hit = 0; hit < (combo ? 2 : 1); hit++) {
            const attacker = source.get(battle);
            const currentOwner = owner.get(battle);
            if (attacker?.lifecycle !== "ACTIVE" || currentOwner?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (!canReceiveHp(battle, target)) {
                break;
            }

            const attack =
                hit === 0
                    ? { power: resolveAttack(battle, attacker), multiplier: primaryScale }
                    : { power: resolveAttack(battle, currentOwner), multiplier: scale };
            const request = damage.createRequest({
                source,
                target,
                attackHit: null,
                applyWay: "MELEE",
                parameters: { type: "TRUE", attack },
            });
            battle = damage.deal(battle, request).state;
        }
        if (canReceiveHp(battle, target) && source.get(battle)?.lifecycle === "ACTIVE") {
            battle = install(battle, target, stun, {
                source,
                scopes: [],
                expiration: duration(stunTicks),
                resistable: true,
                durable: false,
                enabled: true,
            }).state;
        }
    }

    return battle;
}
