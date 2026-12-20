import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { contains } from "../../../../core/battlefield/map/map.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { impact } from "../../../common/projectiles/event.js";
import { flip } from "../../../terrain/yin-yang.js";
import type { Free } from "./unit.js";

const cross = [
    { type: "BOX", offset: [0, 0], halfExtents: [2.5, 0.5] },
    { type: "BOX", offset: [0, 0], halfExtents: [0.5, 2.5] },
] as const;

function* tiles([x, y]: TilePosition): Generator<TilePosition> {
    yield [x, y];

    for (const d of [-2, -1, 1, 2]) {
        yield [x + d, y];
        yield [x, y + d];
    }
}

interface Shot {
    readonly launcher: Free;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function crossProjectile(multiplier: number): projectiles.Definition<Shot> {
    return {
        id: "projectile_enemy_xi_s",
        onTick: (battle, self) => projectiles.remove(battle, ref(self), "ARRIVED"),
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            const { launcher, power, attackHit } = self.state;
            const host = ref(launcher);
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        host.get(battle) ?? launcher,
                        (rule) => rule === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(self.position, cross))
                .map(ref)
                .toArray();

            battle = impact(battle, self, null);

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const source = host.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: source?.lifecycle === "ACTIVE" ? host : null,
                        killer: host,
                        target,
                        attackHit,
                        attackType: "SPLASH",
                        applyWay: "RANGED",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power:
                                    source?.lifecycle === "ACTIVE"
                                        ? resolveAttack(battle, source)
                                        : power,
                                multiplier,
                            },
                        },
                    }),
                ).state;
            }

            for (const position of tiles(World.toTile(self.position))) {
                if (contains(battle.battlefield.map, position)) {
                    battle = flip(battle, position);
                }
            }

            return battle;
        },
    };
}
