import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasElemental,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import {
    hasOffense,
    resolveAttack,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { contactAura } from "../../../../common/aura.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { projectile } from "../attack.js";
import type { receive } from "../healing.js";
import { orderedTargets, targets } from "../targeting.js";
import { nearby } from "./field.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

function createAura(ratio: number) {
    const pulse: effects.Definition<{ readonly nextTick: number }, Unit & Elemental> = {
        id: "eyjafjalla-the-hvit-aska/ep-pulse",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick + TICKS_PER_SECOND }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                nextTick: battle.tick + TICKS_PER_SECOND,
            });
            const source = self.source?.get(battle);
            if (!source || !hasOffense(source)) {
                return battle;
            }

            return ep.heal(battle, {
                source: ref(source),
                target: self.ref.host,
                parameters: { power: resolveAttack(battle, source) * ratio },
            }).state;
        },
    };

    return contactAura(
        "eyjafjalla-the-hvit-aska/ep-aura",
        pulse,
        nearby,
        (_battle, _source, target): target is Unit & Elemental =>
            living(target) &&
            hasElemental(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    ratio: number,
    direct: typeof receive,
) {
    const opening = startup.create("eyjafjalla-the-hvit-aska/skill-startup", 15);
    const aura = createAura(skill.epRatio);
    const launch = singleTarget.create(projectile("projectile_chr_agoat2_s1"), direct);
    const attack = create<Eyjafjalla>({
        id: "eyjafjalla-the-hvit-aska/double-heal",
        normalAttack: true,
        applyWay: "NONE",
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: targets(battle, self, resolveRange(self), false) };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const unit = host.get(battle)!;
            const recipients = orderedTargets(battle, unit, resolveRange(unit), false).slice(0, 2);

            for (const target of recipients) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    actions.ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, {
                    attack: resolveAttack(battle, source),
                    scale: 1,
                    ratio,
                });
            }

            return battle;
        },
    });
    const bonus = setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition: Definition<object, object, Eyjafjalla> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, bonus), host, attack);

                return effects.install(battle, host, aura, {
                    source: host,
                    scopes: [ref(active)],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, removeAttackContribution(skill.id)),
                    host,
                    "normal-heal",
                ),
        },
    };

    return { skill: definition, attack, opening };
}
