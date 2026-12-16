import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Color3 } from "@babylonjs/core/Maths/math";
import { config } from "../config.js";
import { groundMask, groundDetails } from "./GroundCover.js";

// Keep Babylon's existing headlamp, fog and reflection passes.
class GroundCover extends MaterialPluginBase {
  /** @param {StandardMaterial} material @param {RawTexture} mask @param {RawTexture} details */
  constructor(material, mask, details) {
    super(material, "GroundCover", 200, {}, true, true);
    this.mask = mask;
    this.details = details;
  }
  /** @param {string[]} samplers */
  getSamplers(samplers) {
    samplers.push("groundMask", "groundDetails");
  }
  /** @param {import("@babylonjs/core").UniformBuffer} buffer */
  bindForSubMesh(buffer) {
    buffer.setTexture("groundMask", this.mask);
    buffer.setTexture("groundDetails", this.details);
  }
  /** @param {string} type */
  getCustomCode(type) {
    if (type !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        uniform sampler2D groundMask;
        uniform sampler2D groundDetails;`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        vec2 groundXZ=vPositionW.xz;
        vec4 site=texture2D(groundMask,(groundXZ+0.5)/${config.terrain.size.toFixed(1)});
        vec4 grain=texture2D(groundDetails,groundXZ/3.7);
        vec4 patches=texture2D(groundDetails,groundXZ/17.3);
        float variation=(patches.a-0.5)*0.45+(grain.a-0.5)*0.25+(site.a-0.5)*0.6;
        float ridge=site.g+variation*0.55;
        float wet=1.0-smoothstep(0.05,1.25,vPositionW.y-(${config.terrain.waterLevel.toFixed(2)})+variation*0.6);
        float stone=smoothstep(0.38,0.64,site.r+variation*0.35);
        float spruce=smoothstep(0.08,0.95,site.b+variation*0.24);
        float mossAmount=1.0-smoothstep(0.32,0.7,site.g+variation);
        float mossDetail=dot(baseColor.rgb,vec3(0.25,0.6,0.15));
        vec3 moss=vec3(0.068,0.109,0.038)*(0.29+1.9*mossDetail)*(0.65+grain.b);
        vec3 soil=vec3(0.087,0.054,0.033)*(0.34+grain.b*1.35);
        vec3 heath=mix(soil,vec3(0.19,0.122,0.053),grain.r);
        vec3 lichen=vec3(0.157,0.171,0.125)*(0.28+0.85*grain.g+0.85*mossDetail);
        vec3 bedrock=vec3(0.146,0.14,0.14)*(0.32+grain.g)*(0.68+0.48*patches.b);
        vec3 cover=mix(heath,moss,mossAmount);
        cover=mix(cover,lichen,smoothstep(0.65,0.94,ridge));
        cover=mix(cover,0.55*heath,spruce);
        cover=mix(cover,bedrock,stone);
        baseColor.rgb=mix(cover,soil*0.48,wet)*(0.88+0.24*patches.a);
 `,
    };
  }
}
/** @param {import("@babylonjs/core").Scene} scene
 * @param {import("./HeightMap.js").default} hm
 * @param {Parameters<typeof groundMask>[1]} trees */
export default function createTerrainMaterial(scene, hm, trees) {
  const material = new StandardMaterial("forestFloor", scene);
  const moss = new Texture("./sammal.jpeg", scene);
  moss.wrapU = moss.wrapV = Texture.MIRROR_ADDRESSMODE;
  moss.uScale = moss.vScale = 160;
  material.diffuseTexture = moss;
  const bump = new Texture("./nurmi7.jpg", scene);
  bump.uScale = bump.vScale = 128;
  bump.level = 0.45;
  material.bumpTexture = bump;
  material.specularColor = Color3.Black();
  const mask = RawTexture.CreateRGBATexture(
    groundMask(hm, trees),
    hm.getXsize(),
    hm.getZsize(),
    scene,
    true,
    false,
  );
  mask.wrapU = mask.wrapV = Texture.CLAMP_ADDRESSMODE;
  const details = RawTexture.CreateRGBATexture(
    groundDetails(512),
    512,
    512,
    scene,
    true,
    false,
  );
  details.wrapU = details.wrapV = Texture.WRAP_ADDRESSMODE;
  new GroundCover(material, mask, details);
  return material;
}
