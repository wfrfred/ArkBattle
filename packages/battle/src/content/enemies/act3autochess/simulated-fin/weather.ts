import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { topK } from "../../../../core/common/collection/order.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { impact, launch } from "../../../common/projectiles/event.js";
import { hatred } from "../../../common/targeting.js";
import { deal as injure } from "../../common/elemental-damage.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Enhanced } from "./parameters.js";

const cross = [
    { type: "BOX", offset: [0, 0], halfExtents: [2.5, 0.5] },
    { type: "BOX", offset: [0, 0], halfExtents: [0.5, 2.5] },
] as const;

function targets(battle: BattleState, source: Unit & Sided) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

function crowded(battle: BattleState, source: Unit & Sided) {
    const candidates = targets(battle, source);
    if (!candidates.some(targeting.inLayers(["GROUND"]))) {
        return [];
    }

    const positions = candidates.map((unit) => World.toTile(unit.position)).toArray();
    const { map } = battle.battlefield;
    const best: TilePosition[] = [];
    let max = 1;

    for (let y = 0; y < map.rows; y++) {
        for (let x = 0; x < map.columns; x++) {
            const tile = get(map, [x, y])!.state;
            if (tile.placement === "NONE" || tile.passability === "NONE") {
                continue;
            }

            const count = positions.filter(
                ([cx, cy]) => Math.abs(x - cx) + Math.abs(y - cy) <= 1,
            ).length;
            if (count > max) {
                max = count;
                best.length = 0;
            }
            if (count === max) {
                best.push([x, y]);
            }
        }
    }

    return best;
}

interface Thunder {
    readonly launcher: Unit & Sided & Offense;
    readonly power: number;
    readonly hitAt: number;
    readonly expiresAt: number;
}

export function weather({ intervalTicks, multiplier, epRatio }: Enhanced["weather"]) {
    const thunder: projectiles.Definition<Thunder> = {
        id: "projectile_enemy_aceel_thurder",
        onTick(battle, self) {
            const { launcher, power, hitAt, expiresAt } = self.state;
            if (battle.tick >= expiresAt) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (battle.tick !== hitAt) {
                return battle;
            }

            const host = ref(launcher);
            const source = host.get(battle);
            const [victim] = topK(
                targets(battle, source ?? launcher).filter(targeting.inRange(self.position, cross)),
                1,
                hatred(battle),
            );
            battle = impact(battle, self, victim ? ref(victim) : null);

            if (!victim) {
                return battle;
            }

            const active = source?.lifecycle === "ACTIVE";
            const target = ref(victim);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: active ? host : null,
                    killer: host,
                    target,
                    nature: "ENVIRONMENT",
                    attackHit: null,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: active ? resolveAttack(battle, source) : power,
                            multiplier,
                        },
                    },
                }),
            ).state;
            const current = host.get(battle);

            return current?.lifecycle === "ACTIVE"
                ? injure(battle, host, target, "NEURAL", resolveAttack(battle, current) * epRatio)
                : injure(battle, null, target, "NEURAL", power * epRatio);
        },
    };

    return periodicPassive("simulated-fin/weather", intervalTicks, (battle, launcher) => {
        if (!hasSide(launcher) || !hasOffense(launcher)) {
            return battle;
        }

        const tiles = crowded(battle, launcher);
        if (!tiles.length) {
            return battle;
        }

        const selected = rng.sample(battle, tiles, 1);
        const created = projectiles.initialize(selected.state, {
            definition: thunder,
            position: selected.value[0]!,
            side: launcher.side.value,
            state: {
                launcher,
                power: resolveAttack(selected.state, launcher),
                hitAt: battle.tick + secondsToTicks(0.15),
                expiresAt: battle.tick + secondsToTicks(3),
            },
        });

        return launch(created.state, created.value, ref(launcher));
    });
}
