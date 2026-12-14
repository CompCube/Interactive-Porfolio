// The interactive 3D solar-system portfolio at /explore. Loaded on demand so other pages never download Three.js.
import { useState, useRef, useEffect, useCallback, createContext, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as THREE from "three";
import { PLANETS, STAR, TK, ALL_ITEMS, rs } from "../data/projects";
import { LangContext, useT, StarPanel, SpaceBg, QuickNav, ProjectPanel, Header, CaseStudy } from "../Portfolio";


const PH=`uniform float u_t;uniform float u_hover;varying vec3 vP;varying vec3 vN;`;
const NS=`float h3(vec3 p){return fract(sin(dot(floor(p),vec3(127.1,311.7,74.7)))*43758.);}float ns(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(floor(p)),h3(floor(p)+vec3(1,0,0)),f.x),mix(h3(floor(p)+vec3(0,1,0)),h3(floor(p)+vec3(1,1,0)),f.x),f.y),mix(mix(h3(floor(p)+vec3(0,0,1)),h3(floor(p)+vec3(1,0,1)),f.x),mix(h3(floor(p)+vec3(0,1,1)),h3(floor(p)+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){return ns(p)*.5+ns(p*2.1+vec3(3.7,1.2,.8))*.25+ns(p*4.4+vec3(1.5,2.8,.4))*.125+ns(p*8.8+vec3(.9,1.4,2.1))*.0625;}`;
const PT2=`float ep=.012;vec3 pp=vP*5.;float nx=ns(pp+vec3(ep,0,0))-ns(pp-vec3(ep,0,0));float ny=ns(pp+vec3(0,ep,0))-ns(pp-vec3(0,ep,0));float nz=ns(pp+vec3(0,0,ep))-ns(pp-vec3(0,0,ep));vec3 bN=normalize(vN+vec3(nx,ny,nz)*2.2);vec3 sd=normalize(vec3(.55,.72,.45));float diff=max(dot(bN,sd),0.)*.85+.22;vec3 hd=normalize(sd+vec3(0,0,1));float spec=pow(max(dot(bN,hd),0.),60.)*.50;float fr=pow(1.-max(dot(normalize(vN),vec3(0,0,1)),0.),1.7);c*=diff;c+=vec3(1.,.94,.78)*spec;c+=rimC*fr*1.2;c*=(1.+u_hover*.4);gl_FragColor=vec4(c,1.);}`;
// Sky sphere for the 3D solar system: same palette as the landing nebula (games purple, AI cyan, star gold),
// domain-warped noise on the view direction, denser along the orbital plane, gamma-lifted like the landing one.
const nebFrag=(str)=>`varying vec3 vD;float h3(vec3 p){return fract(sin(dot(floor(p),vec3(127.1,311.7,74.7)))*43758.);}float sm(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(floor(p)),h3(floor(p)+vec3(1,0,0)),f.x),mix(h3(floor(p)+vec3(0,1,0)),h3(floor(p)+vec3(1,1,0)),f.x),f.y),mix(mix(h3(floor(p)+vec3(0,0,1)),h3(floor(p)+vec3(1,0,1)),f.x),mix(h3(floor(p)+vec3(0,1,1)),h3(floor(p)+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){return sm(p)*.5+sm(p*2.1+vec3(3.7))*.25+sm(p*4.3+vec3(1.5,2.8,.4))*.125+sm(p*8.7+vec3(.9,1.4,2.1))*.0625;}void main(){vec3 d=normalize(vD);float n1=fbm(d*2.2+vec3(1.5,.3,.7));float n2=fbm(d*3.1+vec3(-1.2,1.8,-.4)+n1*1.5);float n=fbm(d*2.6+vec3(n1,n2,n1)*1.4);vec3 games=vec3(.349,.267,.651),ai=vec3(.106,.761,.890),gold=vec3(.929,.765,.165);vec3 col=mix(games,ai,smoothstep(.35,.65,n1));col=mix(col,gold,smoothstep(.6,.85,n2)*.35);float band=.35+.65*exp(-d.y*d.y*4.);float dens=smoothstep(.32,.78,n)*band;vec3 c=vec3(.005,.003,.014)+pow(col*dens,vec3(.8))*${str.toFixed(3)};gl_FragColor=vec4(c,1.);}`;
// Semi-transparent cloud shell between the camera and the sky; several at different radii give parallax depth.
const nebShellFrag=(seed,str)=>`varying vec3 vD;float h3(vec3 p){return fract(sin(dot(floor(p),vec3(127.1,311.7,74.7)))*43758.);}float sm(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(floor(p)),h3(floor(p)+vec3(1,0,0)),f.x),mix(h3(floor(p)+vec3(0,1,0)),h3(floor(p)+vec3(1,1,0)),f.x),f.y),mix(mix(h3(floor(p)+vec3(0,0,1)),h3(floor(p)+vec3(1,0,1)),f.x),mix(h3(floor(p)+vec3(0,1,1)),h3(floor(p)+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){return sm(p)*.5+sm(p*2.1+vec3(3.7))*.25+sm(p*4.3+vec3(1.5,2.8,.4))*.125+sm(p*8.7+vec3(.9,1.4,2.1))*.0625;}void main(){vec3 d=normalize(vD)+vec3(${seed.toFixed(2)});float n1=fbm(d*2.8);float n=fbm(d*3.4+vec3(n1*1.8,-n1,n1));vec3 games=vec3(.349,.267,.651),ai=vec3(.106,.761,.890);vec3 col=mix(games,ai,smoothstep(.35,.65,n1));float a=smoothstep(.45,.9,n);gl_FragColor=vec4(pow(col*a,vec3(.8))*${str.toFixed(3)},1.);}`;
const NEBFRAG=nebFrag(0.12);

// Photoreal star: granulation cells, supergranulation, sunspots/faculae, limb darkening and a hot colour ramp.
const SUN_VERT=`varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=normalize(position);vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
const SUN_FRAG=`uniform float u_t;varying vec3 vP;varying vec3 vN;varying vec3 vV;
vec3 h33(vec3 p){p=fract(p*vec3(443.897,397.297,491.187));p+=dot(p.zxy,p.yxz+19.19);return fract(p.xxy*p.yyz*p.zyx);}
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return v;}
vec2 vor(vec3 x,float t){vec3 n=floor(x),f=fract(x);float d1=8.,d2=8.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(float(i),float(j),float(k));vec3 o=h33(n+g);o=.5+.45*sin(t+6.2831*o);float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return vec2(d1,d2);}
void main(){float t=u_t;vec3 p=vP;
vec3 w=p*3.+vec3(t*.02,0.,-t*.015);vec3 q=p+.05*vec3(fbm(w),fbm(w+5.2),fbm(w+9.1));
vec2 v=vor(q*13.,t*.35);float gran=sqrt(smoothstep(.0,.7,v.y-v.x));
float sup=fbm(q*5.+vec3(0.,t*.03,0.));
float act=fbm(q*2.2+vec3(3.1,1.7,t*.01));
float spot=smoothstep(.70,.78,act)*smoothstep(.45,.6,fbm(q*9.+2.));
float fac=smoothstep(.55,.72,act)*(1.-spot);
float mu=clamp(dot(normalize(vN),normalize(vV)),0.,1.);
float limb=pow(mu,.7);
float temp=(.62+.2*gran+.3*(sup-.5)+.25*fac)*mix(.35,1.,limb)*(1.-.85*spot);
vec3 c=mix(vec3(.55,.08,.01),vec3(1.,.45,.08),smoothstep(.1,.45,temp));
c=mix(c,vec3(1.,.78,.42),smoothstep(.4,.75,temp));
c=mix(c,vec3(1.,.97,.9),smoothstep(.72,1.,temp));
gl_FragColor=vec4(c*(.4+1.05*temp),1.);}`;
// Corona: camera-facing glow with slowly drifting rays; drawn behind the disc and additively blended.
const CORONA_FRAG=`uniform float u_t;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 uv=vUv*2.-1.;float r=length(uv)*3.;if(r<.96)discard;float a=atan(uv.y,uv.x);
float x=max(r-1.,0.);
float glow=exp(-x*3.6)*.6+exp(-x*1.1)*.12;
float rays=pow(n2(vec2(a*7.,u_t*.05))*.6+n2(vec2(a*19.+3.,u_t*.08))*.4,2.2)*exp(-x*1.1)*.15;
float I=(glow+rays)*smoothstep(3.,2.1,r);
vec3 c=mix(vec3(1.,.55,.18),vec3(1.,.9,.72),exp(-x*2.));
gl_FragColor=vec4(c*I,1.);}`;
const CORONA_VERT=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;


// Same planet shaders, plus a soft sun-lit side (the star is at the origin) and a thin atmosphere rim on the lit edge.
// The night side floor (.6) sits above the old diffuse minimum, so planets never get darker than before.
const PVERT_LIT=`varying vec3 vP;varying vec3 vN;varying vec3 vWN;varying vec3 vWP;void main(){vP=normalize(position);vN=normalize(normalMatrix*normal);vWN=normalize(mat3(modelMatrix)*normal);vec4 wp=modelMatrix*vec4(position,1.);vWP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
const litPlanet=frag=>frag.replace(PH,PH+`varying vec3 vWN;varying vec3 vWP;`).replace(PT2,`float ep=.012;vec3 pp=vP*5.;float nx=ns(pp+vec3(ep,0,0))-ns(pp-vec3(ep,0,0));float ny=ns(pp+vec3(0,ep,0))-ns(pp-vec3(0,ep,0));float nz=ns(pp+vec3(0,0,ep))-ns(pp-vec3(0,0,ep));vec3 bN=normalize(vN+vec3(nx,ny,nz)*2.2);vec3 sd=normalize(vec3(.55,.72,.45));float bump=max(dot(bN,sd),0.);vec3 WN=normalize(vWN);vec3 L=normalize(-vWP);vec3 V=normalize(cameraPosition-vWP);float lit=smoothstep(-.45,.75,dot(WN,L));float diff=(.6+.62*lit)*(.82+.2*bump);vec3 hd=normalize(L+V);float spec=pow(max(dot(WN,hd),0.),50.)*.35*lit;float fr=pow(1.-max(dot(normalize(vN),vec3(0,0,1)),0.),1.7);c*=diff;c+=vec3(1.,.94,.78)*spec;c+=rimC*fr*(1.+.55*lit);c*=(1.+u_hover*.4);gl_FragColor=vec4(c,1.);}`);

// Palette planet: one shader for every category, coloured from the planet's hex (u_col).
const PF_PAL=PH+NS+`uniform vec3 u_col;uniform float u_seed;void main(){float t=u_t;vec3 p=vP*3.4+vec3(u_seed);float v=fbm(p+vec3(t*.04,0,t*.03));float w=fbm(p*2.1+vec3(0,0,t*.08));vec3 dk=u_col*.3;vec3 hi=mix(u_col,vec3(1.),.4);vec3 c=mix(dk,u_col*.95,smoothstep(.2,.75,v));c=mix(c,hi,max(0.,v-.64)*2.8);c+=u_col*w*.14;vec3 rimC=mix(u_col,vec3(1.),.3);`+PT2;
// Camera-facing glow in the planet colour; u_int rises on hover.
const PGLOW_FRAG=`uniform vec3 u_col;uniform float u_int;varying vec2 vUv;void main(){float r=length(vUv*2.-1.);float g=exp(-r*r*9.)*.9+exp(-r*3.5)*.25;g*=smoothstep(1.,.7,r);gl_FragColor=vec4(u_col*g*u_int,1.);}`;

function MoonTooltip({moon,x,y}){
  if(!moon)return null;
  const thumb=moon.thumbnail||moon.imgs?.[0]?.src||moon.categories?.[0]?.imgs?.[0]?.src||moon.categories?.[0]?.subcategories?.[0]?.imgs?.[0]?.src||null;
  return(<div style={{position:"fixed",left:x+18,top:thumb?y-172:y-58,background:"rgba(7,7,17,.94)",backdropFilter:"blur(16px)",border:`1px solid ${moon.hex}44`,borderRadius:"10px",padding:".55rem .8rem",pointerEvents:"none",zIndex:150,fontFamily:"'Space Grotesk',sans-serif",minWidth:180,maxWidth:210,animation:"tipIn .15s ease"}}>
    {thumb&&<div style={{width:"100%",height:96,borderRadius:"7px",overflow:"hidden",marginBottom:".5rem",background:"rgba(255,255,255,.03)"}}><img {...rs(thumb,"220px")} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/></div>}
    <div style={{fontSize:".78rem",fontWeight:600,color:"#e8e8f0",marginBottom:".18rem"}}>{moon.label}</div>
    <div style={{fontSize:".62rem",color:moon.hex,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".06em"}}>{moon.type}{moon.status?` · ${moon.status}`:""}</div>
  </div>);
}


function StatusBar(){
  const projects=PLANETS.flatMap(p=>p.moons).length;
  const cats=PLANETS.filter(p=>p.moons.length>0).length;
  const div=<span style={{width:1,height:10,background:"rgba(255,255,255,.1)",display:"inline-block"}}/>;
  return(<div className="status-bar-chrome" style={{position:"fixed",bottom:"1.5rem",left:"50%",transform:"translateX(-50%)",background:"rgba(7,7,17,.72)",backdropFilter:"blur(12px)",border:"1px solid rgba(255,255,255,.07)",borderRadius:"8px",padding:".3rem 1rem",display:"flex",gap:"1rem",alignItems:"center",fontFamily:"'JetBrains Mono',monospace",fontSize:".57rem",color:"rgba(232,232,240,.35)",letterSpacing:".1em",zIndex:50,pointerEvents:"none",userSelect:"none"}}>
    <span>🎮 {cats} categories</span>{div}<span>✦ {projects} projects</span>{div}<span>📍 Barcelona</span>{div}<span>⏱ 4+ yrs</span>
  </div>);
}


function PlanetNav({onSelect}){
  return(<nav aria-label="Project categories" className="planet-nav-chrome" style={{position:"fixed",left:"1.2rem",bottom:"1.2rem",zIndex:150,display:"flex",flexDirection:"column",gap:".3rem"}}>
    {PLANETS.filter(p=>p.moons.length>0).map(p=>(
      <button key={p.id} onClick={()=>onSelect(p.id)} title={`${p.label} — ${p.moons.length} projects`} style={{display:"flex",alignItems:"center",gap:".5rem",padding:".3rem .6rem",background:"rgba(7,7,17,.6)",border:`1px solid ${p.hex}33`,borderRadius:"100px",color:TK.tx.mid,cursor:"pointer",fontSize:TK.fs.xs,fontFamily:TK.mono,letterSpacing:".08em",transition:"all .2s",backdropFilter:"blur(8px)",opacity:.55}} onFocus={e=>{e.currentTarget.style.opacity="1";}} onBlur={e=>{e.currentTarget.style.opacity=".55";}} onMouseEnter={e=>{e.currentTarget.style.opacity="1";}} onMouseLeave={e=>{e.currentTarget.style.opacity=".55";}}>
        <span style={{width:7,height:7,borderRadius:"50%",background:p.hex,flexShrink:0}}/>{p.label.toUpperCase()}
      </button>))}
  </nav>);
}


function HUD({planetId}){
  const p=PLANETS.find(x=>x.id===planetId);if(!p)return null;
  return(<div style={{position:"fixed",top:"1.5rem",left:"50%",transform:"translateX(-50%)",display:"flex",flexDirection:"column",alignItems:"center",gap:".4rem",zIndex:150,pointerEvents:"none"}}>
    <div style={{background:"rgba(7,7,17,.9)",backdropFilter:"blur(18px)",border:`1px solid ${p.hex}44`,borderRadius:"12px",padding:".6rem 1.3rem",display:"flex",alignItems:"center",gap:".6rem"}}>
      <span style={{fontSize:"1.1rem"}}>{p.icon}</span>
      <div><div style={{fontSize:".88rem",fontWeight:600,color:"#e8e8f0",fontFamily:"'Space Grotesk',sans-serif"}}>{p.label}</div><div style={{fontSize:".6rem",color:`${p.hex}99`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".08em"}}>{p.desc}</div></div>
      {p.moons.length===0&&<span style={{fontSize:".62rem",color:p.hex,fontFamily:"'JetBrains Mono',monospace",background:`${p.hex}18`,border:`1px solid ${p.hex}44`,borderRadius:"100px",padding:".15rem .5rem"}}>Coming Soon</span>}
    </div>
    <span style={{fontSize:".58rem",color:"rgba(232,232,240,.22)",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".14em"}}>ESC · SPACE · SCROLL to return</span>
  </div>);
}


function NavHint({onDone}){
  const t=useT();
  const[closing,setClosing]=useState(false);
  const close=()=>{if(closing)return;setClosing(true);setTimeout(onDone,500);};
  useEffect(()=>{
    const t1=setTimeout(close,6000);
    return()=>clearTimeout(t1);
  },[]);
  const items=[
    {icon:"🖱️",title:t("hintZoomT"),text:t("hintZoomD")},
    {icon:"✋",title:t("hintMoveT"),text:t("hintMoveD")},
    {icon:"🪐",title:t("hintPlanetT"),text:t("hintPlanetD")},
    {icon:"🌙",title:t("hintMoonT"),text:t("hintMoonD")},
  ];
  return(<div onClick={close} style={{position:"fixed",inset:0,zIndex:250,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"0 1rem 3rem",pointerEvents:"none"}}>
    <div onClick={close} style={{pointerEvents:"auto",cursor:"pointer",background:"rgba(7,7,17,.94)",backdropFilter:"blur(20px)",border:`1px solid ${STAR.hex}44`,borderRadius:"16px",boxShadow:`0 20px 60px rgba(0,0,0,.6),0 0 40px ${STAR.hex}18`,padding:"1.2rem 1.5rem",maxWidth:"640px",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:"1.1rem",fontFamily:"'Space Grotesk',sans-serif",animation:closing?"hintPanelOut .5s ease forwards":"hintPanelIn 1s ease-out"}}>
      {items.map(it=>(<div key={it.title} style={{textAlign:"center"}}>
        <div style={{fontSize:"1.35rem",marginBottom:".3rem"}}>{it.icon}</div>
        <div style={{fontSize:".62rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".1em",color:STAR.hex,marginBottom:".3rem"}}>{it.title}</div>
        <div style={{fontSize:".7rem",lineHeight:1.5,color:"rgba(232,232,240,.68)"}}>{it.text}</div>
      </div>))}
    </div>
  </div>);
}

function SolarScene({onStarClick,onMoonClick,onEnterPlanet,onExitPlanet,onHoverMoon}){
  const cvRef=useRef(null),labRefs=useRef({}),rafRef=useRef(null),hintRef=useRef(null);
  const cbRefs=useRef({onStarClick,onMoonClick,onEnterPlanet,onExitPlanet,onHoverMoon});
  useEffect(()=>{cbRefs.current={onStarClick,onMoonClick,onEnterPlanet,onExitPlanet,onHoverMoon};});
  useEffect(()=>{
    const cv=cvRef.current;if(!cv)return;
    const W=window.innerWidth,H=window.innerHeight;
    const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x000008,.0022);
    const camera=new THREE.PerspectiveCamera(55,W/H,.1,600);
    const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
    renderer.setSize(W,H);renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.setClearColor(0x000008,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
    scene.add(new THREE.AmbientLight(0x111133,2.0));
    const starLight=new THREE.PointLight(0xe2943d,8,350);scene.add(starLight);
    const starLight2=new THREE.PointLight(0xffbb66,3.5,200);scene.add(starLight2);
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(400,20,10),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:`varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:NEBFRAG})));
    [[340,1.3,.07,.00015],[280,4.7,.05,-.00022]].forEach(([r,seed,str,spin])=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,vertexShader:`varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:nebShellFrag(seed,str)}));m.onBeforeRender=()=>{m.rotation.y+=spin;};scene.add(m);});
    const mkStars=(n,rMin,rMax,sz,op,t)=>{const p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){const θ=Math.random()*Math.PI*2,φ=Math.acos(2*Math.random()-1),r=rMin+Math.random()*(rMax-rMin);p[i*3]=r*Math.sin(φ)*Math.cos(θ);p[i*3+1]=r*Math.sin(φ)*Math.sin(θ);p[i*3+2]=r*Math.cos(φ);c[i*3]=t[0]+(Math.random()*.2-.1);c[i*3+1]=t[1]+(Math.random()*.2-.1);c[i*3+2]=t[2]+(Math.random()*.2-.1);}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setAttribute("color",new THREE.BufferAttribute(c,3));return new THREE.Points(g,new THREE.PointsMaterial({size:sz,vertexColors:true,transparent:true,opacity:op,sizeAttenuation:false}));};
    scene.add(mkStars(3000,130,350,.8,.7,[.9,.9,1.]));scene.add(mkStars(500,90,200,1.5,.88,[1.,1.,.85]));scene.add(mkStars(60,70,150,2.5,.95,[1.,.8,.6]));scene.add(mkStars(2500,150,380,.45,.45,[.8,.85,1.]));
    const DN=400,dp=new Float32Array(DN*3),dv=new Float32Array(DN*3);
    const spD=i=>{dp[i*3]=-80+Math.random()*45;dp[i*3+1]=(Math.random()-.5)*55;dp[i*3+2]=(Math.random()-.5)*90;dv[i*3]=.012+Math.random()*.007;dv[i*3+1]=(Math.random()-.5)*.003;dv[i*3+2]=(Math.random()-.5)*.004;};
    for(let i=0;i<DN;i++)spD(i);
    const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute("position",new THREE.BufferAttribute(dp,3));
    scene.add(new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xccccee,size:.04,transparent:true,opacity:.28,sizeAttenuation:false})));
    const starMat=new THREE.ShaderMaterial({uniforms:{u_t:{value:0}},vertexShader:SUN_VERT,fragmentShader:SUN_FRAG});
    const starMesh=new THREE.Mesh(new THREE.SphereGeometry(3.2,96,64),starMat);
    starMesh.userData={type:"star"};scene.add(starMesh);
    const corona=new THREE.Mesh(new THREE.PlaneGeometry(19.2,19.2),new THREE.ShaderMaterial({uniforms:{u_t:starMat.uniforms.u_t},vertexShader:CORONA_VERT,fragmentShader:CORONA_FRAG,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));corona.onBeforeRender=(r,sc,cam)=>{corona.quaternion.copy(cam.quaternion);};scene.add(corona);
    const SS=Array.from({length:6},()=>{const pa=new Float32Array(6);const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pa,3));const m=new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0});const l=new THREE.Line(g,m);scene.add(l);return{line:l,mat:m,geo:g,pa,active:false,life:0,x:0,y:0,z:0,dx:0,dy:0,dz:0};});
    let nextSST=8;
    const mkBelt=(n,inn,out,sz,op)=>{const p=new Float32Array(n*3);for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,r=inn+Math.random()*(out-inn);p[i*3]=Math.cos(a)*r;p[i*3+1]=(Math.random()-.5)*2.5;p[i*3+2]=Math.sin(a)*r;}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));return new THREE.Points(g,new THREE.PointsMaterial({color:0x998877,size:sz,transparent:true,opacity:op}));};
    // Belts sit centred between two neighbouring orbits (Environments|Games and Tools|AI), so they follow any orbit changes.
    const beltBetween=(a,b,w)=>{const m=(a.orbitRadius+b.orbitRadius)/2,h=(b.orbitRadius-a.orbitRadius)*w/2;return [m-h,m+h];};
    const [ib0,ib1]=beltBetween(PLANETS[1],PLANETS[2],.32),[ob0,ob1]=beltBetween(PLANETS[4],PLANETS[5],.4);
    const innerBelt=mkBelt(450,ib0,ib1,.20,.55),innerBelt2=mkBelt(55,ib0+.25,ib1-.25,.48,.40);
    scene.add(innerBelt);scene.add(innerBelt2);
    [ib0,ib1].forEach(r=>{const pts=[];for(let i=0;i<=128;i++){const a=(i/128)*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));}const g=new THREE.BufferGeometry().setFromPoints(pts);const l=new THREE.Line(g,new THREE.LineDashedMaterial({color:0x665544,transparent:true,opacity:.04,dashSize:r*.2,gapSize:r*.12}));l.computeLineDistances();scene.add(l);});
    const outerBelt=mkBelt(700,ob0,ob1,.22,.62),outerBelt2=mkBelt(90,ob0+.5,ob1-.5,.55,.42);
    scene.add(outerBelt);scene.add(outerBelt2);
    [ob0,ob1].forEach(r=>{const pts=[];for(let i=0;i<=128;i++){const a=(i/128)*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));}const g=new THREE.BufferGeometry().setFromPoints(pts);const l=new THREE.Line(g,new THREE.LineDashedMaterial({color:0x776655,transparent:true,opacity:.05,dashSize:r*.2,gapSize:r*.12}));l.computeLineDistances();scene.add(l);});
    const TRAIL_N=55,TRAIL_ARC=.72,trails={};
    PLANETS.forEach(p=>{const pos=new Float32Array(TRAIL_N*3),col=new Float32Array(TRAIL_N*3);const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));geo.setAttribute("color",new THREE.BufferAttribute(col,3));const mat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.65});const line=new THREE.Line(geo,mat);scene.add(line);const pC=new THREE.Color(p.hex);trails[p.id]={geo,pos,col,mat,line,r:pC.r,g:pC.g,b:pC.b};});
    const pMeshes={},angles={},moonOrbitLines={},allTargets=[starMesh];
    const moonBumpTex=(()=>{const cv=document.createElement("canvas");cv.width=64;cv.height=64;const ctx=cv.getContext("2d");ctx.fillStyle="#808080";ctx.fillRect(0,0,64,64);for(let i=0;i<260;i++){const x=Math.random()*64,y=Math.random()*64,r=Math.random()*2.6+.4,v=90+Math.random()*110;ctx.fillStyle=`rgba(${v},${v},${v},${.12+Math.random()*.28})`;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}const tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;return tex;})();
    const tmp1=new THREE.Vector3(),tmp2=new THREE.Vector3(),pv=new THREE.Vector3();
    PLANETS.forEach(p=>{
      angles[p.id]=p.startAngle;const inc=p.orbitTilt||0;
      const oPts=[];for(let i=0;i<=128;i++){const a=(i/128)*Math.PI*2;oPts.push(new THREE.Vector3(Math.cos(a)*p.orbitRadius,0,Math.sin(a)*p.orbitRadius));}
      const oLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints(oPts),new THREE.LineDashedMaterial({color:new THREE.Color(p.hex),transparent:true,opacity:.1,dashSize:p.orbitRadius*.18,gapSize:p.orbitRadius*.09}));
      if(inc)oLine.rotation.x=-inc;oLine.computeLineDistances();scene.add(oLine);
      const pMat=new THREE.ShaderMaterial({uniforms:{u_t:{value:0},u_hover:{value:0},u_col:{value:new THREE.Color(p.hex)},u_seed:{value:p.orbitRadius*.41}},vertexShader:PVERT_LIT,fragmentShader:litPlanet(PF_PAL)});
      const pMesh=new THREE.Mesh(new THREE.SphereGeometry(p.radius,32,32),pMat);pMesh.userData={type:"planet",id:p.id};scene.add(pMesh);allTargets.push(pMesh);
      const pOrbHit=new THREE.Mesh(new THREE.RingGeometry(Math.max(.15,p.orbitRadius-p.radius*3.8),p.orbitRadius+p.radius*3.8,96),new THREE.MeshBasicMaterial({transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));
      pOrbHit.rotation.x=-Math.PI/2+(p.orbitTilt||0);pOrbHit.userData={type:"planet",id:p.id};scene.add(pOrbHit);allTargets.push(pOrbHit);
      const pC2=new THREE.Color(p.hex);
      let ring=null,ring2=null;
      if(p.rings){
        const rGeo=new THREE.RingGeometry(p.radius*1.55,p.radius*2.55,64);
        const rMat=new THREE.MeshBasicMaterial({color:pC2.clone().multiplyScalar(.8),side:THREE.DoubleSide,transparent:true,opacity:.35,depthWrite:false});
        ring=new THREE.Mesh(rGeo,rMat);ring.rotation.x=Math.PI/2;ring.rotation.z=0.48;scene.add(ring);
        const rGeo2=new THREE.RingGeometry(p.radius*2.7,p.radius*3.05,64);
        const rMat2=new THREE.MeshBasicMaterial({color:pC2.clone().multiplyScalar(.5),side:THREE.DoubleSide,transparent:true,opacity:.16,depthWrite:false});
        ring2=new THREE.Mesh(rGeo2,rMat2);ring2.rotation.x=Math.PI/2;ring2.rotation.z=0.48;scene.add(ring2);
      }
      const glowSpr=new THREE.Mesh(new THREE.PlaneGeometry(p.radius*7,p.radius*7),new THREE.ShaderMaterial({uniforms:{u_col:{value:new THREE.Color(p.hex)},u_int:{value:.55}},vertexShader:CORONA_VERT,fragmentShader:PGLOW_FRAG,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
      glowSpr.onBeforeRender=(r,sc,cam)=>{glowSpr.quaternion.copy(cam.quaternion);};scene.add(glowSpr);
      pMeshes[p.id]={mesh:pMesh,mat:pMat,glowSpr,oLine,mMeshes:{},ring,ring2};
      p.moons.forEach(m=>{angles[m.id]=m.startAngle;
        const mOPts=[];for(let i=0;i<=64;i++){const a=(i/64)*Math.PI*2;mOPts.push(new THREE.Vector3(Math.cos(a)*m.orbitRadius,0,Math.sin(a)*m.orbitRadius));}
        const mol=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(mOPts),new THREE.LineBasicMaterial({color:new THREE.Color(m.hex),transparent:true,opacity:.16}));mol.rotation.x=m.inclination;mol.visible=false;scene.add(mol);moonOrbitLines[m.id]={line:mol};
        const molHit=new THREE.Mesh(new THREE.RingGeometry(Math.max(.08,m.orbitRadius-m.radius*3),m.orbitRadius+m.radius*3,64),new THREE.MeshBasicMaterial({transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));molHit.rotation.x=-Math.PI/2+m.inclination;molHit.userData={type:"moon",id:m.id,planetId:p.id};scene.add(molHit);allTargets.push(molHit);moonOrbitLines[m.id].hit=molHit;
        const mC=new THREE.Color(p.hex).lerp(new THREE.Color(0xffffff),.25);const mMat=new THREE.MeshStandardMaterial({color:mC.clone().multiplyScalar(.72),emissive:mC,emissiveIntensity:.36,roughness:.6,metalness:.08,bumpMap:moonBumpTex,bumpScale:.018});
        const mMesh=new THREE.Mesh(new THREE.SphereGeometry(m.radius,20,20),mMat);mMesh.userData={type:"moon",id:m.id,planetId:p.id};scene.add(mMesh);allTargets.push(mMesh);pMeshes[p.id].mMeshes[m.id]={mesh:mMesh,mat:mMat};});
    });
    // Narrow (portrait) viewports have a much tighter horizontal FOV than the vertical one the
    // camera is defined by, so the default solarDist crowds the outer orbits off to the side and
    // stacks their floating labels. Back the camera off just enough that the widest orbit still
    // fits comfortably in the horizontal frustum.
    const maxOrbit=Math.max(...PLANETS.map(p=>p.orbitRadius));
    const hFov=2*Math.atan(Math.tan((55*Math.PI/180)/2)*(W/H));
    const fitDist=maxOrbit/Math.tan(hFov*.42);
    const initSolarDist=Math.max(46,Math.min(100,fitDist));
    const camS={mode:"solar",planetId:null,solarAngle:.8,solarDist:initSolarDist,solarDistTarget:initSolarDist,hAngle:.5,vAngle:.55};
    const camStart=initSolarDist*(38/46);
    camera.position.set(camStart*Math.sin(.8),camStart,camStart*Math.cos(.8));camera.lookAt(0,0,0);
    const camLookAt=new THREE.Vector3(0,0,0);
    const RC=new THREE.Raycaster(),M2=new THREE.Vector2();
    let mDown=false,mMoved=false,downX=0,downY=0,lastMX=0,lastMY=0,lastHovMoon=null;
    const hov={current:null};
    const getND=e=>{const r=cv.getBoundingClientRect();M2.x=((e.clientX-r.left)/r.width)*2-1;M2.y=-((e.clientY-r.top)/r.height)*2+1;};
    const exit=()=>{if(camS.mode==="planet"){camS.mode="solar";camS.planetId=null;cbRefs.current.onExitPlanet();}};
    const enterPlanetMode=id=>{
      const pl=PLANETS.find(x=>x.id===id),pPos=pMeshes[id].mesh.position;
      const dx=camera.position.x-pPos.x,dz=camera.position.z-pPos.z,dy=camera.position.y-(pPos.y+pl.radius*5);
      camS.hAngle=Math.atan2(dx,dz);camS.vAngle=Math.max(.32,Math.min(.85,Math.atan2(dy,Math.hypot(dx,dz))));
      camS.mode="planet";camS.planetId=id;cbRefs.current.onEnterPlanet(id);
    };
    const onMD=e=>{mDown=true;mMoved=false;downX=e.clientX;downY=e.clientY;lastMX=e.clientX;lastMY=e.clientY;};
    const onMM=e=>{
      getND(e);RC.setFromCamera(M2,camera);const hits=RC.intersectObjects(allTargets);hov.current=hits.length?hits[0].object.userData:null;
      const newHM=hov.current?.type==="moon"?hov.current.id:null;
      if(newHM!==lastHovMoon){lastHovMoon=newHM;if(newHM){const pl=PLANETS.find(p=>p.id===hov.current.planetId);cbRefs.current.onHoverMoon?.(pl?.moons.find(m=>m.id===newHM),e.clientX,e.clientY);}else cbRefs.current.onHoverMoon?.(null,0,0);}
      if(mDown){const dx=e.clientX-downX,dy=e.clientY-downY;if(Math.abs(dx)>3||Math.abs(dy)>3)mMoved=true;
        if(mMoved){const ddx=e.clientX-lastMX,ddy=e.clientY-lastMY;if(camS.mode==="solar")camS.solarAngle-=ddx*.007;else{camS.hAngle-=ddx*.008;camS.vAngle=Math.max(.08,Math.min(1.35,camS.vAngle+ddy*.005));}}lastMX=e.clientX;lastMY=e.clientY;}
      cv.style.cursor=hov.current?"pointer":(mDown&&mMoved)?"grabbing":"grab";
    };
    const onMU=e=>{mDown=false;if(mMoved){mMoved=false;return;}mMoved=false;
      getND(e);RC.setFromCamera(M2,camera);const hits=RC.intersectObjects(allTargets);if(!hits.length)return;
      const ud=hits[0].object.userData;
      if(ud.type==="star")cbRefs.current.onStarClick();
      else if(ud.type==="planet"){if(camS.mode==="solar")enterPlanetMode(ud.id);else if(camS.planetId===ud.id)cbRefs.current.onEnterPlanet(ud.id);else enterPlanetMode(ud.id);}
      else if(ud.type==="moon"&&camS.mode==="planet"&&camS.planetId===ud.planetId){const pl=PLANETS.find(p=>p.id===ud.planetId);cbRefs.current.onMoonClick(pl.moons.find(m=>m.id===ud.id));}
    };
    const onKD=e=>{if(e.key==="Escape"||e.key===" ")exit();};
    const onW=e=>{if(camS.mode==="solar")camS.solarDistTarget=Math.max(22,Math.min(100,camS.solarDistTarget+e.deltaY*.09));else if(e.deltaY>15)exit();};
    const onR=()=>{camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setSize(window.innerWidth,window.innerHeight);};
    let pinching=false,touchDist=0;
    const tDist=ts=>Math.hypot(ts[0].clientX-ts[1].clientX,ts[0].clientY-ts[1].clientY);
    const onTS=e=>{
      if(e.touches.length===1){mDown=true;mMoved=false;downX=e.touches[0].clientX;downY=e.touches[0].clientY;lastMX=downX;lastMY=downY;}
      else if(e.touches.length===2){pinching=true;mDown=false;touchDist=tDist(e.touches);}
    };
    const onTM=e=>{
      if(pinching&&e.touches.length===2){
        e.preventDefault();
        const d=tDist(e.touches),delta=touchDist-d;touchDist=d;
        if(camS.mode==="solar")camS.solarDistTarget=Math.max(22,Math.min(100,camS.solarDistTarget+delta*.35));
        else if(delta>12)exit();
        return;
      }
      if(mDown&&e.touches.length===1){
        e.preventDefault();
        const cx=e.touches[0].clientX,cy=e.touches[0].clientY;
        const dx=cx-downX,dy=cy-downY;if(Math.abs(dx)>3||Math.abs(dy)>3)mMoved=true;
        if(mMoved){const ddx=cx-lastMX,ddy=cy-lastMY;if(camS.mode==="solar")camS.solarAngle-=ddx*.007;else{camS.hAngle-=ddx*.008;camS.vAngle=Math.max(.08,Math.min(1.35,camS.vAngle+ddy*.005));}}
        lastMX=cx;lastMY=cy;
      }
    };
    const onTE=e=>{
      if(e.touches.length<2)pinching=false;
      if(!mDown)return;mDown=false;
      if(mMoved){mMoved=false;return;}
      mMoved=false;
      const tch=e.changedTouches[0];if(!tch)return;
      const r=cv.getBoundingClientRect();M2.x=((tch.clientX-r.left)/r.width)*2-1;M2.y=-((tch.clientY-r.top)/r.height)*2+1;
      RC.setFromCamera(M2,camera);const hits=RC.intersectObjects(allTargets);if(!hits.length)return;
      const ud=hits[0].object.userData;
      if(ud.type==="star")cbRefs.current.onStarClick();
      else if(ud.type==="planet"){if(camS.mode==="solar")enterPlanetMode(ud.id);else if(camS.planetId===ud.id)cbRefs.current.onEnterPlanet(ud.id);else enterPlanetMode(ud.id);}
      else if(ud.type==="moon"&&camS.mode==="planet"&&camS.planetId===ud.planetId){const pl=PLANETS.find(p=>p.id===ud.planetId);cbRefs.current.onMoonClick(pl.moons.find(m=>m.id===ud.id));}
    };
    cv.addEventListener("mousedown",onMD);cv.addEventListener("mousemove",onMM);cv.addEventListener("mouseup",onMU);cv.addEventListener("wheel",onW);cv.addEventListener("touchstart",onTS,{passive:true});cv.addEventListener("touchmove",onTM,{passive:false});cv.addEventListener("touchend",onTE);window.addEventListener("keydown",onKD);window.addEventListener("resize",onR);cv.style.cursor="grab";
    let t=0;
    const loop=()=>{
      rafRef.current=requestAnimationFrame(loop);t+=.01;
      for(let i=0;i<DN;i++){dp[i*3]+=dv[i*3];dp[i*3+1]+=dv[i*3+1];dp[i*3+2]+=dv[i*3+2];if(dp[i*3]>85)spD(i);}dustGeo.attributes.position.needsUpdate=true;
      innerBelt.rotation.y+=.00018;innerBelt2.rotation.y+=.00012;outerBelt.rotation.y+=.00008;outerBelt2.rotation.y+=.00006;
      if(t>=nextSST){nextSST=t+7+Math.random()*9;const s=SS.find(s=>!s.active);if(s){s.active=true;s.life=0;const th=Math.random()*Math.PI*2,ph=(Math.random()-.5)*1.2,r=70;s.x=r*Math.cos(ph)*Math.cos(th);s.y=r*Math.sin(ph);s.z=r*Math.cos(ph)*Math.sin(th);const sp=1.4+Math.random()*.7;s.dx=-s.x/r*sp+(Math.random()-.5)*.35;s.dy=-s.y/r*sp+(Math.random()-.5)*.2;s.dz=-s.z/r*sp+(Math.random()-.5)*.35;}}
      SS.forEach(s=>{if(!s.active)return;s.life+=.01;if(s.life>.5){s.active=false;s.mat.opacity=0;return;}s.x+=s.dx;s.y+=s.dy;s.z+=s.dz;const dn=Math.sqrt(s.dx**2+s.dy**2+s.dz**2),tl=22;s.pa[0]=s.x-s.dx/dn*tl;s.pa[1]=s.y-s.dy/dn*tl;s.pa[2]=s.z-s.dz/dn*tl;s.pa[3]=s.x;s.pa[4]=s.y;s.pa[5]=s.z;s.geo.attributes.position.needsUpdate=true;const pr=s.life/.5;s.mat.opacity=pr<.3?pr/.3*.9:(1-pr)/.7*.9;});
      starMat.uniforms.u_t.value=t;starLight.intensity=6.5+Math.sin(t*2)*1.5;starLight2.intensity=3+Math.cos(t*1.4)*1.;starMesh.rotation.y+=.0018;
      PLANETS.forEach(p=>{
        const frozen=camS.mode==="planet"&&camS.planetId===p.id;if(!frozen)angles[p.id]+=p.orbitSpeed;
        const inc=p.orbitTilt||0;const px=Math.cos(angles[p.id])*p.orbitRadius,py=Math.sin(angles[p.id])*p.orbitRadius*Math.sin(inc),pz=Math.sin(angles[p.id])*p.orbitRadius*Math.cos(inc);
        const pm=pMeshes[p.id];pm.mesh.position.set(px,py,pz);pm.mesh.rotation.y+=.005;
        if(pm.ring){pm.ring.position.set(px,py,pz);pm.ring2.position.set(px,py,pz);}
        const hv=hov.current?.id===p.id&&hov.current?.type==="planet",active=camS.mode==="planet"&&camS.planetId===p.id;
        // Featured planets (Games, AI) glow brighter and breathe slowly; the rest stay still.
        pm.glowSpr.position.set(px,py,pz);{const F=!!p.featured,pulse=F?Math.sin(t*1.6+angles[p.id]*3.):0;const u=pm.glowSpr.material.uniforms.u_int;u.value+=(((active||hv)?1.1:F?.95+.15*pulse:.5)-u.value)*.1;
          const sc=(hv?1.15:1)*(1+.035*pulse);pm.mesh.scale.setScalar(pm.mesh.scale.x+(sc-pm.mesh.scale.x)*.12);
          pm.oLine.material.opacity+=(((active||hv)?.45:.1)-pm.oLine.material.opacity)*.1;}
        if(pm.ring){pm.ring.material.opacity=active?.45:hv?.40:.35;}
        pm.mat.uniforms.u_t.value=t;{const th=active?.9:hv?.55:0;pm.mat.uniforms.u_hover.value+=(th-pm.mat.uniforms.u_hover.value)*.1;}
        if(trails[p.id]){const tr=trails[p.id];for(let i=0;i<TRAIL_N;i++){const a=angles[p.id]-(i/TRAIL_N)*TRAIL_ARC;tr.pos[i*3]=Math.cos(a)*p.orbitRadius;tr.pos[i*3+1]=Math.sin(a)*p.orbitRadius*Math.sin(inc);tr.pos[i*3+2]=Math.sin(a)*p.orbitRadius*Math.cos(inc);const al=((TRAIL_N-i)/TRAIL_N)*.6;tr.col[i*3]=tr.r*al;tr.col[i*3+1]=tr.g*al;tr.col[i*3+2]=tr.b*al;}tr.geo.attributes.position.needsUpdate=true;tr.geo.attributes.color.needsUpdate=true;}
        p.moons.forEach(m=>{angles[m.id]+=m.orbitSpeed;const a2=angles[m.id],ci=Math.cos(m.inclination),si=Math.sin(m.inclination);
          const mx=px+Math.cos(a2)*m.orbitRadius,my=py-Math.sin(a2)*m.orbitRadius*si,mz=pz+Math.sin(a2)*m.orbitRadius*ci;
          const mm=pm.mMeshes[m.id];mm.mesh.position.set(mx,my,mz);mm.mesh.rotation.y+=.015;
          moonOrbitLines[m.id].line.position.set(px,py,pz);moonOrbitLines[m.id].line.visible=active;
          moonOrbitLines[m.id].hit.position.set(px,py,pz);
          mm.mat.emissiveIntensity=hov.current?.id===m.id&&hov.current?.type==="moon"?1.0:active?.50+Math.sin(t+a2)*.1:.38;});
      });
      camS.solarDist+=(camS.solarDistTarget-camS.solarDist)*.09;
      const SD=camS.solarDist,SH=SD*.82;
      if(camS.mode==="solar"){tmp1.set(SD*Math.sin(camS.solarAngle),SH,SD*Math.cos(camS.solarAngle));camera.position.lerp(tmp1,.06);camLookAt.lerp(new THREE.Vector3(0,0,0),.07);}
      else{const p=PLANETS.find(x=>x.id===camS.planetId),pPos=pMeshes[p.id].mesh.position;const maxMR=p.moons.length?Math.max(...p.moons.map(m=>m.orbitRadius)):p.radius;const dist=Math.max(maxMR*2.8,p.radius*7);tmp1.set(pPos.x+dist*Math.sin(camS.hAngle)*Math.cos(camS.vAngle),pPos.y+p.radius*5+dist*Math.sin(camS.vAngle),pPos.z+dist*Math.cos(camS.hAngle)*Math.cos(camS.vAngle));camera.position.lerp(tmp1,.045);tmp2.copy(pPos);camLookAt.lerp(tmp2,.05);}
      camera.lookAt(camLookAt);
      if(hintRef.current)hintRef.current.textContent=camS.mode==="planet"?"DRAG TO ORBIT · CLICK MOONS · ESC":"DRAG · SCROLL TO ZOOM · CLICK PLANETS";
      const cw=renderer.domElement.clientWidth,ch=renderer.domElement.clientHeight;
      ALL_ITEMS.forEach(item=>{const el=labRefs.current[item.id];if(!el)return;
        if(item.type==="star")pv.set(0,4.2,0);
        else if(item.type==="planet"){const pm=pMeshes[item.id];pv.copy(pm.mesh.position);pv.y+=PLANETS.find(p=>p.id===item.id).radius+.6;}
        else{const p=PLANETS.find(x=>x.id===item.planetId);const mm=pMeshes[item.planetId].mMeshes[item.id];pv.copy(mm.mesh.position);pv.y+=p.moons.find(m=>m.id===item.id).radius+.2;}
        pv.project(camera);if(pv.z>1){el.style.opacity="0";return;}
        const padX=Math.min(60,cw*.14),padY=Math.min(28,ch*.06);
        el.style.left=Math.max(padX,Math.min(cw-padX,(pv.x+1)/2*cw))+"px";
        el.style.top=Math.max(padY,Math.min(ch-padY,(-pv.y+1)/2*ch))+"px";
        const hv=hov.current?.id===item.id,inS=camS.mode==="solar",inP=camS.mode==="planet",apid=camS.planetId;
        const vis=(item.type==="star")||(item.type==="planet"&&(inS||(inP&&item.id===apid)))||(item.type==="moon"&&inP&&item.planetId===apid);
        el.style.opacity=vis?(hv?"1":".75"):"0";el.style.transform=`translate(-50%,-100%) translateY(-4px) scale(${hv?1.08:1})`;});
      renderer.render(scene,camera);
    };
    loop();
    return()=>{cancelAnimationFrame(rafRef.current);cv.removeEventListener("mousedown",onMD);cv.removeEventListener("mousemove",onMM);cv.removeEventListener("mouseup",onMU);cv.removeEventListener("wheel",onW);cv.removeEventListener("touchstart",onTS);cv.removeEventListener("touchmove",onTM);cv.removeEventListener("touchend",onTE);window.removeEventListener("keydown",onKD);window.removeEventListener("resize",onR);renderer.dispose();};
  },[]);
  return(<div style={{position:"relative",width:"100%",height:"100%"}}>
    <canvas ref={cvRef} style={{position:"absolute",inset:0,width:"100%",height:"100%",touchAction:"none"}}/>
    {ALL_ITEMS.map(item=>(<div key={item.id} ref={el=>{labRefs.current[item.id]=el;}} style={{position:"absolute",pointerEvents:"none",fontFamily:"'Space Grotesk',sans-serif",transition:"opacity .2s,transform .2s",userSelect:"none"}}>{(()=>{const pl=item.type==="planet"?PLANETS.find(p=>p.id===item.id):null;const hx=pl?.hex||item.hex;const feat=!!pl?.featured;
      return(<div style={{fontSize:item.type==="moon"?".65rem":".73rem",fontWeight:feat?700:600,color:feat?"#fff":"#e8e8f0",whiteSpace:"nowrap",background:"rgba(5,5,14,.78)",backdropFilter:"blur(6px)",padding:item.type==="moon"?".15rem .42rem":".2rem .58rem",borderRadius:"5px",border:`1px solid ${hx}${feat?"77":"33"}`,textShadow:`0 0 12px ${hx}`}}>{item.label}</div>);})()}</div>))}
    <div ref={hintRef} style={{position:"absolute",bottom:"1.5rem",left:"1.5rem",fontFamily:"'JetBrains Mono',monospace",fontSize:".57rem",color:`${STAR.hex}44`,letterSpacing:".12em",userSelect:"none"}}/>
    <div style={{position:"absolute",inset:0,pointerEvents:"none",background:"radial-gradient(ellipse at center,transparent 40%,rgba(0,0,8,.5) 100%)"}}/>
  </div>);
}


