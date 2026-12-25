import { mossTexture, mossNormals } from "./Moss.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Color3 } from "@babylonjs/core/Maths/math";
import { config } from "../config.js";
import { groundDetails, lichenTexture, rockSlope, lichenRidge } from "./GroundCover.js";

// Keep Babylon's existing headlamp, fog and reflection passes.
class GroundCover extends MaterialPluginBase {
  /** @param {StandardMaterial} material @param {RawTexture} mask @param {RawTexture} details @param {RawTexture} exposure */
  constructor(material, mask, details, exposure) {
    super(material, "GroundCover", 200, {}, true, true);
    this.mask = mask;
    this.details = details;
    this.exposure = exposure;
    this.lichen = RawTexture.CreateLuminanceTexture(
      lichenTexture(),
      512,
      512,
      material.getScene(),
      true,
      false,
    );
    this.lichen.wrapU = this.lichen.wrapV = Texture.WRAP_ADDRESSMODE;
  }
  /** @param {string[]} samplers */
  getSamplers(samplers) {
    samplers.push("groundMask", "groundDetails", "lichenPattern", "surfaceZones");
  }
  /** @param {import("@babylonjs/core").UniformBuffer} buffer */
  bindForSubMesh(buffer) {
    buffer.setTexture("groundMask", this.mask);
    buffer.setTexture("groundDetails", this.details);
    buffer.setTexture("lichenPattern", this.lichen);
    buffer.setTexture("surfaceZones", this.exposure);
  }
  /** @param {string} type */
  getCustomCode(type) {
    if (type !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        uniform sampler2D groundMask;
        uniform sampler2D groundDetails;
        uniform sampler2D lichenPattern;
        uniform sampler2D surfaceZones;`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        vec2 groundXZ=vPositionW.xz;
        vec4 site=texture2D(groundMask,(groundXZ+0.5)/${config.terrain.size.toFixed(1)});
        vec4 patches=texture2D(groundDetails,groundXZ/17.3);
        vec2 drift=(patches.ba-0.5)*0.32;
        vec4 grain=texture2D(groundDetails,(groundXZ+drift)/3.7);
        float variation=(patches.a-0.5)*0.45+(grain.a-0.5)*0.25+(site.a-0.5)*0.6;
        float ridge=site.g+variation*0.55;
        vec3 zones=texture2D(surfaceZones,(groundXZ+drift)/${config.terrain.size.toFixed(1)}).rgb;
        float exposed=smoothstep(0.18,0.82,zones.r+(grain.a-0.5)*0.25);
        float wet=1.0-smoothstep(0.05,1.25,vPositionW.y-(${config.terrain.waterLevel.toFixed(2)})+variation*0.6);
        float stone=smoothstep(${rockSlope}-0.13,${rockSlope}+0.13,site.r+variation*0.35);
        float spruce=smoothstep(0.08,0.95,site.b+variation*0.24);
        float mossDetail=dot(baseColor.rgb,vec3(0.25,0.6,0.15));
        vec3 moss=baseColor.rgb*vec3(0.24,0.29,0.20)*(0.65+grain.b);
        vec3 soil=vec3(0.087,0.054,0.033)*(0.34+grain.b*1.35);
        vec3 heath=mix(soil,vec3(0.19,0.122,0.053),grain.r);
        float tips=texture2D(lichenPattern,(groundXZ+drift*0.45)/2.65).r;
        vec3 lichen=mix(vec3(0.086,0.091,0.079),vec3(0.253,0.262,0.226),tips);
        lichen*=(0.72+0.54*grain.b)*(0.68+0.64*patches.a);
        vec3 bedrock=vec3(0.146,0.14,0.14)*(0.32+grain.g)*(0.68+0.48*patches.b);
        vec3 cover=moss;
        cover=mix(cover,lichen,exposed*smoothstep(${lichenRidge}-0.145,${lichenRidge}+0.145,ridge));
        cover=mix(cover,0.68*moss,spruce);
        cover=mix(cover,bedrock,stone*exposed);
        float mire=smoothstep(0.05,0.55,zones.g);
        float sedge=smoothstep(0.52,0.98,zones.g);
        float hummock=smoothstep(0.27,0.68,patches.a+0.38*(grain.b-0.5));
        vec3 peat=vec3(0.048,0.033,0.021)*(0.55+grain.b);
        vec3 sphagnum=mix(vec3(0.112,0.126,0.045),vec3(0.205,0.146,0.062),sedge)*(0.42+1.65*mossDetail);
        cover=mix(cover,mix(peat,sphagnum,hummock),mire);
        // Project the granite vertically so steep faces retain their grain.
        if (zones.b>0.01) {
          vec2 wallUV=vec2(groundXZ.x+groundXZ.y*0.73,vPositionW.y);
          vec4 wall=texture2D(groundDetails,wallUV/4.5);
          float seam=abs(fract(vPositionW.y*0.82+0.14*wall.a+0.08*groundXZ.x)-0.5);
          vec3 granite=vec3(0.135,0.129,0.123)*(0.34+wall.g)*(0.67+0.62*wall.b);
          granite*=0.5+0.5*smoothstep(0.0,0.055,seam);
          cover=mix(cover,granite,smoothstep(0.08,0.82,zones.b));
        }
        vec3 silt=mix(soil*0.58,bedrock*0.72,stone*exposed);
        vec3 bank=mix(silt,heath*0.78,smoothstep(0.35,0.94,1.0-wet));
        #if defined(BUMP) && defined(NORMAL)
          float bare=max(max(exposed,zones.b),max(wet,mire));
          normalW=normalize(mix(normalW,normalize(vNormalW),0.85*bare));
        #endif
        baseColor.rgb=mix(cover,bank,wet)*(0.88+0.24*patches.a);
 `,
    };
  }
}
/** @param {import("@babylonjs/core").Scene} scene
 * @param {import("./HeightMap.js").default} hm
 * @param {Uint8Array} cover @param {Uint8Array} outcrops @param {Uint8Array} wetlands @param {Uint8Array} cliffMask */
