import type { AttackHit } from "../../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { isAlive, type Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import * as tracking from "../../../../../common/projectiles/tracking.js";
import * as projectileEvent from "../../../../../common/projectiles/event.js";
import { splashTargets } from "../../targeting.js";
import type { Parameters } from "../parameters.js";
import { createSplashDamage } from "../talent.js";
import type { Ripresa } from "../unit.js";
import * as dot from "./dot.js";

type Target = Unit & Vitality;

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

interface State {
    readonly target: Ref<Target>;
    readonly source: Ref<Ripresa>;
    readonly impactTick: number;
    readonly attackHit: AttackHit;
}

function createProjectile(
    id: string,
    talent: Parameters["talent"],
    skill: Skill,
): projectiles.Definition<State> {
    const splashDamage = createSplashDamage(talent);

    return {
        id,
        target: tracking.target,
        onTick(battle, self) {
            const source = self.state.source.get(battle);
            if (source?.lifecycle !== "ACTIVE" || !isAlive(source)) {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }

            const target = self.state.target.get(battle);
            if (target !== undefined) {
                battle = projectiles.update(battle, ref(self), { position: target.position });
            }

            return battle.tick < self.state.impactTick
                ? battle
                : projectiles.remove(battle, ref(self), "EXPIRED");
        },
        onEnd(battle, self, reason) {
            const { source } = self.state;
            const owner = source.get(battle);
            if (reason === "ELIMINATED" || owner?.lifecycle !== "ACTIVE" || !isAlive(owner)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const targets = splashTargets(battle, owner, self.position, 1.7, true)
                .map(ref)
                .toArray();

            for (const target of targets) {
                const current = source.get(battle);
                if (current?.lifecycle !== "ACTIVE" || !isAlive(current)) {
                    break;
                }

                battle = splashDamage(
                    battle,
                    source,
                    target,
                    "RANGED",
                    skill.scale,
                    targets.length,
                    self.state.attackHit,
                );
                const receiver = target.get(battle);
                const attacker = source.get(battle);
                if (
                    receiver?.lifecycle === "ACTIVE" &&
                    isAlive(receiver) &&
                    attacker?.lifecycle === "ACTIVE" &&
                    isAlive(attacker)
                ) {
                    battle = dot.apply(battle, source, target, skill);
                }
            }

            return battle;
        },
    };
}

export function launcher(talent: Parameters["talent"], skill: Skill) {
    const shots = [36, 48, 60].map((flightTicks, index) => ({
        flightTicks,
        definition: createProjectile(`projectile_chr_liesel_s2_${index + 1}`, talent, skill),
    }));

    return (
        battle: BattleState,
        host: Ref<Ripresa>,
        targetRef: Ref<Target>,
        index: number,
        attackHit: AttackHit,
    ): BattleState => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (source?.lifecycle !== "ACTIVE" || target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
            return battle;
        }

        const { definition, flightTicks } = shots[index]!;
        const initialized = projectiles.initialize<State, object, typeof definition>(battle, {
            definition,
            side: source.side.value,
            position: target.position,
            state: {
                source: host,
                attackHit,
                target: targetRef,
                impactTick: battle.tick + flightTicks,
            },
        });

        return projectileEvent.launch(initialized.state, initialized.value, host);
    };
}