export default function Portfolio(){
  const navigate=useNavigate();
  const[activePlanetId,setActivePlanetId]=useState(null);
  const[searchParams,setSearchParams]=useSearchParams();
  const[panelData,setPanelData]=useState(()=>{
    const id=searchParams.get("project");
    const m=id&&PLANETS.flatMap(p=>p.moons).find(m=>m.id===id);
    return m?{type:"project",project:m}:null;
  });
  // Keep ?project=<id> in the address bar in sync with the open project, so the link can be shared.
  useEffect(()=>{
    const id=panelData?.type==="project"?panelData.project.id:null;
    if((searchParams.get("project")||null)===id)return;
    setSearchParams(id?{project:id}:{},{replace:true});
  },[panelData]);
  const[warp,setWarp]=useState(false);
  const[hovMoon,setHovMoon]=useState({data:null,x:0,y:0});
  const[showNavHint,setShowNavHint]=useState(true);
  const lang="en";
  const[quickNavOpen,setQuickNavOpen]=useState(false);
  const onStarClick=useCallback(()=>setPanelData({type:"star"}),[]);
  const onMoonClick=useCallback(proj=>setPanelData({type:"project",project:proj}),[]);
  const[navFilter,setNavFilter]=useState("all");
  const[jumpAll,setJumpAll]=useState(false);
  const onEnterPlanet=useCallback(id=>{setActivePlanetId(id);setPanelData(null);setWarp(true);setTimeout(()=>setWarp(false),280);setTimeout(()=>{setNavFilter(id);setQuickNavOpen(true);},750);},[]);
  const onExitPlanet=useCallback(()=>{setActivePlanetId(null);setPanelData(null);},[]);
  const onHoverMoon=useCallback((data,x,y)=>setHovMoon({data,x,y}),[]);
  return(<LangContext.Provider value={lang}><div style={{width:"100%",height:"100vh",background:"#000008",overflow:"hidden",position:"relative"}}>
    <div style={{position:"absolute",inset:0,zIndex:0}}><SpaceBg c={STAR.hex}/></div>
    <SolarScene onStarClick={onStarClick} onMoonClick={onMoonClick} onEnterPlanet={onEnterPlanet} onExitPlanet={onExitPlanet} onHoverMoon={onHoverMoon}/>
    <>
    <Header onHome={()=>navigate("/")} onAbout={()=>navigate("/about")} onProjects={()=>{setNavFilter("all");setJumpAll(false);setQuickNavOpen(o=>!o);}} onContact={()=>navigate("/contact")}/>
    <QuickNav open={quickNavOpen} jumpToAll={jumpAll} filter={navFilter} onFilterChange={setNavFilter} onClose={()=>setQuickNavOpen(false)} onSelectProject={m=>{setPanelData({type:"project",project:m});setQuickNavOpen(false);}}/>
    <PlanetNav onSelect={id=>{setNavFilter(id);setJumpAll(false);setQuickNavOpen(true);}}/>
    {showNavHint&&<NavHint onDone={()=>setShowNavHint(false)}/>}
    {activePlanetId&&<HUD planetId={activePlanetId}/>}
    {panelData?.type==="star"&&<StarPanel initialTab="about" onClose={()=>setPanelData(null)}/>}
    {panelData?.type==="project"&&(panelData.project.categories?.some(c=>!c.isOverview)
      ? <CaseStudy project={panelData.project} onClose={()=>setPanelData(null)}/>
      : <ProjectPanel project={panelData.project} onClose={()=>setPanelData(null)}/>)}
    {hovMoon.data&&!panelData&&<MoonTooltip moon={hovMoon.data} x={hovMoon.x} y={hovMoon.y}/>}
    {warp&&<div style={{position:"fixed",inset:0,zIndex:300,pointerEvents:"none",background:"radial-gradient(ellipse at center,rgba(180,220,255,.14) 0%,rgba(100,160,255,.06) 45%,transparent 70%)",animation:"warpIn .28s ease-out forwards"}}/>}
    <StatusBar/>
    </>
  </div></LangContext.Provider>);
}

