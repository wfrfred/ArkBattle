import * as rng from "../../../../../../core/battle/rng.js";
import { contains } from "../../../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Tile, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import type { ActivationRef } from "../../../../../../core/unit/capability/skill/index.js";
import { createRelease, roundHit } from "../../../../../common/actions/attack.js";
import { attackMode } from "../../mode.js";
import type { Parameters } from "../parameters.js";
import type { Santalla } from "../unit.js";
import { launcher } from "./projectile.js";

interface Rotation {
    readonly activation: ActivationRef | null;
    readonly next: number;
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const launch = launcher(skill);
    const strips = [1, -1, 0].map((y) => skill.range.filter((offset) => offset[1] === y));
    const action = createRelease<Rotation, { tile: TilePosition }, Santalla>({
        id: "santalla/s2-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: { activation: null, next: 0 } }),
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const { tile, direction } = unit.occupancy;
            if (direction === null || unit.skill.activation?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const activation = ref(unit.skill.activation);
            const index = self.state.activation === activation ? self.state.next : 0;
            battle = actions.setState(battle, ref(self), {
                activation,
                next: (index + 1) % strips.length,
            });
            const candidates = strips[index]!.map((offset) =>
                Vec2.add(tile, Tile.rotate(offset, direction)),
            ).filter((site) => contains(battle.battlefield.map, site));
            if (!candidates.length) {
                return { state: battle, value: null };
            }

            const roll = rng.int(battle, candidates.length);

            return {
                state: roll.state,
                value: {
                    data: { tile: candidates[roll.value]! },
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 0,
                        triggers: [{ type: "RELEASE", offsetTicks: 0 }],
                    },
                },
            };
        },
        output: (battle, host, self) =>
            launch(
                battle,
                host,
                Tile.center(self.state.round.data.tile),
                roundHit(self.state.round),
            ),
    });
    const definition = attackMode<Santalla>(
        skill,
        normal,
        action.id,
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        actions.removeIntervalContribution(skill.id),
    );

    return { action, definition };
}
