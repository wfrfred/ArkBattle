import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { hatred } from "../../../../common/targeting.js";
import { selectByBlockCapacity } from "../../../common/group-attack.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

function loseHp(battle: BattleState, unit: Unit & vitality.Vitality, ratio: number) {
    const power = vitality.resolveMaxHp(unit.definition.vitality, unit.vitality) * ratio;
    const request = damage.createRequest({
        source: ref(unit),
        target: ref(unit),
        attackHit: null,
        nature: "LOSS",
        applyWay: "NONE",
        hitRecovery: false,
        parameters: { type: "TRUE", attack: { power } },
    });
    const formula = damage.formula(battle, request, request.source, {
        exclude: [[damage.sourceFormula, null]],
    });

    return damage.apply(damage.output(formula)).state;
}

function strike(
    battle: BattleState,
    source: Unit & offense.Offense,
    target: Ref<Unit & vitality.Vitality>,
    attackHit: damage.AttackHit | null,
    multiplier: number,
) {
    return damage.deal(
        battle,
        damage.createRequest({
            source: ref(source),
            target,
            attackHit,
            applyWay: "MELEE",
            parameters: {
                type: "PHYSICAL",
                attack: { power: offense.resolveAttack(battle, source), multiplier },
            },
        }),
    ).state;
}

function groupAttack({ extraScale, lossRatio }: Skill) {
    return create<Specter>({
        id: "specter-the-unchained/s3-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        hitType: "PHYSICAL",
        timing(battle, host) {
            const direction = host.get(battle)!.occupancy.direction;

            return {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 66,
                minScale: 0.1,
                maxScale: null,
                triggers: [
                    {
                        type: "RELEASE",
                        offsetTicks: direction === "UP" || direction === "DOWN" ? 22 : 25,
                    },
                ],
            };
        },
        select: (battle, host) => ({
            state: battle,
            value: selectByBlockCapacity(battle, host.get(battle)!, hatred(battle)),
        }),
        onStart: faceTarget,
        output(battle, host, self) {
            const execution = ref(self);
            const hit = roundHit(self.state.round);

            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    source?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const enemy = target.get(battle);
                if (!enemy || !vitality.living(enemy)) {
                    continue;
                }

                battle =
                    vitality.hpRatio(enemy) >= vitality.hpRatio(source)
                        ? strike(battle, source, target, hit, extraScale)
                        : loseHp(battle, source, lossRatio);
                const current = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    current?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (vitality.canReceiveHp(battle, target)) {
                    battle = strike(battle, current, target, hit, 1);
                }
            }

            return battle;
        },
    });
}

export function createS3(parameters: Skill) {
    const { id, sp, cost, durationTicks, attack, maxHp, intervalTicks } = parameters;
    const opening = startup.create("specter-the-unchained/s3-startup", 10);
    const mode = groupAttack(parameters);
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: intervalTicks })],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: maxHp })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        vitality.removeMaxHpContribution(id),
    );
    const skill: Definition<object, object, Specter> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, start);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, mode)
                    : battle;
            },
            onEnd(battle, host) {
                battle = update(battle, host, clear);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, "normal-attack")
                    : battle;
            },
        },
    };

    return { opening, mode, skill };
}
