import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { strike, targets, type Shot } from "../attack.js";
import { enhanced } from "./imprint.js";
import type { Parameters } from "./parameters.js";
import { imprint } from "./talent.js";
import type { Toska } from "./unit.js";

const first: attack.SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 5,
    durationTicks: 63,
    triggers: [{ type: "RELEASE", offsetTicks: 1 }],
    minScale: 0,
    maxScale: null,
};

export function createNormal(talent: Parameters["imprint"]) {
    const normal = singleTarget.create<Toska, Shot>(
        { id: "projectile_chr_tocka", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, source, target, shot) => strike(battle, source, target, shot, 1),
    );
    const blast = talent && enhanced(talent);

    return attack.createPrepared<
        session.State,
        { readonly mark: Ref<effects.Effect> | null },
        Toska
    >({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: session.initialize,
        prepare(battle, host, self) {
            const mark = effects
                .forHost(battle, host)
                .find((effect) => effect.definition === imprint && effect.lifecycle === "ACTIVE");

            return {
                state: battle,
                value: {
                    timing: session.timing(self.state, first),
                    hitType: "PHYSICAL",
                    targets: targets(battle, host.get(battle)!, 1),
                    data: { mark: mark ? ref(mark) : null },
                },
            };
        },
        onStart: session.faceTargetOnStart,
        onEnd: session.onEnd,
        onRelease: (battle, _host, self) =>
            self.state.round.data.mark
                ? effects.remove(battle, self.state.round.data.mark)
                : battle,
        output(battle, host, self) {
            const { round } = self.state;
            const unit = host.get(battle)!;
            const shot = { power: resolveAttack(battle, unit), attackHit: attack.roundHit(round) };
            if (round.data.mark && blast) {
                return blast(battle, host, round.targets[0], { ...shot, selector: unit }).state;
            }

            return normal(battle, host, round.targets[0], shot);
        },
    });
}
