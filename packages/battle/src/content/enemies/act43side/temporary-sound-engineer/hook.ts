import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import { forHost } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { deal } from "../../common/elemental-damage.js";

export function neuralInjury(ratio: number): Hooks {
    return Hooks.empty().set(sourceOutput, {
        id: "temporary-sound-engineer/neural-injury",
        priority: 0,
        invoke(battle, { request }, value) {
            const { source, target } = request;
            const owner = source?.get(battle);
            if (
                owner !== undefined &&
                hasOffense(owner) &&
                request.nature !== "LOSS" &&
                !forHost(battle, source).some(
                    (effect) =>
                        effect.lifecycle === "ACTIVE" &&
                        effect.definition.id === "env_act43side[shooting]",
                )
            ) {
                battle = deal(
                    battle,
                    source,
                    target,
                    "NEURAL",
                    resolveAttack(battle, owner) * ratio,
                );
            }

            return { state: battle, value };
        },
    });
}
