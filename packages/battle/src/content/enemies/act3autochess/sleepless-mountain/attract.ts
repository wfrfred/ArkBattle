import * as targeting from "../../../../core/battle/targeting/index.js";
import * as effects from "../../../../core/effect/index.js";
import { createAttract, disarm } from "../../../../core/effects/abnormal/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasRoute } from "../../../../core/unit/capability/route/index.js";
import { pay } from "../../../../core/unit/capability/skill/index.js";
import { ref } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";
import type { SleeplessMountain } from "./unit.js";

export function attract({
    cost,
    attractRange,
}: Parameters): actions.Definition<object, object, SleeplessMountain> {
    const nearby = circle(attractRange);

    return {
        id: "Attract",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const paid = pay(battle, host, cost);

            return { state: paid.state, value: paid.value.type === "APPLIED" ? {} : null };
        },
        onStart(battle, host, self) {
            battle = reportAction(battle, self);

            return effects.install(battle, host, disarm, {
                source: host,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
        onTick(battle, host, self) {
            const execution = ref(self);
            if (battle.tick - self.startedAtTick >= 150) {
                return actions.finish(battle, execution);
            }

            const owner = host.get(battle)!;
            const movement = createAttract(World.toTile(owner.position));
            const candidates = nearby(battle, owner)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(hasRoute)
                .map(ref);

            for (const target of candidates) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (
                    target.get(battle)?.lifecycle !== "ACTIVE" ||
                    effects
                        .forHost(battle, target)
                        .some(
                            (effect) =>
                                effect.definition.id === movement.id && effect.source === host,
                        )
                ) {
                    continue;
                }

                battle = effects.install(battle, target, movement, {
                    source: host,
                    scopes: [execution],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: true,
                }).state;
            }

            return battle;
        },
    };
}
