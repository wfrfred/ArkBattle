import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { create, resetAttack } from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import * as startup from "../../../../common/actions/startup.js";
import { artsOutput } from "../attack.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { VinaVictoria } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

export function recovery({ speed, threshold }: Pick<Skill, "speed" | "threshold">) {
    const increase = [modifier({ addition: speed })];

    return (count: (battle: BattleState) => number) =>
        skills.setSpContribution("recoverySpeed", {
            id: "vina-victoria/s2-recovery",
            group: null,
            value: (battle) => (count(battle) >= threshold ? increase : []),
        });
}

export function createS2(skill: Skill, normalAttackId: string, range: Parameters["range"]) {
    const opening = startup.create("vina-victoria/s2-startup", 15);
    const attack = create<VinaVictoria>({
        id: "vina-victoria/s2-attack",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: timing(15),
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: melee(battle, source, resolveRange(source), skill.targets),
            };
        },
        onStart: (battle, host) =>
            turn(battle, host, host.get(battle)!.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT"),
        output: artsOutput,
    });
    const { id, cost, sp } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setTiles(skill.range),
    );
    const clear = compose(offense.removeAttackContribution(id), setTiles(range));
    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normalAttackId),
        },
    } satisfies skills.Definition<object, object, VinaVictoria>;

    return { attack, opening, skill: definition };
}
