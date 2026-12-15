import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import { candidates, launcher, targets, type Shooter } from "../attack.js";

export type Gunner = Shooter & ActionCapability<Gunner> & SkillCapability<Gunner>;

const slot = { normalAttack: true, applyWay: "RANGED", period: { type: "ATTACK_SPEED" } } as const;

export function timing(durationTicks: number, offsetTicks: number): attack.ScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export const typewriterTiming = timing(48, 2);

function output(launch: ReturnType<typeof launcher>): attack.AttackDefinition<Gunner>["output"] {
    return (battle, host, self) =>
        launch(battle, host, self.state.round.targets[0], {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: attack.roundHit(self.state.round),
        });
}

export function createNormal(arcY: number | null) {
    const first: attack.ScaledAttackTiming = {
        ...timing(48, 4),
        beginTicks: 15,
        minScale: 0,
        maxScale: null,
    };
    const normal = attack.createPrepared<session.State, object, Gunner>({
        ...slot,
        id: "normal-attack",
        initialize: session.initialize,
        prepare(battle, host, self) {
            return {
                state: battle,
                value: {
                    timing: session.timing(self.state, first),
                    targets: targets(battle, host.get(battle)!),
                    hitType: "PHYSICAL",
                    data: {},
                },
            };
        },
        onStart: session.faceTargetOnStart,
        onEnd: session.onEnd,
        output: output(launcher("projectile_chr_bgsnow", arcY)),
    });

    function select(battle: BattleState, self: Gunner, active: readonly string[]) {
        return session.select(
            battle,
            self,
            normal,
            self.skill.activation === null && candidates(battle, self).some(() => true),
            self.skill.activation?.lifecycle === "ACTIVE" ? active : [],
        );
    }

    return { normal, select };
}

export function createAttack(
    id: string,
    release: attack.AttackDefinition<Gunner>["timing"],
    launch: ReturnType<typeof launcher>,
) {
    return attack.create<Gunner>({
        ...slot,
        id,
        timing: release,
        hitType: "PHYSICAL",
        select: (battle, host) => ({ state: battle, value: targets(battle, host.get(battle)!) }),
        onStart: attack.faceTarget,
        output: output(launch),
    });
}
