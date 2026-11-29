import { ref } from "../../../../../core/common/ref.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { createRng } from "../../../../../core/common/rng.js";
import { install } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, bind } from "../../../../../core/effects/control.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import { create as createAttack } from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { groundDefaultRangeCandidates } from "../../../targeting.js";
import type { Parameters } from "./parameters.js";
import { poison } from "./poison.js";
import type { Ethan } from "./unit.js";

export function create(parameters: Parameters) {
    const { skill, talent } = parameters;
    const toxin = skill.type === "POISON" ? poison(skill.poisonDamage) : null;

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
            const self = host.get(battle);
            const targets =
                self === undefined
                    ? []
                    : [...groundDefaultRangeCandidates(battle, self, self.range.tiles)]
                          .sort((a, b) => a.ref.id - b.ref.id)
                          .map(ref);

            return { state: battle, value: targets };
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
                if (toxin !== null && skill.type === "POISON") {
                    battle = install(battle, ref(unit), toxin, {
                        source: host,
                        scopes: [],
                        expiration: { type: "DEADLINE", tick: battle.tick + skill.poisonTicks },
                        enabled: true,
                    }).state;
                }

                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (talent !== null) {
                    const active =
                        skill.type === "BIND" && current.skill.activation?.lifecycle === "ACTIVE";
                    const rng = createRng(battle.execution.rngState);
                    const triggered = rng.chance(
                        Math.min(1, talent.chance * (active ? skill.talentScale : 1)),
                    );
                    battle = replaceIn(battle, ["execution", "rngState"], rng.state());

                    if (triggered) {
                        battle = install(battle, target, bind, {
                            source: host,
                            scopes: [],
                            expiration: { type: "DEADLINE", tick: battle.tick + talent.bindTicks },
                            enabled: true,
                        }).state;
                    }
                }
                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = normalAttack(battle, host, target, "MELEE", "PHYSICAL").state;
            }

            return battle;
        },
    });
}
