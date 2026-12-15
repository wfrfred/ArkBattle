import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { rank } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type SingleAttackTiming,
} from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates, timing } from "../attack.js";
import { chargeAction, type Charge } from "../charge.js";
import type { Parameters } from "./parameters.js";
import { projectile } from "./projectile.js";
import type { Ebenholz } from "./unit.js";

interface Inventory extends Charge {
    readonly special: number;
}

const elite = rank(["ELITE", "BOSS"]);

export type Storage = ReturnType<typeof storage>;

export function storage(p: Parameters) {
    const allSpecial = (unit: Ebenholz) =>
        p.skill.type === "S3" && unit.skill.activation?.lifecycle === "ACTIVE";
    const normal = timing(90, 20);
    const active = { S1: timing(18, 4), S2: normal, S3: timing(50, 17) }[p.skill.type];

    return chargeAction<Ebenholz, Inventory>(
        "ebenholz/charge",
        p.capacity + p.special,
        (battle, unit) =>
            candidates(battle, unit).some((enemy) => !allSpecial(unit) || elite(enemy)),
        (unit) => (unit.skill.activation === null ? normal : active),
        {
            initial: { energy: 0, special: 0 },
            gain(unit, { energy, special }) {
                const reserve = allSpecial(unit) || energy - special >= p.capacity;

                return { energy: energy + 1, special: special + Number(reserve) };
            },
        },
    );
}
export function volley(
    p: Parameters,
    charge: Storage,
    id: string,
    clock: SingleAttackTiming,
    keys: { main: string; ordinary: string; special: string },
    mainScale: number,
    storedScale: number,
    eliteOnly: boolean,
) {
    const main = projectile(keys.main, mainScale, p.grace);
    const ordinary = projectile(keys.ordinary, storedScale, p.grace);
    const special = projectile(keys.special, storedScale, p.grace);

    return create<Ebenholz>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: clock,
        onStart: faceTarget,
        select(battle: BattleState, host) {
            const enemies = candidates(battle, host.get(battle)!);

            return {
                state: battle,
                value: topK(eliteOnly ? enemies.filter(elite) : enemies, 1, hatred(battle)).map(
                    ref,
                ),
            };
        },
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const unit = host.get(battle)!;
            const current = unit.action.actions.get(charge)!;
            const inventory = current.state;
            const keep = elite(target.get(battle)!) ? 0 : inventory.special;
            battle = actions.setState(battle, ref(current), { energy: keep, special: keep });
            const shot = {
                attack: resolveAttack(battle, unit),
                attackHit: roundHit(self.state.round),
            };
            battle = main(battle, host, target, shot);

            for (let i = inventory.special; i < inventory.energy; i++) {
                battle = ordinary(battle, host, target, shot);
            }
            for (let i = keep; i < inventory.special; i++) {
                battle = special(battle, host, target, shot);
            }

            return battle;
        },
    });
}
export function createNormal(p: Parameters, charge: Storage) {
    return volley(
        p,
        charge,
        "normal-attack",
        timing(90, 12),
        {
            main: "projectile_chr_ebnhlz",
            ordinary: "projectile_chr_ebnhlz_charge",
            special: "projectile_chr_ebnhlz_elite",
        },
        1,
        p.chargeScale,
        false,
    );
}
