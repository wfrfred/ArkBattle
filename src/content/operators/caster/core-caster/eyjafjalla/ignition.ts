import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createWithState, faceTarget, type Attack } from "../../../../common/actions/attack.js";
import { createProjectile, launch } from "./ignition-projectile.js";
import { normalTiming, selectNormalTargets } from "./normal.js";
import { releaseNormal } from "./projectile.js";
import type { Ignition, Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

type Shot =
    | { readonly type: "STARTING" | "NORMAL" }
    | { readonly type: "IGNITION"; readonly activation: skills.ActivationRef };

export function createIgnition(parameters: Parameters, ignition: Ignition) {
    const projectile = createProjectile(ignition, parameters.penetration);
    const action: Attack<object, Shot, Eyjafjalla> = createWithState<object, Shot, Eyjafjalla>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: normalTiming,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({ state: battle, value: { type: "STARTING" } }),
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value:
                    unit === undefined ? [] : selectNormalTargets(battle, unit, parameters.range),
            };
        },
        onStart(battle, host, shot) {
            battle = faceTarget(battle, host, shot);
            const unit = host.get(battle);
            if (unit?.lifecycle !== "ACTIVE" || ref(shot).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const activation = skills.activate(battle, ref(unit.skill), null);
            const current = ref(shot).get(activation.state);
            if (current?.lifecycle !== "ACTIVE") {
                return activation.value === null
                    ? activation.state
                    : skills.finish(activation.state, activation.value);
            }

            return actions.setExecutionState(activation.state, ref(shot), {
                ...current.state,
                data:
                    activation.value === null
                        ? { type: "NORMAL" }
                        : { type: "IGNITION", activation: activation.value },
            });
        },
        output(battle, host, shot) {
            const target = shot.state.targets[0];

            return shot.state.data.type === "IGNITION"
                ? launch(battle, host, target, projectile)
                : releaseNormal(battle, host, target, parameters);
        },
        onEnd(battle, _host, shot) {
            return shot.state.data.type === "IGNITION"
                ? skills.finish(battle, shot.state.data.activation)
                : battle;
        },
    });

    const skill: skills.Definition<object, object, Eyjafjalla> = {
        id: ignition.id,
        sp: ignition.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: ignition.trigger,
            requirement: ignition.cost,
            cost: ignition.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                return (
                    host.get(battle)?.action.actions.get(action)?.execution?.state.data.type ===
                    "STARTING"
                );
            },
        },
    };

    return { action, skill };
}
