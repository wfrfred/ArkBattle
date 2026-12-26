import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { side, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { deal } from "../../common/elemental-damage.js";
import { periodicPassive } from "../../common/periodic.js";
import { enemyId, type Parameters } from "./parameters.js";

export function pulse(
    battle: BattleState,
    source: Unit & Sided & Offense,
    radius: number,
    scale: number,
    ratio: number,
) {
    const host = ref(source);
    const targets = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref)
        .toArray();

    for (const target of targets) {
        const current = host.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            break;
        }

        const power = resolveAttack(battle, current);
        battle = damage.deal(
            battle,
            damage.createRequest({
                source: host,
                target,
                attackHit: null,
                applyWay: "MELEE",
                parameters: { type: "ARTS", attack: { power, multiplier: scale } },
            }),
        ).state;
        battle = deal(
            battle,
            host.get(battle) === undefined ? null : host,
            target,
            "NECROSIS",
            power * ratio,
        );
    }

    return battle;
}

const id = "ensemble";

interface State {
    readonly bonuses: Pick<Parameters, "attackSpeedBonus" | "attackBonus" | "moveSpeedBonus">;
    readonly passion: boolean;
    readonly hits: number;
    readonly retaliating: boolean;
}

function prepare(state: BattleState) {
    return { state, value: {} };
}

function isEnsemble(ability: action.Action): ability is action.Action<State> {
    return ability.definition.prepare === prepare;
}

export function ensembleAction(self: action.ActionCapability) {
    const ability = self.action.actions.get(id);

    return ability && isEnsemble(ability) ? ability : undefined;
}

export function isPassionate(self: action.ActionCapability) {
    return ensembleAction(self)?.state.passion;
}

export function ensemble({
    passionRatio,
    depressionRatio,
    attackSpeedBonus,
    attackBonus,
    moveSpeedBonus,
}: Parameters): action.Definition<State, object, Sided & Offense> {
    const bonuses = { attackSpeedBonus, attackBonus, moveSpeedBonus };

    return {
        id,
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({
            state,
            value: { bonuses, passion: true, hits: 0, retaliating: false },
        }),
        prepare,
        onStart(battle, _host, self, ability) {
            return reportAction(
                battle,
                self,
                1,
                ability.get(battle)!.state.passion ? "PassionSkill" : "DepassionSkill",
            );
        },
        onTick(battle, host, self, ability) {
            const source = host.get(battle)!;
            const { passion } = ability.get(battle)!.state;
            battle = pulse(
                battle,
                source,
                passion ? 0.8 : 1.6,
                1,
                passion ? passionRatio : depressionRatio,
            );

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? action.finish(battle, ref(self))
                : battle;
        },
    };
}

export const synchronize = periodicPassive(
    "reverberation/ensemble",
    TICKS_PER_SECOND,
    (battle, unit) => {
        if (
            !skills.hasSkill(unit) ||
            !skills.hasSp(unit) ||
            unit.skill.sp.value < skills.resolveSpCapacity(battle, unit)
        ) {
            return battle;
        }

        const performers = all(battle)
            .filter(side("ENEMY"))
            .filter((other) => other.definition.id === enemyId)
            .map(ref)
            .toArray();

        for (const host of performers) {
            const performer = host.get(battle);
            if (
                performer === undefined ||
                !action.hasAction(performer) ||
                !skills.hasSkill(performer) ||
                !skills.hasSp(performer)
            ) {
                continue;
            }

            const ability = ensembleAction(performer);
            if (!ability) {
                continue;
            }

            const started = action.start(battle, ref(ability));
            battle =
                started.value === null
                    ? started.state
                    : action.advance(started.state, started.value);
            const owner = ref(performer).get(battle);
            if (owner !== undefined && skills.hasSp(owner)) {
                battle = skills.modify(battle, ref(owner), -owner.skill.sp.value, true).state;
            }
        }

        return battle;
    },
);
