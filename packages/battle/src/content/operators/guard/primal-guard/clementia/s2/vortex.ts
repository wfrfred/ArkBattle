import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as ep from "../../../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import type { WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import { hasElemental } from "../../../../../../core/unit/capability/elemental/index.js";
import * as locomotion from "../../../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { all, optional, update, type Unit } from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import type { Parameters } from "../parameters.js";
import type { Storm } from "./pod.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function current(skill: Skill): effects.Definition<{ readonly nextTick: number }, Unit & Vitality> {
    return {
        id: "clementia/current",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick + TICKS_PER_SECOND }),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/slow`,
                        group: null,
                        value: [modifier({ finalScaler: skill.slow })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/slow`),
                ),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                nextTick: battle.tick + TICKS_PER_SECOND,
            });
            const target = self.ref.host.get(battle)!;
            if (hasElemental(target)) {
                battle = ep.deal(battle, {
                    source: self.source,
                    target: ref(target),
                    attackType: "NORMAL",
                    applyWay: "NONE",
                    nature: "DAMAGE",
                    parameters: { type: "EROSION", power: skill.injury },
                }).state;
            }

            const source = self.source?.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                !hasOffense(source) ||
                ref(self).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: self.source,
                    target: self.ref.host,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.vortexScale,
                        },
                    },
                }),
            ).state;
        },
    };
}

const vortex: projectiles.Definition = { id: "projectile_chr_clemnt_s2_range" };

export function createVortex(
    battle: BattleState,
    source: Unit & Sided,
    active: Ref<skills.Activation<Storm>>,
    position: WorldPosition,
    skill: Skill,
) {
    const field = projectiles.initialize(battle, {
        definition: vortex,
        position,
        side: source.side.value,
        state: {},
    });
    const projectile = ref(field.value);
    battle = skills.setActivationState(field.state, active, { projectile });
    battle = projectiles.add(battle, field.value);
    const inside = targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.5 }]);
    const aura = contactAura(
        "clementia/vortex",
        current(skill),
        (battle) => all(battle).filter(inside),
        (battle, host: Unit & Sided, target): target is Unit & Vitality =>
            targeting.damage(host)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );

    return effects.install(battle, ref(source), aura, {
        source: ref(source),
        scopes: [active, projectile],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: true,
    }).state;
}
