import { isVec4, num, record, type Fields, type Vec4 } from "./fields.js";

export function materialTint(material: Fields) {
    const colors = record(material.colors);
    const floats = record(material.floats);
    const shader = typeof material.shader === "string" ? material.shader : "";
    const property = colors._MainColor ? "_MainColor" : colors._TintColor ? "_TintColor" : "_Color";
    const color = colors[property];
    const base: Vec4 = isVec4(color) ? color : [1, 1, 1, 1];
    const vertexColorMajor = shader.includes("VertexColor Major");
    const particle =
        shader.startsWith("Torappu/Particles/") || shader.startsWith("Torappu/Particles-L2D/");
    const doubled =
        (particle &&
            property !== "_Color" &&
            !shader.includes("/Rim/Rim Tint") &&
            !shader.includes("/Flipbook") &&
            !shader.endsWith("/Multiply")) ||
        shader === "Legacy Shaders/Particles/Alpha Blended" ||
        shader === "Legacy Shaders/Particles/Additive";
    const alphaControl = shader.includes("/Disturb/Disturb Anchor")
        ? num(floats._MainColorACtrl, 1)
        : shader.endsWith("/Disturb/Disturb Origin")
          ? 1
          : 0;
    const opacity = num(floats._Opacity, 1);

    function resolve(r = base[0], g = base[1], b = base[2], a = base[3]): Vec4 {
        if (vertexColorMajor) {
            return [2, 2, 2, a];
        }
        // Origin and Anchor use the sampled material alpha to modulate all four channels.
        const scale = (doubled ? 2 : 1) * (1 + alphaControl * (a - 1));
        return [r * scale, g * scale, b * scale, a * scale * opacity];
    }

    return { property, base, vertexColorMajor, resolve };
}
