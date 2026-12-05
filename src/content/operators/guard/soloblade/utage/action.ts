import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import {
    create as createAttack,
    faceTarget,
    type Definition,
} from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Utage } from "./unit.js";

export function create(parameters: Parameters) {
    const output: Definition<object, object, Utage>["output"] =
        parameters.skill.type === "S2"
            ? (battle, host, self) =>
                  normalAttack(
                      battle,
                      host,
                      self.state.targets[0],
                      "MELEE",
                      host.get(battle)!.skill.activation?.lifecycle === "ACTIVE"
                          ? "ARTS"
                          : "PHYSICAL",
                  ).state
            : (battle, host, self) =>
                  normalAttack(battle, host, self.state.targets[0], "MELEE", "PHYSICAL").state;

    return createAttack<Utage>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            durationTicks: 36,
            minScale: 0,
            maxScale: null,
        },
        select(battle, host) {
            const self = host.get(battle);

            return {
                state: battle,
                value:
                    self === undefined
                        ? []
                        : selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
            };
        },
        onStart: faceTarget,
        output,
    });
}
