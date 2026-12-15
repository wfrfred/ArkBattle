import type { State } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { distance } from "../../../../../core/battle/targeting/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { slot } from "../attack.js";
import { createHarpoon } from "../harpoon.js";
import type { Module } from "../traction.js";
import * as volley from "../volley.js";
import { ordinary, timing } from "./attack.js";
import type { S1 } from "./parameters.js";
import type { Gladiia } from "./unit.js";

export function createS1(skill: S1, module: Module) {
    const program = replacement.create<object, volley.Volley, Gladiia>({
        ...slot,
        skill,
        normal: {
            ...ordinary,
            prepare(battle, host) {
                const prepared = ordinary.prepare(battle, host);

                return { state: battle, value: { ...prepared.value, data: volley.empty } };
            },
        },
        enhanced: {
            hasTarget: (battle, self) =>
                hasMelee(battle, self, resolveRange(self), ["GROUND", "AIR"]),
            prepare(battle, host) {
                const source = host.get(battle)!;
                const compare = distance(source.position);
                const targets = melee(
                    battle,
                    source,
                    resolveRange(source),
                    1,
                    (a, b) => compare(b, a),
                    ["GROUND", "AIR"],
                );

                return {
                    state: battle,
                    value: {
                        targets,
                        timing: timing(19, 10),
                        hitType: "PHYSICAL",
                        data: volley.empty,
                    },
                };
            },
            onStart: faceTarget,
            output: createHarpoon("projectile_chr_glady_s1", skill, module, 35),
            canFinish: volley.canFinish,
            onEnd: (battle, _host, self) => volley.clear(battle, self),
        },
    });

    const definition: skills.Definition<object, object, Gladiia> = {
        ...program.skill,
        activation: {
            ...program.skill.activation!,
            onEnd(battle, host, self) {
                const execution = host.get(battle)!.action.actions.get(program.action)?.execution;

                return execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(self)
                    ? actions.cancel(battle, ref(execution), "INTERRUPTED")
                    : battle;
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [program.action],
            select: (battle: State) => ({ state: battle, value: [program.action.id] }),
        },
    };
}
