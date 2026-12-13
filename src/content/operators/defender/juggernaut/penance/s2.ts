import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { install } from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Penance } from "./unit.js";

const firstPulse = secondsToTicks(0.9);

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: string,
): Definition<object, object, Penance> {
    const protection = shelter(skill.shelter);
    const range = fromTiles(skill.range, "RIGHT");

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = install(battle, host, protection, {
                    source: host,
                    scopes: [ref(self)],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, normal)
                    : battle;
            },
            onTick(battle, host, self) {
                const elapsed = battle.tick - self.startedAtTick;
                if (elapsed < firstPulse || (elapsed - firstPulse) % TICKS_PER_SECOND !== 0) {
                    return battle;
                }

                const owner = host.get(battle)!;
                const targets = all(battle)
                    .filter(targeting.damage(owner)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(targeting.inRange(Tile.center(World.toTile(owner.position)), range))
                    .map(ref)
                    .toArray();

                for (const target of targets) {
                    const source = host.get(battle);
                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        ref(self).get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    const request = damage.createRequest({
                        source: host,
                        target,
                        applyWay: "NONE",
                        attackHit: null,
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: resolveAttack(battle, source),
                                multiplier: skill.attackScale,
                            },
                        },
                    });
                    battle = damage.deal(battle, request).state;
                }

                return battle;
            },
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    };
}
