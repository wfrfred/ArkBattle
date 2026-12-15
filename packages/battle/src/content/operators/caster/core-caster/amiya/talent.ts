import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { sourceApplied } from "../../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSkill, modify } from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function absorption(talent: Parameters["absorption"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "amiya/emotional-absorption";

    return Hooks.empty()
        .set(sourceApplied, {
            id,
            priority: 0,
            invoke(battle, { request }) {
                const source = request.source?.get(battle);
                const target = request.target.get(battle);
                if (
                    source !== undefined &&
                    hasSkill(source) &&
                    target !== undefined &&
                    living(target)
                ) {
                    battle = modify(battle, ref(source), talent.hit, false).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(targetKilled, {
            id,
            priority: 0,
            invoke(battle, { killer }) {
                const source = killer?.get(battle);

                return {
                    state:
                        source !== undefined && hasSkill(source)
                            ? modify(battle, ref(source), talent.kill, false).state
                            : battle,
                    value: undefined,
                };
            },
        });
}
