import { create as modifier } from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    activationStarted,
    activationEnded,
} from "../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    setContribution,
} from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function hooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "istina/scholar";
    const bonus = compose(
        setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: talent.defense })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: talent.speed })],
        }),
    );
    const result = Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state:
                hasVitality(self) && actions.hasAction(self)
                    ? update(battle, ref(self), bonus)
                    : battle,
            value: undefined,
        }),
    });
    if (talent.skillSpeed === 0) {
        return result;
    }

    const skillId = `${id}/skill`;
    const skillBonus = actions.setSpeedContribution({
        id: skillId,
        group: null,
        value: [modifier({ addition: talent.skillSpeed })],
    });
    const remove = actions.removeSpeedContribution(skillId);

    return result
        .set(activationStarted, {
            id: skillId,
            priority: 0,
            invoke(battle, { host, event }) {
                const owner = host.get(battle);

                return {
                    state:
                        owner?.lifecycle === "ACTIVE" &&
                        actions.hasAction(owner) &&
                        event.ref.get(battle)?.lifecycle === "ACTIVE"
                            ? update(battle, ref(owner), skillBonus)
                            : battle,
                    value: undefined,
                };
            },
        })
        .set(activationEnded, {
            id: skillId,
            priority: 0,
            invoke(battle, { host }) {
                const owner = host.get(battle);

                return {
                    state:
                        owner !== undefined &&
                        actions.hasAction(owner) &&
                        owner.skill.activation?.lifecycle !== "ACTIVE"
                            ? update(battle, ref(owner), remove)
                            : battle,
                    value: undefined,
                };
            },
        });
}
