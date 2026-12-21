import type {
    AttackBinding,
    Clip,
    Directional,
    ModeAnimations,
    Pose,
    Sequence,
    SkillAnimations,
    SkillPose,
    AnimationBinding,
    Strike,
} from "../presentation/bindings.js";
import type { SpineAnimation, SpineAnimations } from "./resources.js";

type Row = Record<string, unknown>;

function row(value: unknown): Row {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError("Expected binding object");
    }
    return value as Row;
}

function nameOf(value: unknown): string {
    if (typeof value !== "string" || !value) {
        throw new TypeError("Expected binding name");
    }
    return value;
}

function table<T>(value: unknown, convert: (entry: unknown) => T): Record<string, T> {
    return Object.fromEntries(
        Object.entries(row(value)).map(([key, entry]) => [key, convert(entry)]),
    );
}

function directional<T>(convert: (entry: Row) => T) {
    return (value: unknown): Directional<T> => {
        const entry = row(value);
        return {
            ...convert(entry),
            ...(entry.down !== undefined && { down: convert(row(entry.down)) }),
            ...(entry.up !== undefined && { up: convert(row(entry.up)) }),
        };
    };
}

export function adaptLegacyBinding(entry: Row, kind: "operator" | "enemy"): AnimationBinding {
    const speeds = entry.speeds === undefined ? {} : row(entry.speeds);
    for (const speed of Object.values(speeds)) {
        if (typeof speed !== "number" || !Number.isFinite(speed) || speed <= 0) {
            throw new TypeError("Invalid clip speed");
        }
    }
    const clips = new Map<string, Clip>();
    function clip(value: unknown, loop = false): string {
        const name = nameOf(value);
        let key = name;
        while (clips.has(key)) {
            const existing = clips.get(key);
            if (existing?.name === name && existing.loop === loop) {
                return key;
            }
            key += loop ? ":loop" : ":once";
        }
        const speed = speeds[name];
        clips.set(key, { name, loop, speed: typeof speed === "number" ? speed : 1 });
        return key;
    }

    function sequence(part: Row, channel: boolean): Sequence {
        return {
            ...(part.begin !== undefined && { begin: clip(part.begin) }),
            ...(part.body !== undefined && { body: clip(part.body, channel) }),
            ...(part.end !== undefined && { end: clip(part.end) }),
        };
    }

    function attack(value: unknown): AttackBinding {
        const part = row(value);
        if (part.channel !== undefined && typeof part.channel !== "boolean") {
            throw new TypeError("Invalid channel flag");
        }
        return part.channel ? { channel: sequence(part, true) } : sequence(part, false);
    }

    function strike(value: unknown): Strike {
        const part = row(value);
        if (part.variants === undefined) {
            return attack(part);
        }
        if (!Array.isArray(part.variants) || !part.variants.length) {
            throw new TypeError("Invalid strike variants");
        }
        return { variants: part.variants.map(attack) };
    }

    function modeAttack(part: Row) {
        if (part.byAction !== undefined) {
            return { byAction: table(part.byAction, attack) };
        }
        if (part.byVariant !== undefined) {
            return { byVariant: table(part.byVariant, attack) };
        }
        return strike(part);
    }

    function pose(mode: Row): Pose {
        if (mode.idleOnce !== undefined && typeof mode.idleOnce !== "boolean") {
            throw new TypeError("Invalid idle flag");
        }
        return {
            ...(mode.idle !== undefined && { idle: clip(mode.idle, !mode.idleOnce) }),
            ...(mode.move !== undefined && { move: clip(mode.move, true) }),
            ...(mode.stun !== undefined && { stun: clip(mode.stun, true) }),
            ...(mode.die !== undefined && { die: clip(mode.die) }),
        };
    }

    function modeAnimations(mode: Row): ModeAnimations {
        return {
            ...(mode.begin !== undefined && { begin: clip(mode.begin) }),
            ...(mode.transition !== undefined && { transition: clip(mode.transition) }),
            ...(mode.attack !== undefined && { attack: modeAttack(row(mode.attack)) }),
            ...(mode.actions !== undefined && { actions: table(mode.actions, strike) }),
            ...(mode.variants !== undefined && { variants: table(mode.variants, strike) }),
        };
    }

    function skillPose(skill: Row): SkillPose {
        return {
            ...(skill.base !== undefined && { base: nameOf(skill.base) }),
            ...(skill.mode !== undefined && { active: nameOf(skill.mode) }),
        };
    }

    function skillAnimations(skill: Row): SkillAnimations {
        if (skill.cast !== undefined && !Array.isArray(skill.cast)) {
            throw new TypeError("Invalid skill cast");
        }
        return {
            ...(skill.begin !== undefined && { begin: clip(skill.begin) }),
            ...(skill.channel !== undefined && { channel: sequence(row(skill.channel), true) }),
            ...(skill.cast !== undefined && {
                cast: skill.cast.map(attack),
            }),
            ...(skill.attack !== undefined && { attack: strike(skill.attack) }),
            ...(skill.attackByMode !== undefined && {
                attackByMode: table(skill.attackByMode, strike),
            }),
        };
    }

    let modes = entry.modes;
    let defaultMode = "Default";
    if (kind === "enemy") {
        if (!Array.isArray(modes) || !modes.length) {
            throw new TypeError("Expected enemy modes");
        }
        defaultMode = nameOf(row(modes[0]).name);
        modes = Object.fromEntries(modes.map((mode) => [nameOf(row(mode).name), mode]));
    }
    const poses = {
        default: defaultMode,
        modes: table(modes, directional(pose)),
        ...(kind === "operator" && { skills: table(entry.skills, directional(skillPose)) }),
    };
    const animations = {
        modes: table(modes, directional(modeAnimations)),
        ...(kind === "operator" && { skills: table(entry.skills, directional(skillAnimations)) }),
        ...(entry.transitions !== undefined && { events: table(entry.transitions, clip) }),
        ...(entry.deploy !== undefined && { deploy: clip(entry.deploy) }),
    };
    return { clips: Object.fromEntries(clips), poses, animations, transitions: {} };
}

