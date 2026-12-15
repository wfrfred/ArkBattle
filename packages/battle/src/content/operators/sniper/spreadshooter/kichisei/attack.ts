import type { Ref } from "../../../../../core/common/ref.js";
import type { ExecutionCallback } from "../../../../../core/unit/capability/action/index.js";
import type { Activation } from "../../../../../core/unit/capability/skill/index.js";
import type { State, SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createAttack, createPreparedAttack, type Attachment } from "../attack.js";
import type { Kichisei } from "./unit.js";

export interface ActivationBinding<A extends object> {
    readonly activation: Ref<Activation<A>> | null;
}

export interface ActivationRound<A extends object> {
    readonly activation: Ref<Activation<A>>;
}

function timing(durationTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        minScale: 0.1,
        maxScale: null,
        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    };
}

export function createNormal() {
    return createAttack("normal-attack", timing(70), []);
}

export function createSkillAttack<A extends object>(
    id: string,
    durationTicks: number,
    attachments: readonly Attachment<Kichisei, ActivationRound<A>>[],
    afterOutput: ExecutionCallback<ActivationBinding<A>, State<ActivationRound<A>>, Kichisei>,
) {
    return createPreparedAttack<ActivationBinding<A>, ActivationRound<A>, Kichisei>({
        id,
        timing: timing(durationTicks),
        initialize: (battle) => ({ state: battle, value: { activation: null } }),
        prepareData(battle, { activation }) {
            return activation !== null && activation.get(battle)?.lifecycle === "ACTIVE"
                ? { activation }
                : null;
        },
        attachments,
        afterOutput,
    });
}
