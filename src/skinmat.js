// Material for the generated fighters and monsters: vertex paint plus fine cloth, leather, skin, hair and metal detail.
import { THREE as G, CHEAP } from './engine.js';
/** unit = how many model units make one metre (the fighters' skeleton is in centimetres) */
export function paintMat(unit = 1, o = {}) {
  const m = new G.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...o }), u = { uGlow: { value: 1.6 }, uTint: { value: new G.Color(1, 1, 1) }, uFlash: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 _pbr; varying vec4 vPbr; varying vec3 vBind;\n#include <common>').replace('#include <begin_vertex>', `#include <begin_vertex>\n vPbr = _pbr; vBind = position / ${unit.toFixed(1)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vPbr; varying vec3 vBind; uniform float uGlow, uFlash; uniform vec3 uTint;
      float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float detail(vec3 p, float k){ p += 20.;
        if (k < .15) return n3(p*900.)*.25 + n3(p*260.)*.35;
        if (k < .4) return n3(p*vec3(900.,900.,900.))*.3 + n3(p*vec3(260.,900.,260.))*.45 + n3(p*90.)*.2;
        if (k < .65) return n3(p*900.)*.4 + n3(p*380.)*.35 + n3(p*45.)*.35;
        if (k < .9) return n3(vec3(p.x*900.,p.y*70.,p.z*900.))*1.2;
        return n3(vec3(p.x*160.,p.y*500.,p.z*160.))*.35; }`)
      .replace('#include <color_fragment>', `
        float dk = vPbr.z; bool hc = dk > .78 && dk < .82; float sh = 1.; vec2 huv = vPbr.xy;
        if (hc) { // a ribbon of strands: gaps between them grow toward the sides and the tip
          float id = floor(vPbr.w*255. + .5), far = smoothstep(.0012, .004, length(fwidth(vBind))), a = n3(vec3(huv.x*26., id, huv.y*1.3)), b = n3(vec3(huv.x*61., id + 7., huv.y*2.)), e = abs(huv.x*2. - 1.), cut = mix(.12, .62, e*e) + .55*smoothstep(.6, 1., huv.y) + .6*smoothstep(.22, 0., huv.y);
          if (mix(a*.6 + b*.4, .5, far*.7) < cut*.78) discard; sh = .62 + .75*mix(b, .5, far)*(.5 + a); }
        float px = length(fwidth(vBind)), fade = 1. - smoothstep(.0008, .0035, px), dh = ${CHEAP ? '0.' : 'fade > 0. && !hc ? detail(vBind, dk)*fade : 0.'};
        diffuseColor.rgb *= vColor.rgb*vColor.rgb*sh; if (dk > .15 && dk < .9) diffuseColor.rgb *= uTint; diffuseColor.rgb *= 1. + (hc ? 0. : dh-.35*fade)*(dk<.15 ? .12 : .4);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hc ? .62 : clamp(vPbr.x + (dh-.35*fade)*.25, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hc ? 0. : vPbr.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (fade > 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), H = dh * (dk < .15 ? .00022 : dk < .4 ? .0006 : dk < .65 ? .0005 : dk < .9 ? .0005 : .0007); vec3 g = sign(det)*(dFdx(H)*r1 + dFdy(H)*r2); normal = normalize(abs(det)*normal - g); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb*vColor.rgb*(hc ? 0. : vPbr.w)*uGlow + uFlash*vec3(1.,.25,.15);
        if (dk < .15) { float fr = pow(max(0., 1. - abs(dot(normalize(vViewPosition), normal))), 3.); totalEmissiveRadiance += diffuseColor.rgb*vec3(.3,.09,.05)*fr; }
        #if NUM_DIR_LIGHTS > 0
        { vec3 Ld = directionalLights[0].direction, Lc = directionalLights[0].color; float nl = dot(normal, Ld);
          if (dk < .15) totalEmissiveRadiance += diffuseColor.rgb*Lc*vec3(.13,.035,.018)*smoothstep(-.45, .1, nl)*smoothstep(.55, .05, nl)*.32; // light bleeding through skin at the edge of shade
          if (hc) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), T = normalize(sx*dFdy(huv.x) - sy*dFdx(huv.x) + 1e-7), Hh = normalize(Ld + normalize(vViewPosition)); float th = dot(T, Hh) + (sh - 1.)*.25, sp = pow(sqrt(max(0., 1. - th*th)), 70.); totalEmissiveRadiance += (diffuseColor.rgb*.8 + .02)*Lc*sp*.3*smoothstep(-.1, .5, nl); } }
        #endif`);
  };
  m.customProgramCacheKey = () => 'paint' + unit + CHEAP;
  return m;
}
