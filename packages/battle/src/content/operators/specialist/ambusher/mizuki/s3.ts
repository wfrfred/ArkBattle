import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { behavior, type Selection } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Mizuki } from "./unit.js";

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    trauma: Parameters["trauma"],
    range: Parameters["range"],
) {
    const opening = startup.create("mizuki/s3-startup", 30);
    const enhanced = { ...trauma, targets: trauma.targets + skill.extraTargets };
    const attack = createPrepared<object, Selection, Mizuki>({
        ...normalMeleeSlot,
        id: "mizuki/s3-attack",
        ...behavior(enhanced, 40, 1, { effect: stun, ticks: skill.stunTicks }),
        afterOutput(battle, host, self) {
            if (self.state.round.data.liveCount >= 3) {
                return battle;
            }

            const unit = host.get(battle)!;
            const power = resolveMaxHp(unit.definition.vitality, unit.vitality) * skill.lossRatio;
            const request = damage.createRequest({
                source: host,
                target: host,
                attackHit: null,
                applyWay: "NONE",
                nature: "LOSS",
                hitRecovery: false,
                parameters: { type: "TRUE", attack: { power } },
            });
            const formula = damage.formula(battle, request, host, {
                exclude: [[damage.sourceFormula, null]],
            });

            return damage.apply(damage.output(formula, { exclude: [[damage.sourceOutput, null]] }))
                .state;
        },
    });

    return mode(skill, trauma, opening, attack, setTiles(skill.range), setTiles(range));
}
