import { ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { endActivation } from "../../../../common/actions/paid-cast.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { castSlot, manualCast, type Cast } from "../cast.js";
import { strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Irene } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const cast = createPrepared<object, Cast, Irene>({
        ...castSlot,
        id: "irene/s2-cast",
        applyWay: "MELEE",
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: { activation: ref(active) },
                    targets: melee(
                        battle,
                        source,
                        fromTiles(skill.range, source.occupancy.direction),
                        skill.count,
                    ),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 30,
                        minScale: 0.1,
                        maxScale: null,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return strike(battle, host, ref(self), round.targets, {
                attackHit: roundHit(round),
                family: "SKILL",
                scale: skill.scale,
                levitateTicks: skill.levitateTicks,
                maxWeight: skill.maxWeight,
            });
        },
        onEnd: (battle, _host, self, _action, end) =>
            endActivation(battle, self.state.round.data.activation, end),
    });

    return {
        cast,
        skill: manualCast(skill, cast, {
            startup: null,
            resetCooldown: false,
            accepts(battle, host) {
                const source = host.get(battle)!;

                return hasMelee(battle, source, fromTiles(skill.range, source.occupancy.direction));
            },
        }),
    };
}
