import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import type { Query } from "../../../../../core/common/query.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import * as abnormal from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { strikeTargets } from "../../../common/attack.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { RageIronhide } from "./unit.js";

type Host = Blocker & Occupancy & Range;

function targets(battle: BattleState, source: Unit & Host) {
    const count = Math.max(1, blocker.resolveCapacity(source.definition.blocker, source.blocker));
    const allows = allowsRestrictions(battle, source);

    function candidates(units: Query<Unit>) {
        return units
            .filter(vitality.living)
            .filter(isPresent)
            .filter(hasSide)
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter((unit) => unit.ref !== source.ref && allows(unit));
    }

    return candidates(blockedUnits(battle, ref(source)))
        .concat(() =>
            topK(
                candidates(all(battle)).filter(
                    targeting.inRange(source.position, resolveRange(source)),
                ),
                count,
                hatred(battle),
            ),
        )
        .distinct(ref)
        .take(count)
        .map(ref)
        .toArray();
}

const immunities = [
    abnormal.frozenImmunity,
    abnormal.silenceImmunity,
    abnormal.stunImmunity,
    abnormal.levitateImmunity,
    abnormal.dozeImmunity,
    abnormal.sleepImmunity,
];

export function createS1(skill: Parameters["skill"], normal: string) {
    const action = create<Host & offense.Offense>({
        id: "rage-ironhide/s1-attack",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: timing(30, 12),
        onStart: faceTarget,
        select: (battle, host) => ({ state: battle, value: targets(battle, host.get(battle)!) }),
        output: (battle, host, self) => strikeTargets(battle, host, self, 1),
    });
    const { id, cost, sp, durationTicks } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.maxHp })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        vitality.removeMaxHpContribution(id),
    );
    const definition: Definition<object, object, RageIronhide> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = update(battle, host, bonus);

                for (const immunity of immunities) {
                    if (active.get(battle)?.lifecycle !== "ACTIVE") {
                        return battle;
                    }

                    battle = install(battle, host, immunity, {
                        source: host,
                        scopes: [active],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state;
                }

                return active.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return { action, skill: definition };
}
