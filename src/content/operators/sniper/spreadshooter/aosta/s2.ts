import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack, type Attachment } from "../attack.js";
import type { Parameters } from "./parameters.js";
import { bleedingAttachment } from "./talent.js";
import type { Aosta } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
    normal: Pick<actions.Definition, "id">,
) {
    const root: Attachment = (battle, source, target) =>
        install(battle, target, bind, {
            source: ref(source),
            scopes: [],
            resistable: false,
            durable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + skill.bindTicks },
            enabled: true,
        }).state;
    const attachments =
        talent === null ? [root] : [root, bleedingAttachment(talent, skill.talentScale)];
    const attack = createAttack(
        "aosta/shadow-spikes",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 90,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 30 }],
        },
        attachments,
    );
    const bonus = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.interval })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(skill.id),
        actions.removeIntervalContribution(skill.id),
    );

    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies SkillDefinition<object, object, Aosta>;

    const select: NonNullable<Aosta["definition"]["action"]["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
    });

    return { attack, skill: definition, select };
}
