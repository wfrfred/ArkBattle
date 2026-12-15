import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createNormal, type HighlandTrigger } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Zima } from "./unit.js";

export function createS2(
    count: (source: Zima) => number,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    { trait, fury }: Parameters,
) {
    const { id, cost, sp } = skill;
    const opening = startup.create("zima-the-raging-tide/s2-startup", 15);
    const recover: HighlandTrigger = (battle, host, count) =>
        skills.modify(battle, host, count * skill.spPerHighland, false).state;
    const attack = createNormal("zima-the-raging-tide/s2-attack", 20, trait, fury, count, recover);
    const definition: skills.Definition<object, object, Zima> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: (battle, host) => ({
                state: {},
                duration: host.get(battle)!.skill.activated
                    ? { type: "INFINITE" }
                    : { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const bonus = self.duration.type === "INFINITE" ? skill.second : skill.first;
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(skill.range),
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: bonus.attack })],
                        }),
                        vitality.setContribution("defense", {
                            id,
                            group: null,
                            value: [modifier({ multiplier: bonus.defense })],
                        }),
                    ),
                );

                return resetAttack(battle, host, attack);
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(host.get(battle)!.definition.range.tiles),
                        offense.removeAttackContribution(id),
                        vitality.removeContribution("defense", id),
                    ),
                );

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { opening, attack, skill: definition, recover };
}
