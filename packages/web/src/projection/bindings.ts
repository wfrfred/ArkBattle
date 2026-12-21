import type { FacingDirection } from "../scene/index.js";
import type {
    AnimationBinding,
    Directional,
    ModeAnimations,
    Pose,
    SkillAnimations,
    SkillPose,
    Strike,
} from "../presentation/bindings.js";

export function facing<T>(
    value: Directional<T> | undefined,
    direction: FacingDirection | null,
): T | undefined {
    if (direction === "DOWN") {
        return value?.down ?? value;
    }
    if (direction === "UP") {
        return value?.up ?? value;
    }
    return value;
}

export function resolveMode(
    initial: string | undefined,
    pose: SkillPose | undefined,
    active: boolean,
    override?: string | null,
): string {
    return override ?? (active ? pose?.active : undefined) ?? pose?.base ?? initial ?? "Default";
}

interface ActionSelection {
    readonly actionId: string;
    readonly variant: string | null;
    readonly normalAttack?: boolean;
}

export class UnitBindings {
    readonly skill: SkillAnimations | undefined;
    private readonly skillPose: SkillPose | undefined;

    constructor(
        readonly table: AnimationBinding,
        private readonly direction: FacingDirection | null,
        skillId: string | null,
    ) {
        if (skillId !== null) {
            const key =
                table.animations.skills?.[skillId] || table.poses.skills?.[skillId]
                    ? skillId
                    : "skill";
            this.skill = facing<SkillAnimations>(table.animations.skills?.[key], direction);
            this.skillPose = facing<SkillPose>(table.poses.skills?.[key], direction);
        }
    }

    mode(active: boolean, override?: string | null): string {
        return resolveMode(this.table.poses.default, this.skillPose, active, override);
    }

    pose(mode: string): Pose | undefined {
        return facing<Pose>(this.table.poses.modes[mode], this.direction);
    }

    animations(mode: string): ModeAnimations | undefined {
        return facing<ModeAnimations>(this.table.animations.modes[mode], this.direction);
    }

    action(
        mode: string,
        active: boolean,
        { actionId: id, variant, normalAttack }: ActionSelection,
    ): Strike | undefined {
        const skill = active ? this.skill : undefined;
        const group = this.animations(mode);
        if (variant && group?.variants?.[variant]) {
            return group.variants[variant];
        }
        if (id && group?.actions?.[id]) {
            return group.actions[id];
        }
        const explicit = skill?.attackByMode?.[mode] ?? skill?.attack;
        if (explicit) {
            return explicit;
        }
        if (normalAttack === false && (skill?.cast || skill?.channel)) {
            return undefined;
        }
        const attack = group?.attack;
        if (!attack) {
            return undefined;
        }
        if ("byAction" in attack) {
            return id ? attack.byAction[id] : undefined;
        }
        if ("byVariant" in attack) {
            return variant ? attack.byVariant[variant] : undefined;
        }
        return attack;
    }
}
