import { inCategories, inLayers } from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { perSecondToPerTick } from "../../../../core/tick.js";
import { setIntervalContribution } from "../../../../core/unit/capability/action/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { setSpeedContribution } from "../../../../core/unit/capability/locomotion/index.js";
import {
    hasOffense,
    setAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { hasSkill, modify } from "../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import {
    living,
    removeContribution,
    setContribution,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, compose, entered, ref, update } from "../../../../core/unit/index.js";
import { liberate } from "../../mechanics/confinement.js";
import { rebirth } from "../../mechanics/rebirth.js";
import type { Parameters } from "./parameters.js";

const id = "jesselton/enhance";

function addition(amount: number) {
    return { id, group: null, value: [modifier({ addition: amount })] };
}

export function isKiller(self: Offense) {
    return self.offense.attack.contributions.some((entry) => entry.id === id);
}

export function forms(p: Parameters) {
    const warden = setContribution("resistance", addition(p.resistanceBonus));
    const killer = compose(
        removeContribution("resistance", id),
        setAttackContribution(addition(p.attackBonus)),
        setContribution("defense", addition(p.defenseBonus)),
        setIntervalContribution(addition(p.intervalDelta)),
        setSpeedContribution(addition(perSecondToPerTick(p.speedBonus))),
    );

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (battle, self) => ({
                state: living(self) ? update(battle, ref(self), warden) : battle,
                value: undefined,
            }),
        })
        .merge(
            rebirth({
                ticks: p.rebirthTicks,
                ratio: 1,
                rechargeRatio: 1,
                onStart(battle, host) {
                    const owner = host.get(battle)!;
                    if (!hasSkill(owner) || owner.skill.sp === null) {
                        return battle;
                    }

                    battle = modify(battle, ref(owner), -owner.skill.sp.value, false).state;
                    const self = host.get(battle);
                    if (self?.lifecycle !== "ACTIVE" || !hasOffense(self)) {
                        return battle;
                    }

                    battle = update(battle, ref(self), killer);
                    const targets = all(battle)
                        .filter(living)
                        .filter(side(self.side.value))
                        .filter(isPresent)
                        .filter(inCategories(["DEFAULT"]))
                        .filter(inLayers(["GROUND", "AIR"]))
                        .filter(allowsRestrictions(battle, self))
                        .filter((target) => target.ref !== host)
                        .map(ref)
                        .toArray();

                    for (const target of targets) {
                        battle = liberate(battle, target);
                    }

                    return battle;
                },
            }),
        );
}