function role(value: SpineAnimation | undefined) {
    return typeof value === "string" ? { loop: value } : value;
}

const legacyTables = new WeakMap<SpineAnimations, Map<number | null, AnimationBinding>>();

export function legacyBinding(roles: SpineAnimations, skillSlot: number | null): AnimationBinding {
    let slots = legacyTables.get(roles);
    if (!slots) {
        slots = new Map();
        legacyTables.set(roles, slots);
    }
    const slot = roles.skills ? skillSlot : null;
    let binding = slots.get(slot);
    if (!binding) {
        binding = fromRoles(roles, slot);
        slots.set(slot, binding);
    }
    return binding;
}

function fromRoles(roles: SpineAnimations, skillSlot: number | null): AnimationBinding {
    const skill = role(
        roles.skills === undefined
            ? roles.skill
            : skillSlot === null
              ? undefined
              : roles.skills[String(skillSlot)],
    );
    const normal = role(roles.attack);
    const down = role(roles.attackDown);
    function mode(idle: string | undefined) {
        const pose = {
            idle,
            move: role(roles.move)?.loop,
            stun: role(roles.stun)?.loop,
            die: role(roles.die)?.loop,
        };
        return {
            ...pose,
            attack: { body: normal?.loop ?? normal?.begin },
            ...(down && { down: { ...pose, attack: { body: down.loop ?? down.begin } } }),
        };
    }
    const idle =
        skill?.via === "attack" ? undefined : (skill?.idle ?? (skill?.begin && skill.loop));
    return adaptLegacyBinding(
        {
            deploy: role(roles.deploy)?.loop,
            modes: {
                Default: mode(role(roles.idle)?.loop),
                ...(idle && { Skill: mode(idle) }),
            },
            skills: {
                skill: {
                    mode: idle ? "Skill" : undefined,
                    begin: skill?.via === "attack" ? undefined : (skill?.begin ?? skill?.loop),
                    attack: skill?.loop ? { body: skill.loop } : undefined,
                    channel: skill?.end ? { end: skill.end } : undefined,
                },
            },
        },
        "operator",
    );
}