export default function createTerrainMaterial(
  scene,
  hm,
  cover,
  outcrops,
  wetlands,
  cliffMask,
) {
  const material = new StandardMaterial("forestFloor", scene);
  const pixels = mossTexture();
  const moss = RawTexture.CreateRGBATexture(pixels, 512, 512, scene, true, false);
  moss.wrapU = moss.wrapV = Texture.WRAP_ADDRESSMODE;
  moss.uScale = moss.vScale = 480;
  material.diffuseTexture = moss;
  const bump = RawTexture.CreateRGBATexture(
    mossNormals(pixels, 512),
    512,
    512,
    scene,
    true,
    false,
  );
  bump.wrapU = bump.wrapV = Texture.WRAP_ADDRESSMODE;
  bump.uScale = moss.uScale;
  bump.vScale = moss.vScale;
  material.bumpTexture = bump;
  material.specularColor = Color3.Black();
  const mask = RawTexture.CreateRGBATexture(
    cover,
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
  // Share one texture lookup for bedrock and all three wetland classes.
  const zones = new Uint8Array(outcrops.length * 4);
  for (let i = 0; i < outcrops.length; i++) {
    zones[4 * i] = 255 * outcrops[i];
    zones[4 * i + 1] = 85 * wetlands[i];
    zones[4 * i + 2] = cliffMask[i];
    zones[4 * i + 3] = 255;
  }
  const exposure = RawTexture.CreateRGBATexture(
    zones,
    hm.getXsize() / 2,
    hm.getZsize() / 2,
    scene,
    true,
    false,
  );
  exposure.wrapU = exposure.wrapV = Texture.CLAMP_ADDRESSMODE;
  new GroundCover(material, mask, details, exposure);
  return material;
}
