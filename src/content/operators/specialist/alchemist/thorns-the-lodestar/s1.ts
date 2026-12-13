import type { State as BattleState } from "../../../../../core/battle/index.js";
import { hpRatio } from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    setContribution,
    removeContribution,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { attachEffects, fixed, installContact, launch } from "../alchemy-unit.js";
import { normal, slot, type ThrowSample } from "../attack.js";
import { regeneration } from "../regeneration.js";
import { projectile, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { allies, extension } from "./talent.js";
import type { Thorns } from "./unit.js";

function defense(addition: number): Definition<object, Unit & Vitality> {
    return {
        id: "thorns-the-lodestar/defense",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ addition })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };
}

function select(battle: BattleState, unit: Thorns) {
    return topK(allies(battle, unit, true), 1, (a, b) => hpRatio(a, b) || b.ref.id - a.ref.id)[0];
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    parameters: Parameters,
) {
    const bonus = defense(skill.defense);
    const toss = launch(
        {
            id: "projectile_chr_thorn2_s1",
            speed: 10,
            durationTicks: skill.durationTicks,
            cacheScale: parameters.cacheScale,
            area: fixed([{ type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] }]),
            layers: ["GROUND", "AIR"],
            recipients: "ALLIES",
        },
        attachEffects(
            (battle, field, target) => installContact(battle, field, target, bonus),
            (battle, field, target) =>
                installContact(
                    battle,
                    field,
                    target,
                    regeneration(
                        "thorns-the-lodestar/regeneration",
                        field.state.attack * skill.recovery,
                    ),
                ),
        ),
    );

    return replacement.create<object, ThrowSample, Thorns>({
        ...slot,
        skill,
        normal: normal<Thorns, replacement.Round<ThrowSample>>(projectile, timing(15)),
        enhanced: {
            hasTarget: (battle, unit) => select(battle, unit) !== undefined,
            prepare(battle, host) {
                const target = select(battle, host.get(battle)!);

                return {
                    state: battle,
                    value:
                        target === undefined
                            ? null
                            : {
                                  hitType: null,
                                  targets: [ref(target)],
                                  timing: timing(18),
                                  data: { destination: target.position },
                              },
                };
            },
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self) {
                const unit = host.get(battle)!;
                const { targets, data } = self.state.round;
                const destination = World.toTile(
                    targets[0].get(battle)?.position ?? data.destination,
                );

                return toss(
                    battle,
                    host,
                    destination,
                    resolveAttack(battle, unit),
                    extension(battle, unit, parameters),
                ).state;
            },
        },
    });
}
