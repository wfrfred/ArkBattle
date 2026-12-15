import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import type { Direction } from "../../../../../../core/geometry/direction.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import {
    hasProfession,
    type SubProfession,
} from "../../../../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../../../../core/unit/capability/deployable/index.js";
import { turn } from "../../../../../../core/unit/capability/facing/index.js";
import { setDirection } from "../../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import { hasRange, setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../../core/unit/index.js";
import { phaseRange } from "../../../../common/unit.js";
import { isLive } from "../../rally-point.js";
import { restore, type Imprint, type Main } from "./flow.js";

// gamedata_const.subProfessionDamageTypePairs 的 PHYSICAL 项，按本地分支名投影。
const physical: ReadonlySet<SubProfession> = new Set([
    "PIONEER",
    "CHARGER",
    "STANDARD_BEARER",
    "TACTICIAN",
    "AGENT",
    "STRATEGIST",
    "DREADNOUGHT",
    "FIGHTER",
    "CENTURION",
    "LORD",
    "INSTRUCTOR",
    "SWORDMASTER",
    "SOLOBLADE",
    "LIBERATOR",
    "REAPER",
    "CRUSHER",
    "EARTHSHAKER",
    "PRIMAL_GUARD",
    "MERCENARY",
    "PROTECTOR",
    "GUARDIAN",
    "ARTS_PROTECTOR",
    "JUGGERNAUT",
    "FORTRESS",
    "DUELIST",
    "PRIMAL_PROTECTOR",
    "SENTRY_PROTECTOR",
    "MARKSMAN",
    "ARTILLERYMAN",
    "FLINGER",
    "HEAVYSHOOTER",
    "DEADEYE",
    "BESIEGER",
    "SPREADSHOOTER",
    "HUNTER",
    "LOOPSHOOTER",
    "SKYBREAKER",
    "ARTIFICER",
    "SUPPORTIVE_RANGER",
    "PUSH_STROKER",
    "HOOKMASTER",
    "AMBUSHER",
    "EXECUTOR",
    "GEEK",
    "MERCHANT",
    "TRAPMASTER",
    "DOLLKEEPER",
    "ALCHEMIST",
    "SKYRANGER",
]);

export function sample(
    battle: BattleState,
    unit: Unit,
    direction: Direction,
    scale: number,
): Imprint | undefined {
    if (
        !hasProfession(unit) ||
        !hasDeployable(unit) ||
        !hasRange(unit) ||
        !blocker.hasBlocker(unit) ||
        !vitality.hasVitality(unit) ||
        !offense.hasOffense(unit) ||
        !actions.hasAction(unit)
    ) {
        return undefined;
    }

    const { profession, deployable } = unit.definition;

    return {
        maxHp: vitality.resolveMaxHp(unit.definition.vitality, unit.vitality) * scale,
        attack: offense.resolveAttack(battle, unit) * scale,
        defense: vitality.resolveDefense(battle, unit) * scale,
        resistance: vitality.resolveResistance(battle, unit) * scale,
        block: blocker.resolveCapacity(unit.definition.blocker, unit.blocker),
        interval: actions.resolveBaseInterval(unit),
        direction,
        range: [[0, 0], ...phaseRange(unit).filter(([x, y]) => x !== 0 || y !== 0)],
        damage: profession.sub !== null && physical.has(profession.sub) ? "PHYSICAL" : "ARTS",
        mode:
            deployable.placement === "MELEE" || deployable.placement === "ALL" ? "MELEE" : "RANGED",
    };
}

export const imprintId = "muelsyse/imprint";

const delta = (addition: number) => ({
    id: imprintId,
    group: null,
    value: [modifier({ addition })],
});

export function applyImprint(
    battle: BattleState,
    host: Ref<Main>,
    copy: Imprint,
    donor: Ref<cards.Card> | null,
) {
    const unit = host.get(battle);
    if (!unit || !isLive(battle, host)) {
        return battle;
    }

    const base = unit.definition;
    battle = skills.setState(battle, ref(unit.skill), {
        enteredAt: unit.skill.state.enteredAt,
        copy,
        donor,
        casts: 0,
    });
    battle = update(
        battle,
        host,
        compose(
            setDirection(copy.direction),
            setTiles(copy.range),
            vitality.setMaxHpContribution(delta(copy.maxHp - base.vitality.maxHp.default)),
            vitality.setContribution(
                "defense",
                delta(copy.defense - base.vitality.defense.default),
            ),
            vitality.setContribution(
                "resistance",
                delta(copy.resistance - base.vitality.resistance.default),
            ),
            offense.setAttackContribution(delta(copy.attack - base.offense.attack.default)),
            actions.setIntervalContribution(delta(copy.interval - base.action.interval.default)),
            blocker.setCapacityContribution({
                id: imprintId,
                group: null,
                value: [{ type: "ADD", value: copy.block - base.blocker.capacity }],
            }),
        ),
    );

    if (!isLive(battle, host)) {
        return battle;
    }

    battle = turn(battle, host, copy.direction === "LEFT" ? "LEFT" : "RIGHT");

    return restore(battle, host);
}
