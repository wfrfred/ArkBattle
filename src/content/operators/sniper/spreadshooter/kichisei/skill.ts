import { create as modifier } from "../../../../../core/common/modifier.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { bind, sluggish, stun } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createAttack, type Attachment } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Kichisei } from "./unit.js";

interface Progress {
    readonly count: number;
}

function progress(source: Kichisei) {
    const active = source.skill.activation;

    return active?.lifecycle === "ACTIVE" ? (active as skills.Activation<Progress>) : null;
}

function controlAttachment(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): Attachment<Kichisei> {
    const statuses = [
        { definition: sluggish, ticks: skill.sluggishTicks, resistable: false },
        { definition: bind, ticks: skill.bindTicks, resistable: false },
        { definition: stun, ticks: skill.stunTicks, resistable: true },
    ] as const;

    return (battle, source, target) => {
        const active = progress(source);
        if (active === null) {
            return battle;
        }

        const status = statuses[active.state.count as 0 | 1 | 2];

        return install(battle, target, status.definition, {
            source: ref(source),
            scopes: [],
            enabled: true,
            resistable: status.resistable,
            durable: false,
            expiration: status.resistable
                ? duration(status.ticks)
                : { type: "DEADLINE", tick: battle.tick + status.ticks },
        }).state;
    };
}

export function createSkill(skill: Parameters["skill"], normal: Pick<actions.Definition, "id">) {
    const id = `kichisei/${skill.type.toLowerCase()}`;
    const opening = startup.create(`${id}-opening`, 3);
    const stackBonus = (count: number) =>
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: count * skill.attack })],
        });
    const advance =
        skill.type === "S1"
            ? (count: number) => Math.min(count + 1, skill.maxStacks)
            : (count: number) => (count + 1) % 3;
    const attachments = skill.type === "S1" ? [] : [controlAttachment(skill)];
    const afterStack = skill.type === "S1" ? stackBonus : null;
    const attack = createAttack<Kichisei>(
        id,
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: skill.type === "S1" ? 85 : 90,
            minScale: 0.1,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
        },
        attachments,
        (battle, host) => {
            const active = progress(host.get(battle)!);
            if (active === null) {
                return battle;
            }

            const count = advance(active.state.count);
            if (count === active.state.count) {
                return battle;
            }

            battle = skills.setActivationState(battle, ref(active), { count });

            return afterStack === null ? battle : update(battle, host, afterStack(count));
        },
    );
    const interval = actions.setIntervalContribution({
        id,
        group: null,
        value: [modifier({ addition: skill.intervalTicks })],
    });
    const start = skill.type === "S1" ? interval : compose(interval, stackBonus(1));
    const clear = compose(
        actions.removeIntervalContribution(id),
        offense.removeAttackContribution(id),
    );
    const definition: skills.Definition<object, Progress, Kichisei> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { count: 0 },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, start)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return { attack, opening, skill: definition };
}
