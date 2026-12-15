import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    resetAttack,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import { hasMeleeTarget, normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import { prepare, reselect, type Round } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Hellagur } from "./unit.js";

const timing: ScaledAttackTiming = {
    type: "SCALED",
    minScale: 0.1,
    maxScale: null,
    beginTicks: 6,
    durationTicks: 38,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
};

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const { id, cost, sp } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        range.setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.forward })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        range.removeForwardExtendContribution(id),
    );
    const attack = createPrepared<session.State, Round, Hellagur>({
        ...normalMeleeSlot,
        id: "hellagur/s3-attack",
        initialize: session.initialize,
        prepare: (battle, host, self) =>
            prepare(battle, host.get(battle)!, session.timing(self.state, timing)),
        onStart: session.faceTargetOnStart,
        onEnd: session.onEnd,
        onRelease: reselect(skill.targets),
        output: (battle, host, self) => strikeTargets(battle, host, self, 1),
    });

    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd(battle, host) {
                const current = host.get(battle)!.action.actions.get(attack)!;
                battle = session.reset(battle, actions.ref(current));

                return resetAttack(update(battle, host, clear), host, normal);
            },
        },
    } satisfies Definition<object, object, Hellagur>;

    const select: NonNullable<actions.CapabilityDefinition<Hellagur>["select"]> = (battle, self) =>
        self.skill.activation?.lifecycle === "ACTIVE"
            ? session.select(battle, self, attack, hasMeleeTarget(battle, self))
            : { state: battle, value: [normal] };

    return { attack, skill: definition, select };
}
