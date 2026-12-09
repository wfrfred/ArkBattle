import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { isBound } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

import { createAttacks, createNormal, createProjectile, skillTiming, type Mode } from "./attack.js";
import { modeChange } from "./mode.js";

type Aura = ReadonlyMap<Ref<Unit & Vitality>, number>;

type Labyrinth = Extract<Parameters["skill"], { type: "S2" }>;

function advanceAura(
    battle: BattleState,
    host: Ref<Indigo>,
    self: skills.Activation<Aura>,
    skill: Labyrinth,
) {
    const unit = host.get(battle)!;
    const exposed = new Map<Ref<Unit & Vitality>, number>();
    const due: Ref<Unit & Vitality>[] = [];

    for (const target of all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(unit.position, fromTiles(unit.range.tiles, unit.occupancy.direction)),
        )) {
        const identity = ref(target);
        if (!isBound(battle, identity)) {
            continue;
        }

        let nextDamageTick = self.state.get(identity) ?? battle.tick + skill.damageInterval;
        if (battle.tick >= nextDamageTick) {
            nextDamageTick += skill.damageInterval;
            due.push(identity);
        }

        exposed.set(identity, nextDamageTick);
    }

    battle = skills.setActivationState(battle, ref(self), exposed);

    for (const target of due) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (target.get(battle)?.lifecycle !== "ACTIVE") {
            continue;
        }

        const request = damage.createRequest({
            attackHit: null,
            source: host,
            target,
            attackType: "BUFF",
            applyWay: "NONE",
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, source), multiplier: skill.damageScale },
            },
        });
        battle = damage.applyDamage(
            request,
            damage.calculateDamage(battle, request, null),
            null,
        ).state;
    }

    return battle;
}

export function createS2(parameters: Parameters, skill: Labyrinth) {
    const normal = createNormal(parameters);
    const active: Mode = {
        launch: createProjectile(
            "projectile_chr_indigo_s2",
            1,
            parameters.talent === null
                ? null
                : { ...parameters.talent, chance: parameters.talent.chance * skill.chanceScale },
        ),
        timing: skillTiming,
    };
    const action = createAttacks(parameters, (unit) =>
        unit.skill.activation === null ? normal : active,
    );
    const add = actions.setIntervalContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ finalScaler: skill.intervalScale })],
    });
    const remove = actions.removeIntervalContribution(skill.id);
    const switchMode = modeChange(add, () => remove);
    const definition: skills.Definition<object, Aura, Indigo> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: new Map(),
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) => switchMode(battle, host, ref(self)),
            onTick: (battle, host, self) => advanceAura(battle, host, self, skill),
            onEnd: (battle, host) => switchMode(battle, host, null),
        },
    };

    return { action, skill: definition };
}
