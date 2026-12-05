import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { createRng } from "../../../../../core/common/rng.js";
import { install } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, bind } from "../../../../../core/effects/abnormal/index.js";
import {
    hasVitality,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack } from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { groundDefaultRangeCandidates } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { poison } from "./poison.js";
import type { Ethan } from "./unit.js";

type Attachment = (battle: BattleState, source: Ethan, target: Ref<Unit & Vitality>) => BattleState;

function poisonAttachment(skill: Extract<Parameters["skill"], { type: "S1" }>): Attachment {
    const toxin = poison(skill.poisonDamage);

    return (battle, source, target) =>
        install(battle, target, toxin, {
            source: ref(source),
            scopes: [],
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + skill.poisonTicks },
            enabled: true,
        }).state;
}

function bindAttachment(
    talent: NonNullable<Parameters["talent"]>,
    chance: (source: Ethan) => number,
): Attachment {
    return (battle, source, target) => {
        const rng = createRng(battle.execution.rngState);
        const triggered = rng.chance(Math.min(1, chance(source)));
        battle = replaceIn(battle, ["execution", "rngState"], rng.state());

        return triggered
            ? install(battle, target, bind, {
                  source: ref(source),
                  scopes: [],
                  resistable: false,
                  expiration: { type: "DEADLINE", tick: battle.tick + talent.bindTicks },
                  enabled: true,
              }).state
            : battle;
    };
}

export function create(parameters: Parameters) {
    const { skill, talent } = parameters;
    const attachments: Attachment[] = [];
    if (skill.type === "S1") {
        attachments.push(poisonAttachment(skill));
    }
    if (talent !== null) {
        const chance =
            skill.type === "S2"
                ? (source: Ethan) =>
                      talent.chance *
                      (source.skill.activation?.lifecycle === "ACTIVE" ? skill.talentScale : 1)
                : () => talent.chance;
        attachments.push(bindAttachment(talent, chance));
    }

    return createAttack<Ethan>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            releaseTicks: 19,
            durationTicks: 105,
            minScale: 0,
            maxScale: 1,
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: [...groundDefaultRangeCandidates(battle, self, self.range.tiles)]
                    .sort((a, b) => a.ref.id - b.ref.id)
                    .map(ref),
            };
        },
        output(battle, host, self) {
            const identity = ref(self);

            for (const target of self.state.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const unit = target.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || !hasVitality(unit) || !isAlive(unit)) {
                    continue;
                }
                // The poison and bind attachments only update the target's Effect and movement facts.
                for (const attach of attachments) {
                    battle = attach(battle, source, ref(unit));
                }

                battle = normalAttack(battle, host, target, "MELEE", "PHYSICAL").state;
            }

            return battle;
        },
    });
}
