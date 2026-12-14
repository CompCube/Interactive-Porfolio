import { useState, useRef, useEffect, useCallback, createContext, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as THREE from "three";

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

const gd=id=>`https://drive.google.com/thumbnail?id=${id}&sz=w1200`;
const GH_USER="CompCube",GH_REPO="Interactive-Porfolio",GH_BRANCH="main";
const gh=path=>`https://raw.githubusercontent.com/${GH_USER}/${GH_REPO}/${GH_BRANCH}/portfolio-media/${path}`;

const LANGS=["ca","es","en"];
const STRINGS={
  ca:{overview:"Resum",aboutProject:"Sobre el projecte",features:"Característiques",explore:"Explorar",devProgress:"Progrés de desenvolupament",howItWorks:"Com funciona",prevSlide:"‹ Anterior",nextSlide:"Següent ›",shortVideo:"Vídeo curt",fullShowcase:"Vídeo complet",hintZoomT:"ZOOM",hintZoomD:"Roda del ratolí per acostar-te o allunyar-te.",hintMoveT:"MOURE'S",hintMoveD:"Clica i arrossega per girar la vista.",hintPlanetT:"PLANETES",hintPlanetD:"Cada planeta és una categoria de projectes.",hintMoonT:"LLUNES",hintMoonD:"Cada lluna és un projecte individual."},
  es:{overview:"Resumen",aboutProject:"Sobre el proyecto",features:"Características",explore:"Explorar",devProgress:"Progreso de desarrollo",howItWorks:"Cómo funciona",prevSlide:"‹ Anterior",nextSlide:"Siguiente ›",shortVideo:"Vídeo corto",fullShowcase:"Vídeo completo",hintZoomT:"ZOOM",hintZoomD:"Rueda del ratón para acercarte o alejarte.",hintMoveT:"MOVERSE",hintMoveD:"Haz clic y arrastra para girar la vista.",hintPlanetT:"PLANETAS",hintPlanetD:"Cada planeta es una categoría de proyectos.",hintMoonT:"LUNAS",hintMoonD:"Cada luna es un proyecto individual."},
  en:{overview:"Overview",aboutProject:"About This Project",features:"Features",explore:"Explore",devProgress:"Dev Progress",howItWorks:"How It Works",prevSlide:"‹ Prev Slide",nextSlide:"Next Slide ›",shortVideo:"Short Video",fullShowcase:"Full Showcase",hintZoomT:"ZOOM",hintZoomD:"Scroll wheel to zoom in and out.",hintMoveT:"MOVE",hintMoveD:"Click and drag to rotate the view.",hintPlanetT:"PLANETS",hintPlanetD:"Each planet is a project category.",hintMoonT:"MOONS",hintMoonD:"Each moon is an individual project."},
};
const LangContext=createContext("en");
const useT=()=>{const lang=useContext(LangContext);return k=>STRINGS[lang]?.[k]??STRINGS.en[k]??k;};
const TARGET_DATE="2026-10-31T00:00:00";
const bgEnv="radial-gradient(ellipse at 50% 50%,#041408,#020a04)";
const bgTeal="radial-gradient(ellipse at 50% 50%,#041410,#020a08)";
const bgBlue="radial-gradient(ellipse at 50% 50%,#040a18,#020508)";
const bgSH="radial-gradient(ellipse at 50% 50%,#041422,#020a14)";
const bgIM="radial-gradient(ellipse at 50% 50%,#181200,#0c0c00)";
const bgN="radial-gradient(ellipse at 50% 50%,#120820,#060210)";
const bg0="radial-gradient(ellipse at 40% 60%,#001a22,#000810)";
const bg1="radial-gradient(ellipse at 50% 40%,#001824,#000810)";
const bg2="radial-gradient(ellipse at 60% 50%,#001020,#00060e)";

const HE_CATEGORIES=[
  {id:"introduction",label:"Introduction",icon:"📋",hex:"#66ccdd",
   lead:"Hollow End turns the environment itself into the main gameplay mechanic. No combat, only exploration and decisions.",
   text:"Hollow End is built around a simple creative challenge: can the environment itself become the main gameplay mechanic? Set inside an abandoned subway station, the game replaces combat with exploration, environmental puzzles, and decision-making, encouraging players to observe their surroundings rather than simply move through them.\n\nDrawing inspiration from real underground transit architecture, Hollow End transforms familiar spaces into unsettling ones through repetition, scale, lighting, and atmosphere. Structure is the foundation. Atmosphere is the goal.",
   subcategories:[
     {id:"core-idea",label:"Core Idea",imgs:[
       {label:"What is Hollow End?",src:gh("games/hollow-end/introduction/core-idea/01-what-is-this-project.png"),bg:bg0,caption:"Hollow End is my Final Degree Project in Game Design and Development, created as an opportunity to push my skills in environment art, technical production, and real-time optimization toward the career I want to pursue: Technical Art.\n\nI've always been drawn to games that reward curiosity, puzzles, strategy, and worlds that invite players to stop, observe, and think. That led me to a simple idea: what if the space itself became the main mechanic? The answer took the form of an escape-room experience where progression depends on exploration and decision-making rather than traditional gameplay systems.\n\nBeyond making a game, I wanted to understand how professional studios build production-ready environments from scratch: from modular kits and material pipelines to optimization, shaders, lighting, and final implementation. Hollow End became the project through which I could explore every stage of that process."},
     ]},
     {id:"concepts-references",label:"Concepts, References & Inspiration",imgs:[
       {label:"Liminal Spaces",src:gh("games/hollow-end/introduction/concepts-references/01-liminal-space.png"),bg:bg1,caption:"Liminal spaces are transitional environments that exist between destinations, empty schools, endless corridors, abandoned hospitals, or underground stations. Defined by ambiguity, unsettling silence, and a distinct atmospheric tension, these spaces often feel suspended in time.\n\nThis concept became one of the project's main design pillars, using silence, lighting, and emptiness to create discomfort and anticipation instead of relying on traditional horror resources."},
       {label:"Backrooms",src:gh("games/hollow-end/introduction/concepts-references/02-backrooms.png"),bg:bg2,caption:"The Backrooms is an internet horror concept describing a seemingly infinite and surreal space detached from reality. Characterized by repetitive architecture, artificial lighting, and a subtle sense of unease, it transforms familiar environments into places that feel strangely wrong.\n\nRather than recreating the concept directly, I used its visual language as inspiration. Endless repetition, sterile architecture, and spaces stripped of context became the foundation for environments that feel believable, yet subtly disconnected from reality."},
       {label:"U-Bahn (Berlin)",src:gh("games/hollow-end/introduction/concepts-references/03-ubhans.png"),bg:"radial-gradient(ellipse at 50% 50%,#080a14,#040608)",caption:"Berlin's U-Bahn became the primary architectural reference for Hollow End. Its modular construction, clean geometry, and restrained visual language naturally translated into a reusable environment system capable of building large interconnected spaces while maintaining a strong sense of scale and realism.\n\nMore than 300 reference photographs were taken during a visit to Berlin, documenting materials, lighting, signage, wear, and transitional spaces. This research helped define the visual identity and proportions of the entire project."},
       {label:"Ghost Stations (Barcelona)",src:gh("games/hollow-end/introduction/concepts-references/04-barcelona-ghost-station.png"),bg:"radial-gradient(ellipse at 55% 45%,#100808,#060404)",caption:"Barcelona's abandoned and inaccessible stations inspired the deteriorated areas of the game, introducing unfinished spaces and signs of long-term neglect. These environments reinforced the idea of familiar places stripped of their original purpose."},
     ]},
     {id:"game-feeling",label:"Game Feeling",imgs:[
       {label:"Kenopsia",src:gh("games/hollow-end/introduction/game-feeling/01-kenopsia.png"),bg:bg0,caption:"Kenopsia is the strange feeling of being in a place that is normally full of people but now stands completely empty: an abandoned hospital, a deserted school, or a silent subway station. Familiar and functional spaces suddenly feel unsettling simply because something is missing.\n\nThis idea became the emotional foundation of Hollow End, that aims to create tension through claustrophobia, silence, and subtle discomfort, placing the player in environments that feel believable yet slightly wrong, as if something beneath the surface has been forgotten."},
     ]},
   ]},
  {id:"narrative",label:"Narrative",icon:"📖",hex:"#cc88ff",
   lead:"The story is told entirely through the environment, with no cutscenes or dialogue. Two branching paths shape what players uncover.",
   text:"Hollow End tells its story entirely through the environment. There are no cutscenes, no dialogue, and almost no direct exposition. Instead, players uncover the station's history by exploring its spaces, observing what happened there, and piecing together the clues left behind.\n\nThe game is divided into two distinct narrative paths, each tied to a different side of the station. The Backroom follows a more surreal and unsettling logic, detached from conventional reality and shaped by repetition, isolation, and the unknown. In contrast, the Abandoned zone tells a more grounded story centered around the criminal group that took refuge within the station's decaying infrastructure.\n\nDepending on the path they choose, players gradually discover different fragments of the station's history and assemble their own understanding of what happened beneath the city.",
   subcategories:[
     {id:"story-setting",label:"Story & Setting",imgs:[
       {label:"Synopsis",src:gh("games/hollow-end/narrative/story-setting/01-synopsis.png"),bg:bgN,caption:"After a shift that felt endless, you board the last metro home. Exhausted and half-asleep, you barely notice the train has stopped until you look up and realize something is wrong. The station's name is missing, there's just a blank, faded sign, and no other passenger in sight. Your phone has no signal. The train doors remain open. Ahead of you, the end of the platform splits into two paths: the cold, artificial light of maintenance corridors that somehow are still running, or a stairwell descending into the darkness of the abandoned tracks.\n\nFrom that moment on, you are on your own. Every object you pick up, every clue you follow, and every choice you make shapes the story you will uncover, and determines whether you ever find your way back out or die trying."},
       {label:"Lore & World Context",src:gh("games/hollow-end/narrative/story-setting/02-lore-and-world-context.png"),bg:"radial-gradient(ellipse at 55% 45%,#140a22,#070314)",caption:"The station never worked correctly from the day it opened. Officially, it was closed due to persistent technical issues, electrical failures, and unexplained blackouts. Workers reported losing their sense of direction in corridors they knew by heart, while malfunctions appeared without any clear cause.\n\nOver time, the station was abandoned and fractured into two distinct states. One became the Backroom: clean, illuminated, and detached from conventional reality, where the space itself, and whatever inhabits it, became the main threat. The other fell into darkness and decay, gradually attracting a criminal group that used its isolation as a hideout and a place to record their crimes. Unlike the Backroom, here the danger is tangible and much closer than you might expect."},
       {label:"What Happened Here",src:gh("games/hollow-end/narrative/story-setting/03-what-happened-here.png"),bg:"radial-gradient(ellipse at 50% 60%,#1a0808,#0a0404)",caption:"The station's malfunction was never explained. Workers arrived late to shifts without knowing why. Blackouts happened on schedules that matched nothing in the electrical system. The closure was formal and quiet. What caused the spatiotemporal failure that turned part of the station into a Backroom is never stated. The criminal group arrived later, drawn by the isolation. The chains, the blood, the active security camera and the room with tools are theirs. The loop and the darkness predate them."},
       {label:"Why Two Story Paths?",src:gh("games/hollow-end/narrative/story-setting/04-why-2-story.png"),bg:"radial-gradient(ellipse at 45% 55%,#0e0a1e,#05030f)",caption:"Hollow End features two distinct story paths that shape the player's experience from the very beginning, turning choice into one of the game's core mechanics. Beyond encouraging replayability, this structure allowed me to explore liminal spaces from two opposing perspectives: the surreal and detached logic of the Backroom, and the grounded decay of the Abandoned zone. By separating these environments into different narrative branches, the project expands beyond a single horror concept and explores how atmosphere, light, and space influence the way players experience fear.\n\nTwo paths, two stories, and two interpretations of liminal horror: one detached from reality, the other rooted in human decay. From the very beginning, players shape both their journey and their understanding of what lies beneath the city."},
     ]},
     {id:"env-storytelling",label:"Environmental Storytelling",imgs:[
       {label:"How Narrative is Delivered",src:gh("games/hollow-end/narrative/environmental-storytelling/01-what-happened-here.png"),bg:"radial-gradient(ellipse at 40% 50%,#100a1e,#060410)",caption:"Every piece of narrative in Hollow End is delivered through the environment itself. Notes, maintenance logs, graffiti, blood trails, and abandoned objects all serve a dual purpose: guiding the player while gradually revealing the station's history.\n\nA post-it with the combination to an electrical panel is also evidence of the station's dysfunction. A worker's diary explains the blackouts and disorientation, hinting that something was wrong long before the player arrived. In Hollow End, progression and storytelling are inseparable, the clues that unlock the next area are often the same clues that explain what happened there."},
       {label:"Plot Points",src:gh("games/hollow-end/narrative/environmental-storytelling/02-plot-points.png"),bg:"radial-gradient(ellipse at 50% 40%,#0e0818,#06040e)",caption:"Several moments reinforce this approach. Shortly after arriving at the station, the player reaches a central hall where the environment splits into two distinct paths: L2, the illuminated and sterile Backroom, and L1, the dark and decaying Abandoned zone. From the very beginning, the player's choice determines not only the route they will follow, but also the story they will experience.\n\nIn the Backroom, an abandoned chair chained to the floor and a lantern left behind suggest events that are never fully explained. In the Abandoned zone, the player uncovers traces of the criminal group that once occupied the station, gradually piecing together their story through the spaces they left behind.\n\nThe station keeps its secrets until the very end, leaving players to decide how much of what happened they truly understand."},
     ]},
     {id:"endings",label:"Endings",imgs:[
       {label:"Endings",src:gh("games/hollow-end/narrative/endings/01-endings.png"),bg:"radial-gradient(ellipse at 50% 45%,#0a1a0a,#040a04)",caption:"**Good Endings** — Three ways out of the station — Elevator, Ventilation, and Sewers — each reachable through a different combination of paths and choices. Escaping is possible, but never guaranteed: knowing the way out and surviving long enough to reach it are two different challenges.\n\n**Bad Endings: Zone 0 (Backroom)** — The Backroom rarely kills you outright — it traps you instead. Whether you're caught in an endless loop, lost in spaces that no longer follow the station's logic, or confronted by something that should not exist, every ending reflects the same unsettling idea: some places were never meant to be escaped.\n\n**Bad Endings: Hollow End (Abandoned Zone)** — In the Abandoned zone, danger is immediate and tangible. Exposed wiring, flooded tunnels, and encounters with the wrong people turn every mistake into a consequence. Here, survival depends not on understanding the impossible, but on making the right choices before it's too late."},
     ]},
   ]},
  {id:"gameplay",label:"Gameplay & Level Design",icon:"🕹️",hex:"#aadd88",
   lead:"There's no combat. Only exploration, observation and decision-making drive the tension.",
   text:"Hollow End is a first-person horror game built around exploration, observation, and decision-making. There is no combat: the player can only move, interact with objects, and manage the station's systems. Tension and anxiety come from the environment itself and the threats hidden within the darkness.",
   subcategories:[
     {id:"core-loop",label:"Core Loop",imgs:[
       {label:"What the Player Does",src:gh("games/hollow-end/gameplay/core-loop/01-game-loop.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a04,#050e02)",caption:"The player explores an interconnected subway station in first person, collecting objects, solving environmental puzzles, and gradually unlocking new areas. Progression follows a simple principle: obstacles are introduced before their solutions, encouraging players to revisit familiar spaces with new information and tools.\n\nAs the game progresses, previously safe areas take on new meaning. Restoring power to the station, for example, unlocks the final elevator but also electrifies the flooded platform leading to it, forcing players to search for an alternative route. Elsewhere, a corridor that once served as a regular passage becomes a spatial trap, twisting into a looping sequence that can only be escaped by interpreting subtle changes in the environment.\n\nWhat begins as quiet exploration gradually turns into survival, as players are forced to rethink routes, manage resources, and adapt to an increasingly hostile station."},
       {label:"Progression Logic",src:gh("games/hollow-end/gameplay/core-loop/02-progression-logic.png"),bg:"radial-gradient(ellipse at 45% 55%,#081604,#040e02)",caption:"The game's difficulty unfolds in layers. The opening sections focus on exploration and spatial understanding, allowing players to learn the station's layout without immediate danger.\n\nHalfway through the experience, the rules change. Blackouts become a serious threat, enemies emerge, and spaces that once felt safe transform into places the player must survive."},
     ]},
     {id:"level-design",label:"Level Design",imgs:[
       {label:"Map Structure",src:gh("games/hollow-end/gameplay/level-design/01-map.png"),bg:"radial-gradient(ellipse at 50% 50%,#081402,#050a02)",caption:"The station is split into two main sections: the surreal and mysterious Backroom, and the decaying Abandoned Zone. Both are composed of interconnected areas linked by puzzles, environmental hazards, and object dependencies rather than a linear sequence.\n\nWhile players are free to move throughout the station, progression relies on revisiting familiar spaces with new tools and information. For instance, restoring power unlocks the final elevator, but also electrifies the flooded platform, forcing players to find an alternative route through the underground labyrinth."},
       {label:"Zone & Subzone Design",src:gh("games/hollow-end/gameplay/level-design/02-subzone-design.png"),bg:"radial-gradient(ellipse at 55% 45%,#091604,#04100a)",caption:"Each area was designed around the same three questions: what challenge does it introduce, what danger does it create, and what reward justifies the risk? Every zone serves a distinct gameplay purpose, gradually teaching new mechanics and transforming previously safe spaces into hostile ones."},
       {label:"Objects",src:gh("games/hollow-end/gameplay/level-design/03-objects.png"),bg:"radial-gradient(ellipse at 45% 55%,#0a1804,#06100a)",caption:"Every object in Hollow End belongs to one of two categories: interactables, which drive progression, and decorative props, more than 40 custom assets created to support atmosphere and environmental storytelling. Interactables are divided into three groups: static objects, which require specific conditions to activate; pickables, such as keys and tools that unlock new areas; and consumables, items designed to replenish the player's resources over time. Together, these systems connect exploration, puzzle-solving, and progression throughout the station."},
       {label:"Object-Driven Progression",src:gh("games/hollow-end/gameplay/level-design/04-object-driven-progression.png"),bg:"radial-gradient(ellipse at 50% 60%,#081804,#040c02)",caption:"To avoid progression bottlenecks, key items are distributed across different zones and connected through chains of dependencies. Objects found in one area unlock paths in another, encouraging players to understand the station as an interconnected system rather than clearing each section one by one."},
       {label:"Spatial Pacing",src:gh("games/hollow-end/gameplay/level-design/05-spatial-pacing.png"),bg:"radial-gradient(ellipse at 40% 60%,#091604,#040e02)",caption:"Tunnels, intersections, and open halls alternate to create a constant rhythm of compression and release. Inspired by the proportions of Berlin's U-Bahn, the station's low ceilings and elongated corridors generate claustrophobia through architecture alone.\n\nRather than using UI markers, navigation relies on environmental cues, using light, darkness, and subtle visual contrasts to guide the player without explicit markers. Deliberately lacking moments of relief, the station is designed to maintain tension from beginning to end."},
       {label:"Challenges",src:gh("games/hollow-end/gameplay/level-design/06-challenges.png"),bg:"radial-gradient(ellipse at 50% 40%,#081202,#040e02)",caption:"Each of the station's three exits — Elevator, Ventilation, and Sewers — requires completing a different chain of interconnected objectives. Progression branches early and only converges near the end, meaning two players can reach the same ending after solving very different challenges.\n\nThe diagram displays the full dependency structure, showing how puzzles, items, and decisions connect throughout the station."},
     ]},
     {id:"mechanics",label:"Mechanics",imgs:[
       {label:"Light as the Main Resource",src:null,bg:"radial-gradient(ellipse at 55% 45%,#0a1802,#060e02)",videoId:"sGTE6_ySJt0",caption:"Light is Hollow End's central gameplay system, influencing almost every decision the player makes throughout the game.\n\n**Survival:** The Backroom monster behaves differently depending on the lighting conditions, becoming more aggressive and faster in darkness and vulnerable in light.\n\n**Resource Management:** Five fuses control the station's electrical network and are essential to escaping, as restoring power is the only way to reactivate the elevator. However, every fuse activated shortens the time between blackouts, forcing players to carefully manage the system and minimize the risks created by darkness and environmental hazards.\n\n**Navigation:** Light replaces traditional markers, guiding players through puzzles and helping them identify the correct path in impossible spaces."},
     ]},
     {id:"design-challenges",label:"Design Challenges",imgs:[
       {label:"Balancing Linearity and Freedom",src:gh("games/hollow-end/gameplay/design-challenges/01-balancing-linearity.png"),bg:"radial-gradient(ellipse at 50% 50%,#081402,#040e02)",caption:"The station needed to feel interconnected and explorable without becoming confusing or directionless. A fully open structure risked weakening both the tension and the narrative pacing, while a linear one would have undermined the feeling of being trapped in a real place. The final design combines free exploration with object dependencies that naturally guide players through the different zones."},
       {label:"Avoiding Progression Bottlenecks",src:null,bg:"radial-gradient(ellipse at 45% 55%,#0a1604,#050e02)",caption:"Early versions concentrated too many key items in the same area, creating repetitive backtracking. Progression was redesigned so that each objective depends on objects found elsewhere, encouraging players to move through the station as a whole rather than exhausting one zone at a time."},
       {label:"Making Light Readable Without Explicit UI",src:null,bg:"radial-gradient(ellipse at 55% 45%,#081804,#040c02)",caption:"Without a HUD or objective markers, light became responsible for communicating danger, progression, and navigation. The challenge was finding the right balance between clarity and ambiguity, ensuring that players could understand the station's systems while still feeling lost and uncertain."},
     ]},
   ]},
  {id:"game-art",label:"Game Art",icon:"🎨",hex:"#ff99cc",
   lead:"Two contrasting aesthetics, the sterile Backroom and the decaying Abandoned zone, share the same underlying geometry.",
   text:"All visual assets were created for Unity HDRP, combining two contrasting aesthetics built on the same underlying geometry: the sterile, over-lit unreality of the Backroom and the accumulated decay of the Abandoned zone.",
   subcategories:[
     {id:"references-identity",label:"References & Identity",imgs:[
       {label:"Moodboard",src:gh("games/hollow-end/game-art/references-identity/01-moodboard.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0c14,#0a060a)",caption:"The moodboard combines real-world transit architecture with liminal and institutional references, exploring repetition, scale, and controlled lighting. Created before production began, it helped define both the structural language of the environment and the overall atmosphere of Hollow End."},
       {label:"Reference Images",src:gh("games/hollow-end/game-art/references-identity/02-reference-images.png"),bg:"radial-gradient(ellipse at 45% 55%,#1a0e10,#0a0608)",caption:"During a trip to Berlin, I documented several U-Bahn stations through more than 300 reference photographs. These images guided the project throughout development, helping establish the aesthetic, scale, proportions, and architectural details of the station."},
       {label:"Color Palette & Identity — Backroom",src:gh("games/hollow-end/game-art/references-identity/03-backroom-color-palette.png"),bg:"radial-gradient(ellipse at 50% 50%,#0a1810,#04100a)",caption:"The Backroom is defined by a cold, desaturated green palette. Although green is often associated with life, it has also been widely used in film and games to evoke mystery, corruption, and a sense that something is fundamentally wrong. Here, it reinforces both the unnatural nature of the space and the uncertainty surrounding it."},
       {label:"Color Palette & Identity — Abandoned Zone",src:gh("games/hollow-end/game-art/references-identity/04-abandoned-zone-palette.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1018,#04080e)",caption:"The Abandoned zone is built around blue and white tones. White improves readability in dark, confined spaces, while blue emphasizes coldness and isolation. Together, they create an environment that feels both believable and unsettling."},
     ]},
     {id:"environment-art",label:"Environment",groups:[
       {label:"Trim Sheets",imgs:[
         {label:"Working Methodology",src:gh("games/hollow-end/game-art/environment-art/01-working-metodology.png"),bg:bgEnv,caption:"A custom production pipeline was defined to build a photorealistic environment with limited resources while maximizing modular reuse: **references → concept sketches → color palette → trim sheets → modular kit → texturing → export**. Material planning and modular design were developed together from the start to reduce repetition and avoid costly rework later in production."},
         {label:"Trim Sheets — Backroom (First Attempt)",src:gh("games/hollow-end/game-art/environment-art/01-first-backrooms.png"),bg:"radial-gradient(ellipse at 50% 50%,#0e1a08,#061004)",caption:"Five 4096px trim sheets were created for the Backroom's walls, floors, and ceilings. Multiple iterations were explored to balance repetition, readability, and material variation while maintaining a coherent visual identity."},
         {label:"Trim Sheets — Backroom (Final)",src:gh("games/hollow-end/game-art/environment-art/01-l2-trimsheets.png"),bg:"radial-gradient(ellipse at 50% 50%,#0e1a08,#061004)",caption:"Five 4096px trim sheets were created for the Backroom's walls, floors, and ceilings. Multiple iterations were explored to balance repetition, readability, and material variation while maintaining a coherent visual identity."},
         {label:"Trim Sheets — Abandoned Zone (First Attempt)",src:gh("games/hollow-end/game-art/environment-art/02-first-abandoned.png"),bg:"radial-gradient(ellipse at 45% 55%,#1a1608,#0e0c04)",caption:"Starting from the same base textures, four progressively degraded material variants were created to represent different stages of wear and decay. Mixing these variations throughout the environment increases visual diversity while preserving a consistent architectural language."},
         {label:"Trim Sheets — Abandoned Zone (Final)",src:gh("games/hollow-end/game-art/environment-art/02-abandoned-trimsheets.png"),bg:"radial-gradient(ellipse at 45% 55%,#1a1608,#0e0c04)",caption:"Starting from the same base textures, four progressively degraded material variants were created to represent different stages of wear and decay. Mixing these variations throughout the environment increases visual diversity while preserving a consistent architectural language."},
       ]},
       {label:"Modular Kit",imgs:[
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/04-l2-kit.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/05-l2-kit.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/06-l2-kit.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/07-l1-kit.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/08-l2-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/09-l2-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/10-l1-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/11-l1-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/12-l2-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
         {label:"Modular Kit — Reuse & Adaptation",src:gh("games/hollow-end/game-art/environment-art/13-l1-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#141a08,#0a1004)",caption:"The Abandoned zone reuses almost the entire modular kit from the Backroom, reinforcing the idea that both spaces belong to the same station. New pieces were added only when required by gameplay or visual identity, always remaining compatible with the original system."},
       ]},
       {label:"Results",imgs:[
         {label:"Results",src:null,caption:"Final integration of the modular kit across both zones. The Backroom (L2) and the Abandoned Zone (L1) share the exact same underlying geometry, each achieving a distinct visual identity through material variation, lighting, and environmental dressing.",compare:{
           left:{label:"Backroom",imgs:[
             {label:"L2 Render",src:gh("games/hollow-end/game-art/environment-art/results/02-l2render-2.png"),bg:"radial-gradient(ellipse at 45% 55%,#0a1a0a,#040a04)"},
             {label:"L2 Render",src:gh("games/hollow-end/game-art/environment-art/results/01_l2render_1.png"),bg:"radial-gradient(ellipse at 50% 50%,#0a1a0a,#040a04)"},
             {label:"L2 Render",src:gh("games/hollow-end/game-art/environment-art/results/03-l2render.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1a0a,#040a04)"},
           ]},
           right:{label:"Abandoned",imgs:[
             {label:"L1 Render",src:gh("games/hollow-end/game-art/environment-art/results/05-l1-render1.png"),bg:"radial-gradient(ellipse at 45% 55%,#1a0c08,#0a0504)"},
             {label:"L1 Render",src:gh("games/hollow-end/game-art/environment-art/results/04-l1-render2.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0c08,#0a0504)"},
             {label:"L1 Render",src:gh("games/hollow-end/game-art/environment-art/results/06-l1-render3.png"),bg:"radial-gradient(ellipse at 55% 45%,#1a0c08,#0a0504)"},
           ]},
         }},
       ]},
     ]},
     {id:"props",label:"Props",imgs:[
       {label:"Modeling Workflow",src:gh("games/hollow-end/game-art/props/01-modelling-workflow.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0c04,#0a0602)",caption:"Every prop follows the same production pipeline: **low-poly blockout → high-poly detailing → UV unwrapping → texturing → export to Unity**. High-poly meshes were created using subdivision, bevel modifiers, and optional sculpting, while vertex painting was used selectively to drive material masks in Substance Painter. The example shown compares an asset with 8,131 polygons to its 1.5 million polygon high-poly counterpart."},
       {label:"Two-Version System",src:null,bg:"radial-gradient(ellipse at 45% 55%,#1a1004,#0e0802)",caption:"Every prop exists in two different states: New, used in the Backroom, and Abandoned, used in the realistic zone. While both versions share the same geometry, each required its own texturing pass, material setup, and visual language to match the atmosphere of its environment.",compare:{stacked:true,
         left:{label:"New",imgs:[
           {label:"Prop (New)",src:gh("games/hollow-end/game-art/props/02-props-new.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a1004,#0e0802)"},
           {label:"Sign (New)",src:gh("games/hollow-end/game-art/props/02-sign-new.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a1004,#0e0802)"},
         ]},
         right:{label:"Abandoned",imgs:[
           {label:"Prop (Abandoned)",src:gh("games/hollow-end/game-art/props/02-props-old.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0c04,#0a0502)"},
           {label:"Sign (Abandoned)",src:gh("games/hollow-end/game-art/props/02-sign-old.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0c04,#0a0502)"},
         ]},
       }},
       {label:"Texture Atlasing & Material Efficiency",src:gh("games/hollow-end/game-art/props/03-atlas-1.png"),bg:"radial-gradient(ellipse at 55% 45%,#180e04,#0c0602)",caption:"To reduce draw calls and material count, props were grouped into shared texture atlases instead of receiving unique materials. In total, 35 custom assets use only 7 materials, while 45 imported props were condensed into 15, resulting in 90 prefabs across both environments."},
       {label:"Texture Atlasing & Material Efficiency",src:gh("games/hollow-end/game-art/props/03-atlas-2.png"),bg:"radial-gradient(ellipse at 55% 45%,#180e04,#0c0602)",caption:"To reduce draw calls and material count, props were grouped into shared texture atlases instead of receiving unique materials. In total, 35 custom assets use only 7 materials, while 45 imported props were condensed into 15, resulting in 90 prefabs across both environments."},
       {label:"Asset Catalog",src:null,bg:"radial-gradient(ellipse at 50% 60%,#1a0e06,#0a0602)",caption:"The project contains +35 custom props organized by gameplay function — decorative, interactable, pickable, consumable, and static objects — alongside several modular variants such as signage systems and key interactables including the elevator, fuse box, flashlight, and lever."},
     ]},
     {id:"customization",label:"Asset Customization & Easter Eggs",imgs:[
       {label:"Asset & Material Customization",src:gh("games/hollow-end/game-art/customization/01-material-customization.png"),bg:"radial-gradient(ellipse at 50% 50%,#100a1a,#06040e)",caption:"Assets and materials were heavily customized through layered dirt, dust, and debris generators, together with material parameter adjustments, to create a worn, believable look while maximizing visual variety across the environment."},
       {label:"Environmental Storytelling",src:gh("games/hollow-end/game-art/customization/02-enviromental-storytelling.png"),bg:"radial-gradient(ellipse at 45% 55%,#140a1c,#08040e)",caption:"Selected props feature traces of past events — blood stains, abandoned objects, and signs of struggle — hinting that others attempted to escape the station long before the player arrived."},
       {label:"Diegetic Signage",src:gh("games/hollow-end/game-art/customization/03-diegetic-signace.png"),bg:"radial-gradient(ellipse at 55% 45%,#0c0a1a,#04040e)",caption:"Signs, maps, and line indicators were redesigned to follow the station's internal logic, reinforcing both navigation and the overall visual identity of the environment."},
       {label:"Personal Easter Eggs",src:gh("games/hollow-end/game-art/customization/04-personal-easter-eggs.png"),bg:"radial-gradient(ellipse at 50% 60%,#100c1a,#06040e)",caption:"In order to add small personal details hidden throughout the environment, several station names and metro stops are subjects from my degree."},
     ]},
   ]},
  {id:"vfx",label:"VFX & Shaders",icon:"✨",hex:"#aaccff",
   text:"Custom shaders and VFX in Hollow End are designed to support both gameplay and atmosphere. Rather than serving a purely decorative role, every visual system communicates information, reinforces the game's themes, or interacts directly with the player.",
   subcategories:[
     {id:"shaders",label:"Shaders",imgs:[
       {label:"Retro Screen Shader",src:null,bg:bgSH,videoId:"ALOnC9RBBj8",caption:"Inspired by the vintage aesthetic commonly associated with Backrooms imagery, this shader adds a subtle VHS-like filter during specific moments in the Backroom. Beyond its visual style, it reinforces the feeling that the space is detached from reality."},
       {label:"Vignette Shader",src:null,bg:"radial-gradient(ellipse at 45% 55%,#0e1420,#060a12)",caption:"A custom vignette effect used to strengthen the sense of isolation and claustrophobia. By darkening the edges of the screen and drawing attention toward the center, it subtly increases tension without interfering with gameplay readability."},
       {label:"Water Shader",src:null,bg:"radial-gradient(ellipse at 50% 50%,#081826,#040c14)",caption:"A custom water material integrated with HDRP volumetric lighting to simulate flooded areas throughout the station. Beyond its visual role, water becomes a gameplay element once electricity is restored, transforming safe routes into hazards."},
       {label:"Outline Shader",src:null,bg:"radial-gradient(ellipse at 55% 45%,#0a1422,#050a14)",videoId:"NR4iE6zesn4",caption:"Interactable objects are highlighted using an animated outline system that does not modify their original materials. Color, thickness, and animation change depending on the object's state, allowing players to distinguish available interactions from inaccessible ones at a glance."},
     ]},
     {id:"vfx-systems",label:"VFX Systems",imgs:[
       {label:"HDRP & Volumetric Effects",src:null,bg:"radial-gradient(ellipse at 45% 55%,#041422,#020a14)",caption:"The atmosphere relies heavily on HDRP features such as volumetric fog, real-time lighting, bloom, and ambient occlusion. These effects create depth in dark corridors, enhance the contrast between illuminated and abandoned areas, and allow the dynamic blackout system to affect the entire station in real time."},
     ]},
   ]},
  {id:"technical",label:"Technical Implementation",icon:"💻",hex:"#ffdd88",
   lead:"A collection of interconnected custom systems, from portals and interactables to lighting, enemy AI and blackout management, all built to make the environment itself the main gameplay system.",
   text:"Beyond its visual design, Hollow End is built on a collection of interconnected gameplay systems developed specifically for the project. From spatial portals and shared interaction logic to dynamic lighting, enemy AI, and blackout management, every mechanic is designed to support the same goal: turning the environment itself into the main gameplay system. This section explores the technical implementation behind those systems.",
   subcategories:[
     {id:"hdrp-pipeline",label:"HDRP Pipeline",imgs:[
       {label:"Lighting Setup",src:gh("games/hollow-end/technical/hdrp-pipeline/01-lighting-setup.png"),bg:bgIM,caption:"Real-time lighting throughout, made necessary by the dynamic blackout system: lights that switch on and off cannot use baked data. The Backroom uses cold fluorescent green light. The Abandoned zone uses broken, flickering lights and total darkness. A small number of high-intensity volumetric light sources creates more atmosphere than uniform illumination across the space. Emissive materials on fluorescent fixtures interact with Bloom in post-processing."},
       {label:"HDRP Features",src:gh("games/hollow-end/technical/hdrp-pipeline/02-hdrp-features.png"),bg:"radial-gradient(ellipse at 45% 55%,#1a1400,#0e0c00)",caption:"Active features: Volumetric Fog, Volumetric Lighting, Ambient Occlusion, Bloom, full HDRP post-process stack including custom Renderer Features for the Retro Screen and Vignette shaders. Normal maps imported at 4096px, requiring manual resolution cap increase in Unity from the default 2048 and explicit Normal Map texture type configuration to avoid lighting errors."},
     ]},
     {id:"core-systems",label:"Core Systems",imgs:[
       {label:"Map Implementation",src:gh("games/hollow-end/technical/core-system/01-map-implementation.png"),bg:"radial-gradient(ellipse at 50% 45%,#1a1400,#0e0c00)",caption:"The station's layout was implemented directly in Unity from the modular kit, combining the Backroom and Abandoned zones into a single interconnected map while keeping each zone's structure and object dependencies manageable in the editor."},
       {label:"Portals",src:gh("games/hollow-end/technical/core-system/02-portals.png"),bg:"radial-gradient(ellipse at 50% 45%,#1a1400,#0e0c00)",caption:"Portals create disorientation and simulate spatial loops within the Backroom. Entry and exit points are designed to look identical, making transitions feel seamless while also acting as safe zones the monster cannot cross.",details:"A PortalTeleporter detects the player through trigger colliders and recalculates their position using local-space transforms to preserve orientation and movement. The CharacterController is temporarily disabled during teleportation to avoid physics issues, while a cooldown system prevents consecutive teleports. Portals used in the final trap report their state to a dedicated controller, distinguishing correct and incorrect paths."},
       {label:"Portals",src:null,bg:"radial-gradient(ellipse at 50% 45%,#1a1400,#0e0c00)",videoId:"I5z692po8Gk",caption:"Portal system in action: the player crosses between two visually identical entry and exit points, with orientation and momentum preserved seamlessly across the teleport."},
       {label:"Backroom Trap",src:null,bg:"radial-gradient(ellipse at 55% 50%,#181000,#0c0800)",videoId:"-me_oDQJQJE",caption:"One of the Backroom's central traps uses a corridor that loops back onto itself through a chain of portals, making players believe they are moving forward when they are actually walking in a closed circuit. Escaping requires reading subtle lighting cues to identify the correct path among several visually identical options."},
       {label:"Interactables",src:null,bg:"radial-gradient(ellipse at 50% 55%,#181200,#0c0c00)",videoId:"YQFfbYIlbz4",caption:"Doors, panels, pickups, and mechanisms all share the same interaction framework, allowing gameplay logic to be written once and reused across the entire project.",details:"All interactables implement a common IInteractable interface, providing shared methods for interaction, focus events, prompts, and availability checks. More complex objects extend this system with inventory requirements, allowing doors, mechanisms, and pickups to share the same interaction framework. Object state is communicated through the outline system, whose colours indicate whether an interaction is currently possible, removing the need for traditional UI."},
     ]},
     {id:"player-enemy",label:"Player & Enemy",imgs:[
       {label:"Player",src:null,bg:"radial-gradient(ellipse at 50% 45%,#1a1600,#0e0c00)",videoId:"FMtO9VDd33c",caption:"A first-person controller designed around immersion, combining responsive movement, environmental interaction, and subtle camera effects.",details:"Built on Unity's CharacterController and the new Input System. Camera pitch and body rotation are handled independently: vertical input affects only the camera, while horizontal input rotates the player to preserve natural movement. Jumping uses a raycast-based ledge check, designed specifically for transitions between platforms and rails. Immersion is reinforced through a speed-driven head-bob system and contextual footstep audio that changes dynamically between normal and flooded surfaces."},
       {label:"Monster",src:null,bg:"radial-gradient(ellipse at 55% 50%,#181000,#0c0800)",videoId:"-XhmQw9PpLI",caption:"The enemy is built entirely around the game's core mechanic: light. Every light source in the station influences its behaviour through a single, scalable system.",details:"Movement relies on Unity's NavMeshAgent, with speed interpolated smoothly during pursuit. Instead of processing individual lights, the monster relies on dedicated slow-zone colliders: entering a lit area applies a configurable speed multiplier that is gradually restored on exit. This decoupled system is shared by both station lights and the player's flashlight, ensuring consistent behaviour while scaling efficiently to hundreds of lights. The enemy is currently represented by a placeholder mesh, with the final model planned for a later development phase."},
     ]},
     {id:"light-blackout",label:"Light & Blackout Systems",imgs:[
       {label:"Light Control Hierarchy",src:null,bg:"radial-gradient(ellipse at 50% 50%,#1a1400,#0e0c00)",videoId:"1AMZeTzksgA",caption:"Because light drives both gameplay and atmosphere, the project required a hierarchical system capable of managing anything from a single bulb to the entire station.",details:"The lighting architecture is built as a layered system, allowing gameplay events to affect anything from a single bulb to the entire station without duplicating logic.\n\n**LightController** — The base unit, managing a single light and its optional trigger zone. Handles activation, flickering, material swapping, and both instant and interpolated intensity changes.\n\n**LightManager** — Groups multiple LightControllers within the same area, allowing an entire zone to react simultaneously to gameplay events.\n\n**FusibleController** — Controls a zone's fuse, handling player interaction, animations, and permanent failures (used in the abandoned labyrinth, which remains dark by design).\n\n**LightBox** — The central fuse panel of the station. It randomly assigns one broken fuse at the start of each run and reports every state change to the GameManager."},
       {label:"Blackout Mechanic & Game Manager",src:null,bg:"radial-gradient(ellipse at 45% 55%,#1a1000,#0c0800)",videoId:"sqQ4NcsPWmQ",caption:"Electricity is both a resource and a threat: restoring power unlocks progression, but also accelerates blackouts, all coordinated through a centralized management system.",details:"Blackout timing scales dynamically with the number of active fuses (1 fuse → 6 min, 2 → 4 min, 3 → 2 min, 4+ → 1 min). Activating or deactivating a fuse adjusts the remaining time instead of resetting the timer, preventing players from exploiting the system. In parallel, the GameManager drives periodic flickers and progressively reduces light intensity as the next blackout approaches, building tension without relying on visible timers or UI.\n\nThe GameManager also centralizes all game-over conditions. Any system can trigger it with a custom death message, while it handles cursor release, time reset, and scene transitions regardless of the cause — whether it is the monster, electrified water, or complete darkness."},
     ]},
     {id:"optimization",label:"Optimization",imgs:[
       {label:"Performance Decisions",src:null,bg:"radial-gradient(ellipse at 50% 50%,#181200,#0c0c00)",caption:"Occlusion Culling applied to all modular kit prefabs and all 45 props, with camera culling configured across the full map. Static batching enabled through material sharing across modular kit instances. Decorative elements integrated directly inside tunnel prefabs rather than placed individually, allowing draw call control at prefab level. Five trim sheets cover 70+ modular pieces in the Backroom zone. Fifteen materials texture 45 assets across 90 prefabs in two versions each."},
     ]},
   ]},
  {id:"results",label:"Results",icon:"🚀",hex:"#ffaa88",
   text:"Hollow End was submitted as a final degree project at Universitat de Girona in 2025, targeting a Steam and itch.io release in October 2026.",
   links:[{label:"Wishlist on Steam",href:"#",icon:"🎮"},{label:"View on Itch.io",href:"#",icon:"🎯"},{label:"View on ArtStation",href:"https://www.artstation.com/artwork/oJNdqq",icon:"🎨"}],
   subcategories:[
     {id:"final-shots",label:"Final Shots",imgs:[
       {label:"Final Shot",src:gh("games/hollow-end/game-art/environment-art/results/01_l2render_1.png"),bg:"radial-gradient(ellipse at 50% 50%,#050510,#020208)",caption:"In-engine captures at full fidelity with lighting, post-processing and props in place."},
       {label:"Final Shot",src:gh("games/hollow-end/game-art/environment-art/results/02-l2render-2.png"),bg:"radial-gradient(ellipse at 50% 50%,#050510,#020208)",caption:"In-engine captures at full fidelity with lighting, post-processing and props in place."},
       {label:"Final Shot",src:gh("games/hollow-end/game-art/environment-art/results/03-l2render.png"),bg:"radial-gradient(ellipse at 50% 50%,#050510,#020208)",caption:"In-engine captures at full fidelity with lighting, post-processing and props in place."},
       {label:"Final Shot",src:gh("games/hollow-end/game-art/environment-art/results/04-l1-render2.png"),bg:"radial-gradient(ellipse at 50% 50%,#050510,#020208)",caption:"In-engine captures at full fidelity with lighting, post-processing and props in place."},
       {label:"Final Shot",src:gh("games/hollow-end/game-art/environment-art/results/05-l1-render1.png"),bg:"radial-gradient(ellipse at 50% 50%,#050510,#020208)",caption:"In-engine captures at full fidelity with lighting, post-processing and props in place."},
       {label:"Final Shot",src:gh("games/hollow-end/game-art/environment-art/results/06-l1-render3.png"),bg:"radial-gradient(ellipse at 50% 50%,#050510,#020208)",caption:"In-engine captures at full fidelity with lighting, post-processing and props in place."},
     ]},
     {id:"trailer",label:"Trailer / Video",imgs:[{label:"Trailer",src:null,bg:"radial-gradient(ellipse at 50% 50%,#080510,#040208)",caption:"Coming soon."}]},
     {id:"tfg",label:"TFG & Recognition",imgs:[{label:"TFG Recognition",src:null,bg:"radial-gradient(ellipse at 50% 50%,#0a0510,#050208)",caption:"Hollow End was submitted as a Final Degree Project at Universitat de Girona in 2025 and awarded Matrícula d'Honor (High Honours). Jury feedback coming soon."}]},
   ]},
];

export const STAR={hex:"#EDC32B",name:"JORDI",
summary:"I’m a Creative Technologist with 3+ years of experience in real-time 3D, working where art and code meet. I build environments, shaders, effects and tools in Unity, Unreal and Blender, always looking for visuals that are both striking and efficient.\n\nMy main project, Hollow End, is a photorealistic horror game developed entirely on my own. I handled the full process, from gathering references and building modular environments to creating materials, lighting and optimising performance. The project received High Honours as my Thesis.\n\nI’m currently pursuing a Master’s in Real-Time Art & Visual Effects at FH Salzburg, exploring motion, immersive installations and new ways to combine 3D with interactive technology.",
bio:"I’ve always been curious about how things work, and I love to explore new options, either mentally or geographically. I started out in Computer Engineering, moved into Game Development, and eventually found my way into real-time art. Along the way, I realised I enjoy the space between disciplines most: where art meets code, and ideas become things people can actually experience.\n\nThat curiosity goes well beyond 3D. I can easily lose an evening reading about the cosmos, biology or how the mind works, just because a question caught my attention. I play the piano almost every day, enjoy cooking for friends, and I’m always learning a new language. Right now, it’s German, one grammar rule at a time.",
bioExtended:"I’ve always been curious about how things work, and I love to explore new options, either mentally or geographically. I started out in Computer Engineering, moved into Game Development, and eventually found my way into real-time art. Along the way, I realised I enjoy the space between disciplines most: where art meets code, and ideas become things people can actually experience.\n\nThat curiosity goes well beyond 3D. I can easily lose an evening reading about the cosmos, biology or how the mind works, just because a question caught my attention. I play the piano almost every day, enjoy cooking for friends, and I’m always learning a new language. Right now, it’s German, one grammar rule at a time.\n\nI also like to stay active. I train calisthenics, I’m looking forward to exploring the Alps on skis, and back home I was part of a castellers group, building human towers. It taught me a lot about trust, coordination and relying on the people around you. I’ve also worked as a heritage tour guide and history teacher, which I loved for the chance to share the stories behind places and see them through someone else’s eyes.\n\nA few years ago, I passed through Salzburg on an Interrail trip. Now I live here. I guess that’s quite typical of me: when something sparks my curiosity, I usually end up following it.",
skills:[{s:"Unity / C#",p:88},{s:"Blender / 3D Art",p:86},{s:"Shader Graph / VFX",p:80},{s:"Substance 3D Painter",p:78},{s:"Game Design",p:85},{s:"React / Web",p:76},{s:"Python / AI",p:72},{s:"Git",p:82}],
langs:[{l:"English",lv:"C1"},{l:"German",lv:"(studying B1)"},{l:"Catalan",lv:""},{l:"Spanish",lv:""},{l:"Italian",lv:"B1"}],
timeline:[{y:"Q4 2026",l:"Steam release",d:"Planned launch of Hollow End."},{y:"2025",l:"Graduated in Game Design & Development",d:"Final Degree Project awarded High Honors."},{y:"2024",l:"Began developing Hollow End",d:"A solo photorealistic horror game in Unity HDRP."},{y:"2024",l:"Joined DXC Technology",d:"ServiceNow Software Developer."},{y:"2020",l:"Switched to Game Design & Development",d:"University of Girona."},{y:"2019",l:"Started Computer Engineering",d:""},{y:"2019",l:"Graduated High School",d:""}]};

const CP_CATEGORIES=[
  {id:"introduction",label:"Introduction",icon:"🧩",hex:"#4fd8e8",
   subcategories:[
     {id:"what-is-it",label:"What Is CareerPilot AI?",imgs:[
       {label:"Main Page",src:gh("ai-projects/01-mainpage.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)",caption:"**From job description to interview-ready.**\n\nApplying to a job is rarely just about having a good resume. The difficult part is understanding what the company is actually asking for, whether your experience provides real evidence for it, and how to communicate that evidence without inventing anything.\n\nCareerPilot AI turns that process into an interactive workflow.\n\nA user can: **Analyze → Understand → Tailor → Finalize → Prepare**\n\nThe system analyzes the job description and resume, identifies the strongest and weakest areas, asks targeted questions when information is missing, generates a tailored resume, and uses that application to prepare for an interview."},
     ]},
     {id:"why-this-project",label:"Why This Project?",caption:"Seeing that the job market increasingly looks like a **Hunger Games parody**, applying for a job is rarely just about having a good resume anymore.\n\nBefore a recruiter even sees a resume, it may have already gone through an **ATS** or **AI-powered screening system**, so a resume doesn't just have to look good to a human, it has to be **readable by a machine too**.",more:"**Keywords, skills, ATS structure** and **relevance** matter more than ever, so applying started feeling like a loop: read the job description → understand what they're looking for → identify the ideal candidate → extract the key skills and requirements → figure out how to defend each one with real experience → tailor the resume → apply → network → repeat.\n\nAt one point, this loop was taking **4–6 hours a day** just to submit a handful of applications. *Claude* and *ChatGPT* helped, but every new conversation meant **losing context** and re-explaining the same background, and the **output quality was inconsistent**: sometimes genuinely great, sometimes generic.\n\nSo I built **CareerPilot AI** to **automate and optimize** the process I was already doing every day: an agent that already knows my background, doesn't need the same prompts rewritten every time, and can just be handed a job description."},
   ]},
  {id:"application-flow",label:"Application Flow",icon:"🧭",hex:"#3ec2e0",
   text:"Each stage hands a validated, structured output to the next, so the conversation stays predictable even though the underlying model is not.",
   subcategories:[
     {id:"start",label:"01 — Start an Application",imgs:[
       {label:"Start an Application",src:gh("ai-projects/01-mainpage.png"),bg:"radial-gradient(ellipse at 45% 55%,#081820,#040c10)",caption:"The user can start an application by providing a job description and resume, or by reusing information from their user profile. After signing in through *Google OAuth*, the backend verifies the user's identity and issues its own `JWT` (JSON Web Token) for authenticated requests.\n\nUsers can save a **base resume** to their profile and reuse it across applications, or **load the resume from a previous application** instead of uploading everything again. Nothing has to be typed or uploaded twice, letting users **iterate without repeatedly re-uploading** the same documents."},
     ]},
     {id:"case-file",label:"02 — Build the Case File",imgs:[
       {label:"Case File",src:gh("ai-projects/02-case-file.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1c20,#050e10)",caption:"Because the workflow involves several distinct and complex tasks, it's split into **multiple specialized agents**, each responsible for a specific part of the process. The first is the **Analyzer agent**, which breaks the job description down into its individual requirements and **identifies the skills and signals** that matter most for the role.\n\nIts output is **structured and validated** by the backend before being passed to the next agent, keeping the overall workflow **predictable** despite the probabilistic nature of the underlying LLM."},
     ]},
     {id:"analyze",label:"03 — Analyze the Fit",imgs:[
       {label:"Analysis",src:gh("ai-projects/03-analysis.png"),bg:"radial-gradient(ellipse at 50% 60%,#081a1c,#040e10)",caption:"The Analyzer agent compares each job requirement against the candidate's resume, identifying **evidence**, **gaps** and **priority skills**, then gives a **match score from 0 to 100**. Its results are returned as **structured outputs**, validated by the backend, and passed to the Tailor as part of the **agent orchestration**. Context is explicitly passed between stages, giving the application control over **state management** rather than relying on shared agent memory.\n\nFor offers the user already knows they're a strong fit for, CareerPilot also provides the option to **skip the analysis** and tailor the resume directly, making the workflow faster for applications that don't need further evaluation."},
     ]},
     {id:"tailor",label:"04 — Tailor the Resume",imgs:[
       {label:"Tailor Resume",src:gh("ai-projects/04-tailor-resume.png"),bg:"radial-gradient(ellipse at 40% 50%,#0c1e22,#061012)",caption:"This is where CareerPilot becomes **conversational**. Rather than asking the model to rewrite the entire resume in one pass, the Tailor agent works through a **multi-phase process**: Interrogate → Deepen → Assemble → Review.\n\nIt asks about requirements the resume doesn't sufficiently cover, letting the user provide **additional evidence** before the final version is written. The backend **owns the conversation state** and decides what phase comes next, and it distinguishes between a user's **answer and a question**, so the agent can respond to clarifications naturally instead of forcing a rigid sequence of prompts. After tailoring, each generated bullet follows an **XYZ-style structure**, connecting the user's action with the technical context and a measurable result where evidence exists."},
     ]},
     {id:"ready",label:"05 — Ready to Apply",imgs:[
       {label:"Ready",src:gh("ai-projects/05-ready.png"),bg:"radial-gradient(ellipse at 60% 40%,#0a1a1e,#04100e)",caption:"Once the required information has been collected, CareerPilot **assembles the final resume section by section**, preserving the candidate's real experience while naturally incorporating **relevant keywords** from the job description. The result is an **ATS-ready resume** that can be reviewed and copied directly into the application."},
     ]},
     {id:"interview",label:"06 — Prepare for the Interview",imgs:[
       {label:"Interview",src:null,bg:"radial-gradient(ellipse at 50% 50%,#091c1e,#04100e)",caption:"The application can **reuse the context of a completed application** to launch an interview session for that specific role. Instead of starting another conversation from scratch, the **Interview agent** receives the relevant application context and runs a **structured mock interview** based on the position and candidate.",compare:{
         left:{label:"Interview Session",imgs:[
           {label:"Interview",src:gh("ai-projects/06-interview-01.png"),bg:"radial-gradient(ellipse at 50% 50%,#091c1e,#04100e)"},
         ]},
         right:{label:"Interview Feedback",imgs:[
           {label:"Interview",src:gh("ai-projects/06-interview-02.png"),bg:"radial-gradient(ellipse at 45% 45%,#0b1e20,#051210)"},
         ]},
       }},
     ]},
   ]},
  {id:"accounts-memory",label:"Accounts, History & Memory",icon:"🗂️",hex:"#33b8de",
   lead:"Persistent accounts and a Memory Agent let CareerPilot build on a user's previous work instead of starting over on every application.",
   text:"CareerPilot AI includes persistent user accounts and application history, allowing users to build on previous work instead of starting from scratch every time they apply to a new role.",
   subcategories:[
     {id:"oauth-data",label:"Authentication & Data Isolation",imgs:[
       {label:"Authentication & Data Isolation",src:null,bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)",caption:"Users authenticate through *Google OAuth*, while *PostgreSQL* stores their data across separate `users`, `user_profiles`, and `applications` tables. The authentication layer is also used to enforce **data isolation**, ensuring that an authenticated user can only access their own profile and applications.",compare:{
         left:{label:"Profile Information",imgs:[
           {label:"Profile",src:gh("ai-projects/07-profile.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
         ]},
         right:{label:"Database Schema",imgs:[
           {label:"Database Schema",src:gh("ai-projects/09-careerpilot-db-schema.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1c20,#050e10)"},
         ]},
       }},
     ]},
     {id:"memory-agent",label:"Memory Agent",caption:"After each application that includes a tailored resume (not just an analysis), a dedicated **Memory Agent** updates a concise profile summary stored in the database: the candidate's real background, which **competencies** they can defend with evidence, and how they tend to phrase it.\n\nWhen a later application shares a competency the memory already covers, the **Interrogate** phase can skip re-asking it, citing what it already knows instead. This turns the agent from a **stateless tool** into a system that **gets to know the user over time**."},
     {id:"application-history",label:"Application History",imgs:[
       {label:"Application History",src:null,bg:"radial-gradient(ellipse at 45% 55%,#081820,#040c10)",caption:"Each application can be reopened later, preserving the **job description**, **resume version**, **analysis**, and **tailoring process** so users can continue where they left off.",compare:{
         left:{label:"Application List",imgs:[
           {label:"Application History",src:gh("ai-projects/08-applications-01.png"),bg:"radial-gradient(ellipse at 45% 55%,#081820,#040c10)"},
         ]},
         right:{label:"Application Detail",imgs:[
           {label:"Application Detail",src:gh("ai-projects/08-applications-02.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1c20,#050e10)"},
         ]},
       }},
     ]},
   ]},
  {id:"engineering",label:"Engineering the AI System",icon:"⚙️",hex:"#29aed4",
   lead:"Not just what CareerPilot does — how it's built.",
   text:"CareerPilot uses several **specialized AI stages** instead of one large prompt. The orchestration logic is implemented directly in *Python* rather than relying on *LangChain* or *LangGraph*, which keeps the **state machine explicit** and makes each transition **predictable and testable**.",
   subcategories:[
     {id:"agent-orchestration",label:"Agent Orchestration",caption:"**Analyzer** — Single-pass, not conversational. Parses the job description into ranked requirements, compares each against the resume with cited evidence (match / partial / gap), and computes a weighted fit score.\n\n**Resume Tailor** — Conversational, 4-phase (Extract → Interrogate → Deepen → Assemble), or a fast path that skips straight to Assemble. Asks about requirements the resume doesn't clearly cover, then writes the resume section by section. Never invents a metric or skill.\n\n**Interview** — Runs a fixed 5-question mock interview (recruiter / technical / behavioural / mixed). The model generates each question's content; the turn count is controlled by application code, not the model.\n\n**Memory** — Single-shot, runs in the background after a completed Tailor session. Rewrites an evolving profile summary, which the Tailor's Interrogate phase consults to skip re-asking about competencies it already has evidence for.\n\nWhy not an agent framework? For this application, the workflow is finite and well-defined. Introducing LangChain or LangGraph would add abstraction without solving a problem the application actually has."},
     {id:"evaluation",label:"Evaluation Before Shipping",caption:"LLM applications are **probabilistic**, so a feature working once is not enough. CareerPilot includes an evaluation suite with **7 golden test cases** designed to check whether generated outputs follow the expected behavior and constraints, covering **structured output validity**, **requirement analysis**, **resume evidence**, **missing information**, **conversation state**, **expected agent behavior** and **safety constraints**."},
     {id:"security",label:"Security & Reliability",caption:"The LLM is treated as untrusted input.\n\n**Rate limiting** — requests are limited per IP to prevent abuse and uncontrolled API usage.\n\n**Prompt injection protection** — user-controlled text is treated as potentially adversarial; instructions embedded inside job descriptions or resumes are not allowed to override the application's system instructions.\n\n**Schema validation** — model responses are validated before application logic consumes them.\n\n**CORS** — the API restricts which origins are allowed to make browser requests.\n\n**Authentication** — *Google OAuth* is verified server-side before issuing the application's own `JWT`.\n\n**Data isolation** — applications are scoped to their authenticated user, preventing one account from accessing another user's saved applications."},
     {id:"deployment",label:"Deployment & Infrastructure",imgs:[
       {label:"Production Architecture",src:gh("ai-projects/10-careerpilot-architecture.png"),bg:"radial-gradient(ellipse at 50% 45%,#081a1c,#040e10)",caption:"A **mocked test suite** (32 tests, zero API cost) runs automatically on every push via *GitHub Actions*. A separate, **manually-triggered workflow** runs the real-API evaluation suite on demand, since it costs real credit and shouldn't run on every commit."},
     ]},
   ]},
  {id:"technical-decisions",label:"Technical Decisions",icon:"🧠",hex:"#22a4ca",
   lead:"Knowing when not to add a piece of infrastructure is as much a decision as choosing one.",
   subcategories:[
     {id:"why-no-vector-db",label:"Why No Vector Database?",caption:"CareerPilot doesn't currently require **semantic retrieval** across a large knowledge base. The relevant context is already provided by the user's resume, job description and current application state. Introducing **embeddings** and a **vector database** would add infrastructure without solving a problem the application actually has, so the architecture stays **proportional to the problem**.\n\n**No RAG** doesn't mean **no AI engineering**."},
     {id:"why-postgresql",label:"Why PostgreSQL?",caption:"Once CareerPilot gained authentication and persistent applications, **relational data** became useful. The application has a clear relationship — `User` → `Profile` → `Applications` — and *PostgreSQL* provides straightforward persistence and **user-level data isolation** without introducing unnecessary infrastructure."},
     {id:"why-no-langchain",label:"Why No LangChain / LangGraph?",caption:"The agent workflow is **small enough to model explicitly**. Writing the state machine directly in *Python* makes the orchestration easier to understand, test and debug: **less abstraction, more control**."},
     {id:"why-claude-haiku",label:"Why Claude Haiku?",caption:"The Tailor workflow can involve **many model interactions**. A smaller, faster model provides a better **cost/latency trade-off** for this particular workflow, while keeping the model **configurable rather than hard-coded**."},
   ]},
  {id:"what-i-learned",label:"What I Learned",icon:"🎓",hex:"#1BC2E3",
   lead:"Building CareerPilot taught me that shipping AI is not just calling an API.",
   text:"**Design agent workflows** — build multi-step conversations where application code owns state and transitions.\n\n**Evaluate LLM behaviour** — create repeatable tests instead of relying on manually checking a few successful outputs.\n\n**Constrain model output** — use schemas, validation and retries to make probabilistic model responses usable by deterministic application code.\n\n**Build AI features securely** — handle prompt injection, authentication, CORS, rate limiting and user data isolation.\n\n**Ship full-stack AI systems** — connect React, TypeScript, FastAPI, PostgreSQL, OAuth, Claude and cloud deployment into a production application.\n\n**Make architectural trade-offs** — know when not to add RAG, vector databases, agent frameworks or additional infrastructure."},
];

export const PLANETS=[
  {id:"props",label:"Props",icon:"🧱",hex:"#E58261",orbitRadius:8,orbitSpeed:.006,startAngle:3.5,radius:.75,desc:"Game-ready prop kits.",moons:[
    {id:"subway-props-kit",label:"Subway Props Kit",icon:"📦",orbitRadius:1.95,orbitSpeed:.014,startAngle:2.5,inclination:-.24,radius:.24,hex:"#d99f88",
      type:"Game-Ready Props",status:"",devPct:null,
      desc:"A collection of **80+ optimized game-ready props** created for **Hollow End** using a **low-poly to high-poly production workflow**, **texture atlases**, and a scalable asset pipeline tailored for large **Unity HDRP** environments. Each prop was designed with both **clean and abandoned variants**, allowing the same asset library to be reused across multiple locations while supporting environmental storytelling and reducing production overhead.",
      tags:["Unity","HDRP","Blender","3D Art","PBR","Substance 3D Painter"],
      features:["Low-poly to high-poly workflow","80+ game-ready assets","14 shared texture atlases","Strict polygon budget per category","Unity HDRP compatible","Based on 300+ real reference photos"],
      imgs:[],cta:"View on ArtStation",ctaHref:"https://www.artstation.com/artwork/BklNBz",
      categories:[
        {id:"props",label:"Props",caption:"A collection of environment props created to populate the different areas of *Hollow End's* subway station. Assets were designed with clear complexity targets to balance visual quality and scalability:\n\n• **Small props (300–500 tris)**\n• **Medium props (500–2,000 tris)**\n• **Hero assets (2,000–5,000 tris).**",imgs:[{label:"Various Old",src:gd("1jmy-Y6FaGikQz5nak32qwymNsLZift0n")},{label:"Various New",src:"https://res.cloudinary.com/dr4hp18nh/image/upload/v1780611743/new_xaxlai.png"},{label:"Posters Old",src:gd("1jgnglczIGFRJUE2SseHzoNnGRHSc-LYz")},{label:"Posters New",src:gd("1F2jy4CfjXtoGbNf-z1lkiZwNyH3EBV74")}],videoId:null},
        {id:"reference",label:"References",caption:"During a trip to Berlin, I collected **300+ reference photos** across multiple U-Bahn stations, focusing on architecture, lighting, materials, signage, wear, and transitional spaces. These references became the visual foundation for shaping the atmosphere and environmental language of *Hollow End*.",imgs:[{label:"Reference Images",src:gd("1OC3EYBdZsgheHM-zj0gK8KTPSXaXx6c7")},{label:"Berlin U-Bahn",src:gd("1bT1GiVG-jnW3nf5MVgU5wJ0u-lsWxogI")}],videoId:null},
        {id:"atlases",label:"Atlases",caption:"To reduce material count and improve rendering performance, props were organized into **shared texture atlases** based on **environment zone and asset reuse frequency**. The final setup consisted of **14 texture atlases** supporting **80+ dual-versioned props**, improving batching efficiency while maintaining visual consistency across the environment.",imgs:[{label:"Texture Atlas 1",src:gd("14jYcSL1vZCnp9XfcaBJlQDYR7Eo4mcrS")},{label:"Texture Atlas 2",src:gd("1aaXfbTXA2zvv_8T7RKS4TfAR5fu7kV2v")}],videoId:null},
        {id:"results",label:"Results",caption:"Final integration of the prop set across both *Hollow End* environments: **L1 (Abandoned)** and **L2 (New)**. Using the same shared asset library, each space achieves a **distinct visual identity** through material variation, lighting and environmental dressing.",imgs:[{label:"L2 — View 1",src:gd("1A9wfaqn1LkuszRtDCBrpXLFBscfIC4U2")},{label:"L2 — View 2",src:gd("1Qnye20j8pV88D5j9ug3howC7pvip3xtP")}],videoId:null},
      ]},
  ]},
  {id:"environments",label:"Environments",icon:"🌍",hex:"#E56176",orbitRadius:16,orbitSpeed:.004,startAngle:1.8,radius:.85,desc:"Modular environment kits for Unity HDRP.",moons:[
    {id:"subway-modular-kit",label:"Subway Modular Kit",icon:"🏗️",orbitRadius:2.42,orbitSpeed:.011,startAngle:.8,inclination:.16,radius:.26,hex:"#c4948e",
      type:"Environment Art",status:"",devPct:null,
      desc:"The structural foundation of *Hollow End* is built from a **reusable modular kit** designed to create **large interconnected subway environments** in Unity HDRP. The same geometry constructs both **The Backroom (L2)** and **The Abandoned Zone (L1 & L3)**, with distinct identities achieved through materials, lighting, and environmental dressing instead of additional meshes.",
      tags:["Blender","Unity HDRP","Modular Kit","Substance 3D Painter","Trim Sheets","Liminal Space","Backrooms"],
      features:["78 modular pieces covering full environmental construction","9 trim sheets with progressive degradation variants","4096px trim sheets at 512 px/m texel density","Two complete environments: Backroom & Abandoned","Material-driven variation using a single UV framework"],
      imgs:[{label:"Render",src:gh("environments/subway-modular-kit/01-render1.png"),bg:bgEnv}],cta:"View on ArtStation",ctaHref:"https://www.artstation.com/artwork/YGv1AV",
      categories:[
        {id:"core-idea",label:"CORE IDEA",hex:"#bb8880",
         imgs:[
           {label:"Liminal Space",src:gh("environments/subway-modular-kit/core-idea/02-liminalspace.jpg"),bg:"radial-gradient(ellipse at 50% 70%,#081414,#040808)"},
           {label:"Backrooms",src:gh("environments/subway-modular-kit/core-idea/01-backrooms.jpg"),bg:"radial-gradient(ellipse at 50% 30%,#0a1a10,#040a06)"},
         ],
         text:"*Hollow End* was built around a simple production challenge: create multiple narrative environments from a single modular kit without duplicating geometry. Instead of relying on unique assets for each level, the project focuses on reuse, allowing materials, lighting, and environmental dressing to define each space while the underlying structure remains the same.",
         subcategories:[
           {id:"concepts",label:"Concepts",imgs:[
             {label:"Liminal Spaces",src:gh("environments/subway-modular-kit/core-idea/concepts/01-liminal-spaces.png"),bg:"radial-gradient(ellipse at 50% 70%,#081414,#040808)",caption:"Liminal spaces became one of the project's main design pillars. Empty corridors, platforms, and transitional spaces were used to create unease through **atmosphere, lighting** and **silence** instead of relying on traditional horror elements."},
             {label:"Backrooms",src:gh("environments/subway-modular-kit/core-idea/concepts/02-backrooms.png"),bg:"radial-gradient(ellipse at 50% 30%,#0a1a10,#040a06)",caption:"The Backrooms is an internet horror concept describing a seemingly **infinite, surreal space** detached from reality. In *Hollow End*, the goal was to create spaces that feel familiar enough to be believable, yet subtly disconnected from reality."},
           ]},
           {id:"moodboard-refs",label:"Moodboard & References",imgs:[
             {label:"U-Bahn (Berlin)",src:gh("environments/subway-modular-kit/core-idea/moodboard-refs/01-berlinsubahn.png"),bg:"radial-gradient(ellipse at 40% 60%,#0a0a18,#040408)",caption:"Berlin's U-Bahn became the **primary architectural reference** for the project. Its modular construction, clean geometry, and restrained visual language naturally translated into a reusable environment system."},
             {label:"Ghost Stations (Barcelona)",src:gh("environments/subway-modular-kit/core-idea/moodboard-refs/02-barcelonasgohststation.png"),bg:"radial-gradient(ellipse at 60% 40%,#100808,#080404)",caption:"Barcelona's abandoned and inaccessible stations inspired the deteriorated areas of the game, introducing unfinished spaces and signs of long-term neglect."},
             {label:"Moodboard",src:gh("environments/subway-modular-kit/core-idea/moodboard-refs/03-moodboard.png"),bg:"radial-gradient(ellipse at 50% 50%,#080a14,#040608)",caption:"The moodboard combines real-world transit architecture with liminal horror references, establishing a clear visual language before production began and guiding every design decision throughout development."},
           ]},
           {id:"game-feeling",label:"Game Feeling",imgs:[
             {label:"Kenopsia",src:gh("environments/subway-modular-kit/core-idea/game-feeling/01-kenopsia.png"),bg:"radial-gradient(ellipse at 50% 50%,#060c0a,#030604)",caption:"The atmosphere of *Hollow End* is built around **Kenopsia**: the unsettling feeling of **a place that should be full of life but is now completely empty**. Rather than relying on monsters or jump scares, the environment creates tension through silence, familiarity, and the absence of people."},
           ]},
         ]},
        {id:"trim-sheets",label:"TRIM SHEETS & MATERIALS",hex:"#88aadd",
         imgs:[{label:"Trim Sheets",src:gh("environments/subway-modular-kit/trim-sheets/01-trimsheets.png"),bg:"radial-gradient(ellipse at 50% 50%,#0a1220,#04081a)"}],
         text:"The material pipeline was defined **before any modeling began**. By designing the trim sheets first, every asset could share the same UV logic from the start, ensuring consistent texel density, reducing material count, and keeping the entire environment scalable through a **unified material framework**.",
         subcategories:[
           {id:"first-attempts",label:"First Attempts",imgs:[
             {label:"Backroom Iterations",src:gh("environments/subway-modular-kit/trim-sheets/first-attemps/01-backrooms.png"),bg:"radial-gradient(ellipse at 45% 55%,#040c1a,#020608)",caption:"Finding the right balance between repetition and readability required several iterations. Early versions either felt too noisy or too uniform, leading to multiple refinements before arriving at a trim sheet that remained **modular without becoming visually repetitive**."},
             {label:"Abandoned Iterations",src:gh("environments/subway-modular-kit/trim-sheets/first-attemps/02-abandoned.png"),bg:"radial-gradient(ellipse at 55% 45%,#030a14,#020508)",caption:"For the Abandoned Zone, the main challenge wasn't adding damage — it was making **deterioration feel natural** while preserving the modular workflow. Several iterations focused on balancing wear, rust, and water damage without breaking consistency across large connected surfaces."},
           ]},
           {id:"final-trimsheets",label:"Final Trim Sheets",imgs:[
             {label:"Backroom Trim Sheets",src:gh("environments/subway-modular-kit/trim-sheets/final-trimsheets/01-l2-trimsheets.png"),bg:"radial-gradient(ellipse at 55% 45%,#040a18,#020508)",caption:"The final Backroom trim sheets prioritize **clean surfaces, subtle variation, and controlled repetition**, reinforcing the sterile and artificial atmosphere while remaining highly reusable across the environment."},
             {label:"Abandoned Trim Sheets",src:gh("environments/subway-modular-kit/trim-sheets/final-trimsheets/02-abandoned.png"),bg:"radial-gradient(ellipse at 50% 50%,#180a06,#0c0504)",caption:"The Abandoned trim sheets build upon the **same UV framework**, introducing progressive surface wear, rust, and water damage without requiring any changes to the underlying geometry.\n\nTo break visual repetition while keeping the geometry and material workflow unchanged, **four material variants** were derived from a single base trim sheet to represent different stages of aging and environmental wear."},
           ]},
         ]},
        {id:"modular-kit",label:"MODULAR KIT SYSTEM",hex:"#7abba8",
         imgs:[
           {label:"Modular Kit Comparison",src:null,caption:"The Modular Kit is the **structural backbone** of *Hollow End*, consisting of **78 reusable pieces** used to construct every playable environment. The Backroom (L2) and the Abandoned Zone (L1) share the exact same underlying geometry, each achieving a distinct visual identity through material variation, lighting, and environmental dressing.",compare:{
             left:{label:"Backroom (L2)",imgs:[
               {label:"Walls",src:gh("environments/subway-modular-kit/modular-kit/backroom-l2/01-walls.png"),bg:"radial-gradient(ellipse at 50% 50%,#0a1a0a,#040a04)"},
               {label:"Floors",src:gh("environments/subway-modular-kit/modular-kit/backroom-l2/02-floors.png"),bg:"radial-gradient(ellipse at 45% 55%,#081a08,#040a04)"},
               {label:"Full Modular Kit",src:gh("environments/subway-modular-kit/modular-kit/backroom-l2/03-fullmodularkit.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1c0a,#040c04)"},
               {label:"Pieces",src:gh("environments/subway-modular-kit/modular-kit/backroom-l2/04-pieces-1.png"),bg:"radial-gradient(ellipse at 50% 60%,#081808,#040a04)"},
               {label:"Pieces",src:gh("environments/subway-modular-kit/modular-kit/backroom-l2/05-pieces-2.png"),bg:"radial-gradient(ellipse at 45% 45%,#0a1a08,#040c04)"},
               {label:"Pieces",src:gh("environments/subway-modular-kit/modular-kit/backroom-l2/06-pieces-3.png"),bg:"radial-gradient(ellipse at 55% 55%,#081a0a,#040a04)"},
             ]},
             right:{label:"Abandoned (L1)",imgs:[
               {label:"Full Modular Kit",src:gh("environments/subway-modular-kit/modular-kit/abandoned-l1/01-fullmodularkit.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0a08,#0a0504)"},
               {label:"Pieces",src:gh("environments/subway-modular-kit/modular-kit/abandoned-l1/02-pieces.png"),bg:"radial-gradient(ellipse at 45% 55%,#180a08,#0a0504)"},
               {label:"Pieces",src:gh("environments/subway-modular-kit/modular-kit/abandoned-l1/03-pieces.png"),bg:"radial-gradient(ellipse at 55% 45%,#1a0c08,#0c0604)"},
               {label:"Pieces",src:gh("environments/subway-modular-kit/modular-kit/abandoned-l1/04-pieces.png"),bg:"radial-gradient(ellipse at 50% 60%,#180808,#0a0404)"},
             ]},
           }},
         ],
         text:"The Modular Kit is the **structural backbone** of *Hollow End*, consisting of **78 reusable pieces** used to construct every playable environment. Organized into two main sets (New and Abandoned) and built around a strict **4-meter grid**, the system ensures predictable snapping, consistent UV layouts, and a uniform texel density across the entire project.\n\nRather than creating unique assets for each area, the kit prioritizes **modularity and reuse**. The same geometry supports multiple environments, with materials, lighting, and environmental dressing providing each space with its own visual identity."},
        {id:"results",label:"Results",hex:"#99bbaa",
         dualGallery:{
           left:{label:"Backroom",imgs:[
             {label:"L2 Render",src:gh("environments/subway-modular-kit/results/01_l2render_1.png"),bg:bgEnv},
             {label:"L2 Render",src:gh("environments/subway-modular-kit/results/02-l2render-2.png"),bg:"radial-gradient(ellipse at 45% 55%,#0a1a14,#040a08)"},
             {label:"L2 Render",src:gh("environments/subway-modular-kit/results/03-l2render.png"),bg:"radial-gradient(ellipse at 55% 45%,#081a12,#040c08)"},
           ]},
           right:{label:"Abandoned",imgs:[
             {label:"L1 Render",src:gh("environments/subway-modular-kit/results/05-l1-render1.png"),bg:"radial-gradient(ellipse at 45% 55%,#180a08,#0a0504)"},
             {label:"L1 Render",src:gh("environments/subway-modular-kit/results/04-l1-render2.png"),bg:"radial-gradient(ellipse at 50% 50%,#1a0c08,#0a0504)"},
             {label:"L1 Render",src:gh("environments/subway-modular-kit/results/06-l1-render3.png"),bg:"radial-gradient(ellipse at 55% 45%,#1a0c08,#0c0604)"},
           ]},
         },
         text:"The final modular pipeline enabled **two visually distinct environments** to be built from a **single shared geometry set** while keeping production scalable, material count low, and the scene efficient to manage in Unity HDRP.",
        },
      ]},
    {id:"gmtk-kit",label:"GMTK Loop Kit",icon:"🔁",orbitRadius:3.33,orbitSpeed:.008,startAngle:3.8,inclination:-.36,radius:.20,hex:"#bb8880",
      type:"Environment Art",status:"GMTK 2026",devPct:null,
      desc:"Built for GMTK Game Jam 2026 around the theme \"Loop\". The goal was to create a **modular kit** that could generate varied levels quickly without duplicating modeling work. The entire system, from concept to textured assets, was designed and produced in a **single afternoon**.",
      tags:["Blender","Unity","Modular Kit","Game Jam"],
      features:["Full kit built in a single afternoon","One geometry set, many configurations","Pieces designed for combinatorial flexibility","Snap-ready scale consistency across all parts"],
      imgs:[
        {label:"Modular Kit",src:gh("environments/gmtk-kit/01-modularkit.png"),bg:"radial-gradient(ellipse at 55% 40%,#081408,#040a04)",caption:"The complete piece library, designed around a simple constraint: every asset had to justify its existence. Built under game jam conditions, the kit prioritizes **combinatorial flexibility**, allowing a small number of pieces to generate a wide variety of layouts."},
        {label:"Modular Kit",src:gh("environments/gmtk-kit/02-objects.png"),bg:"radial-gradient(ellipse at 45% 55%,#0a1206,#050a04)",caption:"The complete piece library, designed around a simple constraint: every asset had to justify its existence. Built under game jam conditions, the kit prioritizes **combinatorial flexibility**, allowing a small number of pieces to generate a wide variety of layouts."},
        {label:"Assembly",src:gh("environments/gmtk-kit/03-fullmodularkit.png"),bg:"radial-gradient(ellipse at 45% 60%,#0a1408,#050a04)",caption:"An example room assembled from the modular kit, demonstrating how a **small set of pieces** can create varied spaces."},
        {label:"Assembly",src:gh("environments/gmtk-kit/04-result.png"),bg:"radial-gradient(ellipse at 55% 45%,#081206,#040a04)",caption:"An example room assembled from the modular kit, demonstrating how a **small set of pieces** can create varied spaces."},
      ],thumbnail:gh("environments/gmtk-kit/01-a-thumbnail.png"),cta:"View on ArtStation",ctaHref:"https://www.artstation.com/artwork/bgvy9E"},
  ]},
  {id:"games",label:"Games",icon:"🎮",hex:"#E561AD",orbitRadius:24,orbitSpeed:.0022,startAngle:.8,radius:1.7,featured:true,desc:"Game development projects.",moons:[
    {id:"hollow-end",label:"Hollow End",icon:"🎮",orbitRadius:3.91,orbitSpeed:.009,startAngle:1,inclination:.24,radius:.40,hex:"#aa88cc",
      categories:HE_CATEGORIES,launchDate:TARGET_DATE,type:"Horror Game",status:"Steam · Oct 2026",devPct:68,
      cardDesc:"A photorealistic first-person horror game with two worlds in one: an abandoned subway station and a liminal backroom. Solo-developed, awarded High Honours.",
      desc:"Hollow End is a first-person horror exploration game set in an abandoned subway station, where the player must find a way out by exploring, solving puzzles, and making the right decisions. Inspired by escape rooms and liminal spaces, the game replaces combat with atmosphere, observation, and environmental storytelling. Originally developed as my Final Degree Project and awarded High Honours, it became an opportunity to focus on the career path I want to pursue: Technical Art.",
      tags:["Unity","C#","HDRP","Blender","Horror","Backrooms","Steam"],
      features:["First-person psychological horror","Unity HDRP","Environmental storytelling","Exploration, Puzzles & Decision Making","Backrooms & Liminal Spaces","PC / Steam · Oct 2026"],
      imgs:[{label:"Teaser",src:"https://img.youtube.com/vi/LplUL1_FtwY/maxresdefault.jpg",videoId:"LplUL1_FtwY",bg:"radial-gradient(ellipse at 50% 50%,#160a24,#080314)"},{label:"Hollow End",src:gh("games/hollow-end/01-portada.png"),bg:"radial-gradient(ellipse at 50% 50%,#160a24,#080314)"}],thumbnail:gh("games/hollow-end/01-portada.png"),videoId:null,cta:"Wishlist on Steam"},
  ]},
  {id:"vfx",label:"VFX / Shaders",icon:"✨",hex:"#E561E3",orbitRadius:32,orbitSpeed:.0017,startAngle:2.5,radius:1,rings:true,desc:"Real-time VFX and custom shaders.",moons:[
    {id:"magic-barrier",label:"Magic Barrier",icon:"🛡️",orbitRadius:3.33,orbitSpeed:.011,startAngle:.5,inclination:.42,radius:.28,hex:"#9e7292",
      type:"VFX / Shader",status:"",devPct:null,
      desc:"A real-time energy shield built in Unity URP, combining Shader Graph and VFX Graph into a single reusable effect. The project focuses on rendering efficiency, using a single-pass double-sided shader while layering vertex animation, bloom, and particle effects without unnecessary rendering cost.",
      tags:["Unity","URP","VFX Graph","Shader Graph","Blender"],
      features:["Single-pass double-face shader via IsFrontFace","HDR Fresnel rim with post-processing bloom","VFX Graph vertex displacement and aura","Event-driven spawn and auto-despawn in 6s","Zero continuous particle emission"],
      imgs:[],thumbnail:gh("vfx/magic-barrier/01-thumbnail.png"),cta:"View on ArtStation",ctaHref:"https://www.artstation.com/artwork/L4qQJk",
      categories:[
        {id:"overview",label:"Overview",caption:"The shield spawns on SendEvent, holds for 6 seconds and auto-despawns. No continuous emission, no second material, no extra pass.",imgs:[{label:"Magic Barrier",src:gh("vfx/magic-barrier/overview/01-magic-barrier.png"),bg:"radial-gradient(ellipse at 50% 40%,#18041a,#0c020c)"}],videoId:"WvI2CbB6ZAU"},
        {id:"showcase",label:"Showcase",caption:"",imgs:[
          {label:"Parameters",src:gh("vfx/magic-barrier/showcase/01-parameters.png"),bg:"radial-gradient(ellipse at 50% 60%,#0c0220,#060110)",caption:"Live parameter tweaks showing the exposed controls: rim intensity, band colour, displacement speed and aura opacity."},
        ],videoId:"VwwDhpI-k-g"},
        {id:"technical",label:"Breakdown",caption:"",imgs:[
          {label:"Mesh",src:gh("vfx/magic-barrier/breakdown/01-mesh.png"),bg:"radial-gradient(ellipse at 50% 40%,#14041a,#0a020c)",caption:"The shield uses a **double-sided transparent mesh** whose silhouette defines the readability of the entire effect. Its topology was designed to support both the Fresnel highlights and the vertex displacement, ensuring that the pulse animation remains smooth and visually consistent from every angle."},
          {label:"UV Layout",src:gh("vfx/magic-barrier/breakdown/02-UV.png"),bg:"radial-gradient(ellipse at 45% 55%,#160418,#0a0210)",caption:"The UVs were **manually adjusted in Photoshop** to control how textures wrap around the sphere. This provided precise placement of the equatorial energy band and ensured that surface details tiled consistently before any shader work was introduced."},
          {label:"Shader Graph",src:gh("vfx/magic-barrier/breakdown/03-Shadegraph.png"),bg:"radial-gradient(ellipse at 55% 45%,#12041a,#08020c)",caption:"A **single-pass shader** handles both sides of the mesh using **IsFrontFace**, eliminating the need for duplicate materials or additional rendering passes. The exterior face generates the Fresnel rim and surface details, while the interior receives its own visual treatment. HDR values drive the rim and energy band into Unity's bloom pipeline, creating the shield's characteristic glow."},
          {label:"VFX Graph",src:gh("vfx/magic-barrier/breakdown/04-vfx-graph.png"),bg:"radial-gradient(ellipse at 50% 50%,#160218,#0c010c)",caption:"VFX Graph drives **two independent effects** within the same asset: vertex displacement for the breathing pulse and a second **Mesh Output** context responsible for the outer aura. The entire system is event-driven, spawning on demand and automatically despawning after six seconds, with no continuous particle simulation."},
        ],videoId:null},
      ]},
    {id:"waterfall",label:"Stylized Waterfall",icon:"💧",orbitRadius:4.37,orbitSpeed:.008,startAngle:3.2,inclination:-.3,radius:.22,hex:"#906080",
      type:"VFX / Shader",status:"",devPct:null,
      desc:"A stylized waterfall built in Unity using Shader Graph, VFX Graph, and Particle Systems. The effect is split into two independent systems with different performance priorities: a shader-driven waterfall body and a lightweight splash system, balancing visual quality, runtime flexibility, and mobile-friendly performance.",
      tags:["Unity","VFX Graph","Shader Graph","Blender","Mobile Optimized"],
      features:["One draw call for main body via Mesh Output","Normals generated in-shader via NormalFromHeight","Two-layer UV scrolling without physics simulation","1000 quad particles with noise-based alpha clip","Runtime UI with sliders and colour picker"],
      imgs:[],thumbnail:gh("vfx/waterfall/01-thumbnail.png"),cta:"View on ArtStation",ctaHref:"https://www.artstation.com/artwork/kNkPgn",
      categories:[
        {id:"overview",label:"Overview",caption:"Main water body at one draw call. Splash and fog at the base kept deliberately cheap to contain overdraw where particles overlap heavily.",imgs:[{label:"Stylized Waterfall",src:gh("vfx/waterfall/overview/01-stylized-waterfall.png"),bg:"radial-gradient(ellipse at 40% 70%,#041018,#020810)"}],videoId:"S8ndamM_ybg"},
        {id:"showcase",label:"Showcase",caption:"",imgs:[
          {label:"Showcase",src:gh("vfx/waterfall/showcase/01-showcase.png"),bg:"radial-gradient(ellipse at 50% 40%,#041418,#02090e)",caption:"Full waterfall in scene with splash system active. Shows how the two systems read together as one coherent effect."},
          {label:"Parameters",src:gh("vfx/waterfall/showcase/02-parameters.png"),bg:"radial-gradient(ellipse at 50% 60%,#04101a,#020810)",caption:"Live UI with sliders and colour picker. Tiling speed, foam intensity, colour grading and particle density all tweakable in real time."},
        ],videoId:"3nqZCaLPB2M"},
        {id:"technical",label:"Breakdown",caption:"",imgs:[
          {label:"Mesh",src:gh("vfx/waterfall/breakdown/01-mesh.png"),bg:"radial-gradient(ellipse at 55% 40%,#04101a,#020810)",caption:"The waterfall body is built from a **single low-complexity mesh** designed to let the shader carry most of the visual detail. Its topology follows the direction of the water flow, minimizing UV stretching and preserving smooth motion around curves."},
          {label:"Waterfall Shader",src:gh("vfx/waterfall/breakdown/02-waterfall-shader.png"),bg:"radial-gradient(ellipse at 45% 60%,#040e18,#020708)",caption:"The water surface is generated entirely in **Shader Graph** using two texture layers scrolling at different speeds to simulate flow without relying on physics. Surface normals are reconstructed in real time through **NormalFromHeight**, removing the need for baked normal maps. Key parameters such as colour, tiling, foam intensity, and scroll speed are exposed for live tweaking."},
          {label:"Splash Shader",src:gh("vfx/waterfall/breakdown/03-splash-shader.png"),bg:"radial-gradient(ellipse at 50% 50%,#041218,#020a0c)",caption:"A dedicated **Unlit Shader** powers the splash and fog particles. A soft radial texture combined with a **noise-based alpha clip** produces natural dissolving edges without the cost of complex transparency. With no lighting model or normal maps, the shader stays lightweight enough to support hundreds of overlapping particles while remaining suitable for mobile hardware."},
          {label:"Particle System",src:gh("vfx/waterfall/breakdown/04-particle-system.png"),bg:"radial-gradient(ellipse at 55% 55%,#040e16,#020810)",caption:"Splash and fog are handled through a lightweight Particle System composed of **1000 quad particles**, built in **VFX Graph** rather than the legacy Shuriken system for better performance on mobile. Each particle uses the splash shader's noise-based alpha clip for a soft dissolving edge, while the whole system stays intentionally simple to limit overdraw in areas with heavy particle overlap."},
        ],videoId:null},
      ]},
    {id:"alien-ball",label:"Alien Ball",icon:"🟢",orbitRadius:5.4,orbitSpeed:.006,startAngle:5.4,inclination:.2,radius:.24,
      type:"Procedural VFX",status:"FH Salzburg · Houdini",devPct:null,
      desc:"A procedural VFX piece made in Houdini for a university assignment: model an object, texture it and simulate it. Glass-like shells rotate around a glowing core, breaking apart and re-forming while their materials shift, with particles drifting off the surface. The piece ends with a dissolve simulation. Rendered in Karma.",
      tags:["Houdini","Karma","Procedural","Simulation","VFX"],
      features:["Modelled, textured and simulated in Houdini","Procedural shell layers rotating around a glowing core","Animated material transitions","Particles emitted from the surface","Dissolve simulation at the end","Rendered in Karma"],
      imgs:[{label:"Alien Ball",src:"https://img.youtube.com/vi/SND4QEG-40E/maxresdefault.jpg",bg:"radial-gradient(ellipse at 50% 45%,#0c1a06,#050a03)"}],videoId:"SND4QEG-40E",thumbnail:"https://img.youtube.com/vi/SND4QEG-40E/maxresdefault.jpg"},
  ]},
  {id:"tools",label:"Tools",icon:"🔧",hex:"#B161E5",orbitRadius:40,orbitSpeed:.0012,startAngle:4.5,radius:.8,desc:"Custom Unity editor tools.",moons:[
    {id:"scatter-tool",label:"Replacement & Scatter Tool",icon:"🔧",orbitRadius:2.42,orbitSpeed:.012,startAngle:2,inclination:-.28,radius:.26,hex:"#9099e2",
      type:"Unity Tool",status:"",devPct:null,
      desc:"A Unity Editor extension that automates scene population workflows. It operates in two modes: Replace, which swaps selected objects with weighted-random prefabs, and Scatter, which distributes instances around existing objects without modifying them.",
      tags:["Unity","C#","Editor Tools","Procedural","ScriptableObject"],
      features:["Two modes: weighted Replace and procedural Scatter","Weighted prefab system with cumulative probability","Tag and name filtering for target selection","Surface alignment via downward raycasting","Configurable transform and scale randomization","Seeded determinism with isolated random state","Non-destructive preview with ghost instances","ScriptableObject-based preset system","Full Unity Undo integration"],
      imgs:[
        {label:"Thumbnail",src:gh("tools/scatter-tool/01-thumbnail.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a0e1a,#050810)"},
        {label:"Hook Video",src:null,bg:"radial-gradient(ellipse at 50% 40%,#0a0e1a,#050810)",videoId:"sqHVsmYYLsU",caption:"Quick look at the tool in action."},
        {label:"Full Demo",src:null,bg:"radial-gradient(ellipse at 50% 40%,#080c18,#040610)",videoId:"TYoK6CLA0mY",caption:"Full walkthrough of all tool features and workflow."},
      ],thumbnail:gh("tools/scatter-tool/01-thumbnail.png"),cta:"View on ArtStation",ctaHref:"https://www.artstation.com/artwork/yA0egQ",
      categories:[
        {id:"core-systems",label:"Core Systems",hex:"#7080e0",
         imgs:[{label:"Tool Overview",src:null,bg:"radial-gradient(ellipse at 50% 40%,#0a0e1a,#050810)",videoId:"Dl6SS5CLTXE",caption:"The Object Replacement Tool is a Unity Editor extension designed to automate scene population workflows. It operates in two modes: Replace, which swaps selected objects with weighted-random prefabs, and Scatter, which distributes instances around existing objects without modifying them. Both modes share a unified system for transforms, randomization, surface alignment, undo support, and previewing."}],
         text:"The core architecture splits the tool into two distinct modes - Replace and Scatter - built on a shared pipeline for transforms, randomization, surface alignment, undo support, and previewing.",
         subcategories:[
           {id:"prefab-system",label:"Prefab System",videoId:"E6_3iGuphXo",imgs:[{label:"Weighted Selection",src:null,bg:"radial-gradient(ellipse at 45% 55%,#080c18,#040610)",caption:"The tool uses a weighted prefab system where each entry defines a spawn probability through a configurable weight value. Prefabs are selected at runtime using a cumulative weight algorithm, ensuring statistically correct distribution across large batches. Invalid or zero-weight entries are ignored, and execution is blocked if no valid prefabs are available."}]},
           {id:"targeting",label:"Targeting System",videoId:"CZhshdW902s",imgs:[{label:"Targeting",src:null,bg:"radial-gradient(ellipse at 55% 45%,#0c1020,#060810)",caption:"Objects can be selected as targets directly from the current selection, or automatically gathered by tag or name filtering. All targets are cached and processed in a stable, deterministic order to ensure consistent results across runs when using seeded randomness. In Scatter mode, targeting is limited to the current selection to preserve explicit control over spawn sources."}]},
           {id:"scatter-system",label:"Scatter System",videoId:"P5dfYw8AfGY",imgs:[{label:"Scatter Generation",src:null,bg:"radial-gradient(ellipse at 45% 55%,#080c18,#040610)",caption:"Scatter generation distributes instances using a circular random sampling approach around each source object. A configurable overlap system prevents excessive clustering by enforcing minimum distance checks between spawned instances. Each position is validated against previously placed objects to maintain spatial coherence across the full scatter operation."}]},
         ]},
        {id:"transform-placement",label:"Transform & Placement",hex:"#4a5ac0",
         text:"Every generated instance can be precisely controlled through configurable position, rotation, and scale offsets. Surface alignment uses raycasting to conform placements to scene geometry. All transform values are evaluated and applied as part of the generation pipeline, not as a post-process step.",
         subcategories:[
           {id:"surface-alignment",label:"Surface Alignment",videoId:"kjIh2VnRw_8",imgs:[{label:"Surface Alignment",src:null,bg:"radial-gradient(ellipse at 50% 40%,#080c18,#040610)",caption:"Objects can be aligned to scene geometry using a downward raycast that resolves the surface hit point and normal. Placement is then offset along the surface normal using a configurable sink depth value. This ensures objects conform to terrain variation while maintaining controllable embedding into the surface."}]},
           {id:"transforms",label:"Transforms",videoId:"Lw6rQs-Fbxk",imgs:[{label:"Transform Offsets",src:null,bg:"radial-gradient(ellipse at 45% 55%,#0a0c1a,#050810)",caption:"The tool applies position, rotation, and scale offsets at placement time to give precise control over how each object is instantiated, while keeping the workflow fully procedural and non-destructive. Transform values are evaluated during instantiation and applied directly to each generated object, making transforms part of the generation pipeline instead of a post-process step."}]},
           {id:"randomization",label:"Randomization",videoId:"JnlV9V_2n5o",imgs:[{label:"Per-Instance Randomization",src:null,bg:"radial-gradient(ellipse at 55% 45%,#080c18,#040610)",caption:"Each instance supports independent variation in position, rotation, and scale to avoid visual repetition. Random values are sampled from configurable min-max ranges at execution time. Scale can operate in either uniform mode or per-axis mode, with both options mutually exclusive to prevent conflicting transformations."}]},
         ]},
        {id:"workflow",label:"Workflow",hex:"#8090e8",
         text:"The tool is designed for safe, iterative authoring. Seeded determinism guarantees reproducible results, the preview system shows ghost instances before committing, presets store full configurations as ScriptableObjects, and all operations integrate with Unity's Undo system.",
         subcategories:[
           {id:"seeded-determinism",label:"Seeded Determinism",videoId:"_iy8SNaRQCk",imgs:[{label:"Seeded Determinism",src:null,bg:"radial-gradient(ellipse at 50% 40%,#0a0c1a,#050810)",caption:"All random operations can be driven by a fixed seed, ensuring fully reproducible results across executions. The tool isolates its random state during execution and restores it afterward, preventing interference with other systems in the Unity session. This allows deterministic scene generation without affecting global randomness."}]},
           {id:"preview",label:"Preview System",videoId:"wuc3opLIMfw",imgs:[{label:"Preview System",src:null,bg:"radial-gradient(ellipse at 45% 55%,#080c18,#040610)",caption:"The preview system generates ghost instances of the final result without modifying the scene. Preview objects use temporary materials and are fully isolated from the undo stack. Changes in selection, seed, or configuration automatically trigger regeneration, providing a live representation of the final output."}]},
           {id:"presets-parenting",label:"Presets & Parenting",videoId:"4T8QWvAsooE",imgs:[{label:"Presets & Parenting",src:null,bg:"radial-gradient(ellipse at 55% 45%,#0a0e1a,#050810)",caption:"The generated scenes can be organized and reused by grouping all spawned objects under a single parent and allowing full tool configurations to be saved as presets. All generated instances are automatically parented under a dedicated group object, while the full tool state is stored in ScriptableObject-based presets that can be saved and reloaded across scenes."}]},
           {id:"error-control",label:"Error Control",imgs:[{label:"Workflow & User Error Control",src:gh("tools/scatter-tool/workflow/error-control/01-workflow-user-error.png"),bg:"radial-gradient(ellipse at 50% 50%,#0a0c1a,#050810)",caption:"To ensure safe and predictable behavior, all inputs are validated before execution to prevent invalid operations, blocking the process if any value could lead to an undefined state. This ensures objects are never spawned in unstable or incorrect configurations.\n\nThe tool also provides full undo support by grouping all generated changes into a single Ctrl+Z action. Long operations are visually tracked with a progress indicator, and contextual warnings help identify risky setups before committing."}]},
         ]},
        {id:"ui-architecture",label:"UI Architecture",hex:"#6070d8",
         imgs:[{label:"UI Architecture",src:gh("tools/scatter-tool/ui-architecture/01-ui-architechture.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a0e1a,#050810)"}],
         text:"The tool is implemented as a single Unity EditorWindow with modular UI sections. Each feature is exposed through collapsible panels, separating target configuration, prefab management, transform controls, and execution logic. The interface prioritizes clarity and fast iteration over deep nesting or complex menus.",
        },
      ]},
  ]},
  {id:"ai",label:"AI Projects",icon:"🤖",hex:"#7B61E5",orbitRadius:48,orbitSpeed:.00065,startAngle:5.8,radius:1.55,featured:true,orbitTilt:.38,desc:"AI tools and multi-agent systems.",moons:[
    {id:"careerpilot-ai",label:"CareerPilot AI",icon:"🧩",orbitRadius:2.99,orbitSpeed:.01,startAngle:1.2,inclination:.2,radius:.32,type:"Multi-Agent AI App",status:"Live Demo",
     categories:CP_CATEGORIES,
     desc:"AI multi-agent application for job analysis, resume tailoring and interview preparation.",
     overview:"CareerPilot AI is an **AI multi-agent application** that **analyzes job descriptions** against a user's resume, **identifies the skills and requirements** the company is looking for, **highlights evidence and gaps**, **tailors the resume**, and **helps prepare for the interview**. It guides users through a multi-step conversation to produce an evidenced and optimized ATS-ready resume rather than simply rewriting it.\n\nBuilt as a hands-on project to start my career in **AI Engineering**, it focuses on the engineering problems behind reliable LLM applications: agent orchestration, structured outputs, evaluation, authentication, persistence, security and deployment.",
     tags:["Google OAuth","PostgreSQL","Python","FastAPI","React","TypeScript","Claude API","Agent Orchestration","Evaluation Suite","Docker","Vercel","Railway","Rate Limiting","Prompt Injection Protection"],
     features:["Multi-agent system: Analyzer, Resume Tailor, Interview & Memory agents","Structured, validated LLM outputs passed between agents","Google OAuth authentication with per-user data isolation","Persistent profile memory across applications","7-case evaluation suite run automatically in CI","Prompt-injection protection & per-IP rate limiting"],
     imgs:[
       {label:"CareerPilot AI",src:gh("ai-projects/01-mainpage.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
       {label:"Case File",src:gh("ai-projects/02-case-file.png"),bg:"radial-gradient(ellipse at 45% 55%,#081820,#040c10)"},
       {label:"Analysis",src:gh("ai-projects/03-analysis.png"),bg:"radial-gradient(ellipse at 55% 45%,#0a1c20,#050e10)"},
       {label:"Tailor Resume",src:gh("ai-projects/04-tailor-resume.png"),bg:"radial-gradient(ellipse at 50% 60%,#081a1c,#040e10)"},
       {label:"Ready to Apply",src:gh("ai-projects/05-ready.png"),bg:"radial-gradient(ellipse at 40% 50%,#0c1e22,#061012)"},
       {label:"Interview Prep",src:gh("ai-projects/06-interview-01.png"),bg:"radial-gradient(ellipse at 60% 40%,#0a1a1e,#04100e)"},
     ],
     thumbnail:gh("ai-projects/01-mainpage.png"),
     cta:"Try CareerPilot AI →",ctaHref:"https://career-pilot-ai-tan-ten.vercel.app",
     links:[{label:"View on GitHub",href:"https://github.com/CompCube/CareerPilotAI"}]},
    {id:"sonified-data-melody-maker",label:"Sonified Data Melody Maker",title:"Sonified Data Melody Maker (Planet Pulse)",icon:"🎵",orbitRadius:4.3,orbitSpeed:.008,startAngle:4.3,inclination:-.25,radius:.3,type:"Data Sonification",status:"FH Salzburg · 2026",
     categories:[
       {id:"concept",label:"Concept",
        subcategories:[
          {id:"the-brief",label:"The Brief",caption:"An audio workshop in my **Realtime Art & VFX** master at **FH Salzburg**: build an interactive, real-time data sonification in **one day**."},
          {id:"the-idea",label:"The Idea",caption:"Inspired by **NASA's sonifications** of planetary data, but live. The app pulls **seven public data feeds** (NOAA solar wind, Kp storm index and X-ray flux, USGS earthquakes, Wikipedia live edits, Salzburg weather and the ISS position) and gives each one a **musical role**."},
        ]},
       {id:"design",label:"Design",
        subcategories:[
          {id:"the-critique",label:"The Critique",caption:"The first version worked, but my professor said you could not hear the data anymore: it was buried under the UI. I redesigned it around one question: **can the audience tell which sound is which data?**"},
          {id:"the-solution",label:"The Solution",caption:"**Four sound modes** that show what design does to data: **Raw** (the data as measured), **Tuned** (snapped to a scale), **Groove** (on a beat grid) and **Techno**, where the planet becomes the DJ, turning filters and deciding when the drop hits.\n\nA **signal-flow interface** (Data in, Music rules, Mix out) with a plain-language \"data to sound\" readout on every part.\n\n**Four visualizations**, including a view where each layer is a coloured ring drawn from its own live waveform.\n\nWestern and world scales (Chinese, Japanese, Arabic, Egyptian, Indian), **MIDI out** to play real synths in a DAW, and **audio recording**."},
          {id:"sound-modes",label:"The Four Sound Modes",imgs:[
            {label:"Raw Mode · Data view",src:gh("ai-projects/sonified-data-melody-maker/02-mode-raw.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)",caption:"**Raw**: the data exactly as measured. No beat grid, no scale: pitches follow the numbers continuously and every quake or edit sounds the instant it happens.\n\nShown in the **Data** view: the live data feeds as graphs, including the Salzburg weather and what each reading does to the pads."},
            {label:"Tuned Mode · Spectrum view",src:gh("ai-projects/sonified-data-melody-maker/03-mode-tuned.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)",caption:"**Tuned**: same timing as Raw, but every pitch snaps to the scale, so it stays musical while you still hear each event as it happens.\n\nShown in the **Spectrum** view: a scrolling spectrogram of what you hear, with each event labelled."},
            {label:"Groove Mode · Score view",src:gh("ai-projects/sonified-data-melody-maker/04-mode-groove.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)",caption:"**Groove**: a tempo grid. Events wait for the next 16th note, quakes become kicks, edits become hats and snares, and the solar wind plays bass and melody.\n\nShown in the **Score** view: each data feed written as a musical score on the beat grid."},
            {label:"Techno Mode · Orbit view",src:gh("ai-projects/sonified-data-melody-maker/05-mode-techno.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)",caption:"**Techno**: the beat never stops. The data does not play the drums, it turns the knobs like a DJ: filters, layers, energy, and when the drop hits.\n\nShown in the **Orbit** view: each instrument layer drawn as a coloured ring from its own live waveform."},
          ]},
        ]},
       {id:"build",label:"Build",
        subcategories:[
          {id:"how-i-built-it",label:"How I Built It",caption:"**AI-assisted development with Claude.** I defined the concept, the musical mappings and the UX, then directed and iterated the build through several rounds of feedback, from a first prototype to a redesigned fifth version."},
          {id:"tech",label:"Tech",caption:"HTML, CSS, JavaScript, **Web Audio API** (custom synthesis, lookahead scheduler, sidechain, convolution reverb), **Web MIDI**, **Canvas 2D**, live **REST** and **Server-Sent Events** APIs."},
        ]},
       {id:"what-i-learned",label:"What I Learned",
        subcategories:[
          {id:"the-mapping-is-the-composition",label:"The Mapping Is the Composition",caption:"In sonification, **the mapping is the composition**. The same data can sound like noise or like music depending on the design decisions, and the interface has to make those decisions visible instead of hiding them."},
        ]},
     ],
     desc:"A browser instrument that turns live data from the Sun, the Earth and the internet into music. Solar wind plays the bass, earthquakes hit the kick, Wikipedia edits drive the hi-hats, and solar flares trigger the drop.",
     overview:"**The planet's live data, played as a track.**\n\nA browser instrument that turns live data from the Sun, the Earth and the internet into music. Solar wind plays the bass, earthquakes hit the kick, Wikipedia edits drive the hi-hats, and solar flares trigger the drop.",
     tags:["Creative Tech","Real-time Audio","Data Sonification","AI-assisted build","Web Audio API"],
     features:["Seven live public data feeds, each with its own musical role","Four sound modes: Raw, Tuned, Groove and Techno","Signal-flow interface: Data in, Music rules, Mix out","Four live visualizations drawn from each layer's waveform","Western and world scales, MIDI out and audio recording"],
     imgs:[
       {label:"Sonified Data Melody Maker",src:gh("ai-projects/sonified-data-melody-maker/01-thumbnail.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
       {label:"Raw Mode · Data view",src:gh("ai-projects/sonified-data-melody-maker/02-mode-raw.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
       {label:"Tuned Mode · Spectrum view",src:gh("ai-projects/sonified-data-melody-maker/03-mode-tuned.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
       {label:"Groove Mode · Score view",src:gh("ai-projects/sonified-data-melody-maker/04-mode-groove.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
       {label:"Techno Mode · Orbit view",src:gh("ai-projects/sonified-data-melody-maker/05-mode-techno.png"),bg:"radial-gradient(ellipse at 50% 40%,#0a1a1e,#040a0c)"},
     ],
     thumbnail:gh("ai-projects/sonified-data-melody-maker/01-thumbnail.png"),
     cta:"Try the live demo →",ctaHref:"/demos/planet-pulse.html",
     links:[{label:"View on GitHub",href:"GITHUB_URL"},{label:"Watch the video",href:"VIDEO_URL"}]},
  ]},
  {id:"web",label:"Web Dev",icon:"🌐",hex:"#617EE5",orbitRadius:56,orbitSpeed:.00038,startAngle:2.4,radius:.75,orbitTilt:.64,desc:"Client websites deployed for clubs, stores and hospitality.",moons:[
    {id:"btt-valls",label:"btt-valls.com",icon:"🚵",orbitRadius:2.3,orbitSpeed:.013,startAngle:.8,inclination:.32,radius:.22,hex:"#70d4a0",
      type:"Website",status:"Live",devPct:null,
      desc:"Club website for Club Ciclista BTT Valls. Custom WordPress build covering routes, news, events and member information for the mountain bike community of Valls.",
      tags:["WordPress","Web Design","CSS","PHP"],
      features:["Route and event listings","Member area","News and media section","Mobile-first design","Custom theme"],
      imgs:[{label:"btt-valls.com",src:gh("web/btt-valls/01-thumbnail.png"),bg:"radial-gradient(ellipse at 50% 40%,#041a0c,#020e06)",caption:"Club website for Club Ciclista BTT Valls, covering routes, news, events and member information for the local mountain bike community. Live and in use by the club, covering the full range of content needs from route publishing to event announcements."}],cta:"Visit Website",ctaHref:"https://btt-valls.com"},
    {id:"edujuguetes",label:"edujuguetes.com",icon:"🧸",orbitRadius:3.22,orbitSpeed:.010,startAngle:2.6,inclination:-.2,radius:.22,hex:"#58cc8c",
      type:"Website",status:"Live",devPct:null,
      desc:"E-commerce site for an educational toy store. Product catalog, cart integration and order management for a specialty retail shop.",
      tags:["WordPress","WooCommerce","Web Design","CSS"],
      features:["Full WooCommerce product catalog","Cart and checkout integration","Category and filter system","Mobile-first design","Custom theme"],
      imgs:[{label:"edujuguetes.com",src:gh("web/edujuguetes/01-thumbnail.png"),bg:"radial-gradient(ellipse at 50% 40%,#061808,#030e04)",caption:"E-commerce site for an educational toy store. Product catalog, shopping cart integration and order management built on WooCommerce. Live store with full product catalog and checkout flow operational."}],cta:"Visit Website",ctaHref:"https://edujuguetes.com"},
    {id:"tirambarcosta",label:"tirambarcostadaurada.com",icon:"🍹",orbitRadius:4.14,orbitSpeed:.008,startAngle:4.2,inclination:.13,radius:.22,hex:"#84e0b4",
      type:"Website",status:"Live",devPct:null,
      desc:"Landing page for a bar-restaurant on the Costa Daurada. Menu showcase, location and contact information for a hospitality client.",
      tags:["WordPress","Web Design","CSS","Hospitality"],
      features:["Menu and food showcase","Location and contact section","Image gallery","Reservation info","Mobile-first design"],
      imgs:[{label:"tirambarcostadaurada.com",src:gh("web/tirambarcosta/01-thumbnail.png"),bg:"radial-gradient(ellipse at 50% 40%,#041610,#020c08)",caption:"Landing page for a bar-restaurant on the Costa Daurada. Menu showcase, gallery, contact information and location for a hospitality client. Live and in use by the client, serving as the main digital presence for the restaurant."}],cta:"Visit Website",ctaHref:"https://tirambarcostadaurada.com"},
  ]},
];

function lightenHex(hex,amt){
  const n=parseInt(hex.slice(1),16);let r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  r=Math.round(r+(255-r)*amt);g=Math.round(g+(255-g)*amt);b=Math.round(b+(255-b)*amt);
  return "#"+[r,g,b].map(v=>v.toString(16).padStart(2,"0")).join("");
}
PLANETS.forEach(p=>p.moons.forEach(m=>{m.hex=lightenHex(p.hex,.25);}));
const ALL_ITEMS=[{id:"star",type:"star",label:"Jordi",icon:"⭐",hex:STAR.hex},...PLANETS.map(p=>({id:p.id,type:"planet",label:p.label,icon:p.icon,hex:p.hex})),...PLANETS.flatMap(p=>p.moons.map(m=>({id:m.id,type:"moon",label:m.label,icon:m.icon,hex:m.hex,planetId:p.id})))];

export const TK={
  fs:{xs:".6rem",sm:".72rem",base:".84rem",md:".95rem",lg:"1.15rem",xl:"1.5rem"},
  r:{sm:"8px",md:"12px",lg:"20px"},
  op:{faint:"14",soft:"28",mid:"55",strong:"88"},
  tx:{hi:"rgba(232,232,240,.92)",mid:"rgba(232,232,240,.66)",lo:"rgba(232,232,240,.42)"},
  mono:"'JetBrains Mono',monospace",
  sans:"'Space Grotesk',sans-serif",
};
export const CSS=`
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
/* Pages only ever scroll vertically: nothing may push the layout sideways on touch screens. */
html,body,#root{overflow-x:hidden;overflow-x:clip}
@keyframes progFill{from{width:0}to{}}
@keyframes modalIn{from{opacity:0;transform:scale(.93) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}
@keyframes modalOut{from{opacity:1;transform:scale(1) translateY(0)}to{opacity:0;transform:scale(.96) translateY(8px)}}
@keyframes revealL{from{opacity:0;transform:translateX(-46px)}to{opacity:1;transform:translateX(0)}}
@keyframes cardIn{from{opacity:0;transform:translateY(26px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes wordIn{from{opacity:0;transform:translateY(22px) rotateX(-35deg)}to{opacity:1;transform:translateY(0) rotateX(0)}}
@keyframes headIn{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:translateX(0)}}
@keyframes glowPulse{0%,100%{opacity:.35}50%{opacity:.85}}
@keyframes driftA{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-140px,-90px,0)}}
@keyframes driftB{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(110px,-70px,0)}}
@keyframes orbSpin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
@keyframes twinkle{0%,100%{opacity:.25}50%{opacity:.7}}
@keyframes secIn{from{opacity:0;transform:translateY(38px)}to{opacity:1;transform:translateY(0)}}
.bg-ring-a{animation:orbSpin 240s linear infinite}
.bg-ring-b{animation:orbSpin 330s linear infinite reverse}
.sec-rv{opacity:0}
.sec-rv.on{animation:secIn .8s cubic-bezier(.16,1,.3,1) both}
@media(prefers-reduced-motion:reduce){.sec-rv{opacity:1!important}.sec-rv.on{animation:none!important}}
.bg-orb{animation:orbSpin 220s linear infinite}
.bg-orb-2{animation:orbSpin 320s linear infinite reverse}
@media(prefers-reduced-motion:reduce){.bg-orb,.bg-orb-2{animation:none!important}}
.feat-grid{grid-template-columns:minmax(260px,.85fr) 1.15fr}
.feat-grid>*{min-width:0}
/* Scale static pages up on large, tall screens so content isn't lost in empty space. --bz lets 100vh sections compensate. */
@media(min-width:1800px) and (min-height:950px){.big-scale{zoom:1.15;--bz:1.15}}
@media(min-width:2200px) and (min-height:1150px){.big-scale{zoom:1.3;--bz:1.3}}
@media(min-width:2500px) and (min-height:1250px){.big-scale{zoom:1.4;--bz:1.4}}
@media(max-width:860px){.feat-grid{grid-template-columns:1fr!important}}
@media(max-width:860px){.feat-intro{text-align:center}.feat-intro>p{margin-left:auto!important;margin-right:auto!important}.feat-intro>div{justify-content:center}}
@media(max-width:700px){
  .hero-grid{grid-template-columns:1fr!important;justify-items:center}
  .hero-photo{max-width:220px;margin:0 auto!important}
  .hero-text{text-align:center}
  .hero-text p{margin-left:auto!important;margin-right:auto!important}
  .hero-text .hero-ctas{justify-content:center!important}
}
.qn-grid{grid-template-columns:repeat(3,1fr)}
@media(max-width:900px){.qn-grid{grid-template-columns:repeat(2,1fr)!important}}
@media(max-width:560px){.qn-grid{grid-template-columns:1fr!important}}
@media(max-width:560px){.about-info-grid{grid-template-columns:1fr!important}}
@media(max-width:640px){.hdr-nav-desktop{display:none!important}.hdr-burger{display:flex!important;align-items:center;justify-content:center}.status-bar-chrome,.planet-nav-chrome{display:none!important}}
@keyframes shimmer{0%{background-position:-180% 0}100%{background-position:180% 0}}
.qn-item{transition:scale .25s cubic-bezier(.2,.9,.3,1),transform .25s cubic-bezier(.2,.9,.3,1),border-color .2s ease,box-shadow .25s ease!important}
.qn-item:hover{scale:1.04}
.qn-item img{transition:transform .55s cubic-bezier(.2,.9,.3,1)}
.qn-item:hover img{transform:scale(1.07)}
.pf-btn{transition:transform .22s cubic-bezier(.2,.9,.3,1),filter .22s ease,box-shadow .22s ease!important}
.pf-btn:hover{transform:translateY(-2px)}
.pf-btn:active{transform:translateY(0) scale(.985)}
.hdr-link::after{content:"";position:absolute;left:.3rem;right:.3rem;bottom:.15rem;height:1.5px;background:#EDC32B;transform:scaleX(0);transform-origin:left;transition:transform .3s cubic-bezier(.2,.9,.3,1)}
.hdr-link:hover::after,.hdr-link:focus-visible::after{transform:scaleX(1)}
.hdr-link:hover{color:#fff!important}
.pill-a{transition:transform .24s cubic-bezier(.2,.9,.3,1),background .24s ease,border-color .24s ease,color .24s ease!important}
.pill-a:hover{transform:translateY(-2px)}
.word{display:inline-block;animation:wordIn .75s cubic-bezier(.16,1,.3,1) both}
.shine{background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:shimmer 4.5s ease-in-out infinite}
:focus-visible{outline:2px solid rgba(237,195,43,.85);outline-offset:3px;border-radius:4px}
@media(prefers-reduced-motion:reduce){.qn-item,.pf-btn,.pill-a,.word,.shine{animation:none!important;transition:none!important;transform:none!important;scale:none!important}}
@keyframes revealR{from{opacity:0;transform:translateX(46px)}to{opacity:1;transform:translateX(0)}}
@media(prefers-reduced-motion:reduce){.cs-reveal{animation:none!important;opacity:1!important;transform:none!important}}
@keyframes hintPanelIn{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
@keyframes hintPanelOut{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(24px)}}
@keyframes warpIn{0%{opacity:0;transform:scale(.4)}35%{opacity:1}100%{opacity:0;transform:scale(3)}}
@keyframes tipIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@keyframes cdPulse{0%,100%{opacity:1}50%{opacity:.5}}
@keyframes captionFade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
@keyframes introUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
@keyframes introIn{from{opacity:0}to{opacity:1}}
@keyframes introBlink{0%,100%{opacity:.14}50%{opacity:.44}}
@keyframes qnIn{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
.pf-btn:hover{filter:brightness(1.25)!important}
.pf-nav:hover{background:rgba(0,0,0,.85)!important}
.pf-tab:hover{border-color:rgba(255,255,255,.28)!important}
.qn-item:hover{background:rgba(255,255,255,.055)!important;border-color:var(--c,rgba(255,255,255,.22))!important;box-shadow:0 0 0 1px var(--c,transparent),0 0 26px color-mix(in srgb,var(--c,#fff) 45%,transparent)}
.qn-toggle:hover{filter:brightness(1.2)}
.swipe-row::-webkit-scrollbar{display:none}
.qn-scroll{scrollbar-width:thin;scrollbar-color:rgba(237,195,43,.35) transparent}
.qn-scroll::-webkit-scrollbar{width:6px}
.qn-scroll::-webkit-scrollbar-track{background:transparent}
.qn-scroll::-webkit-scrollbar-thumb{background:rgba(237,195,43,.28);border-radius:100px}
.qn-scroll::-webkit-scrollbar-thumb:hover{background:rgba(237,195,43,.5)}
`;

export const renderBold=t=>t?t.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((p,i)=>{if(p.startsWith('**')&&p.endsWith('**'))return(<strong key={i} style={{color:"rgba(232,232,240,.98)",fontWeight:600}}>{p.slice(2,-2)}</strong>);if(p.startsWith('`')&&p.endsWith('`'))return(<code key={i} style={{fontFamily:"'JetBrains Mono',monospace",fontSize:".88em",padding:".08em .4em",background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.16)",borderRadius:"4px",color:"rgba(140,230,240,.95)"}}>{p.slice(1,-1)}</code>);if(p.startsWith('*')&&p.endsWith('*'))return(<em key={i} style={{fontStyle:"italic",color:"rgba(232,232,240,.82)"}}>{p.slice(1,-1)}</em>);return p;}):null;
function Lb({t,c}){return <div style={{fontSize:".6rem",color:c,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".22em",marginBottom:".45rem"}}>{t}</div>;}
const HowItWorks=({text,c})=>{const t=useT();const[open,setOpen]=useState(false);if(!text)return null;return(<div style={{marginTop:".55rem"}}>
  <button onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:".35rem",padding:".28rem .6rem",fontSize:".62rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".08em",color:c,background:`${c}14`,border:`1px solid ${c}44`,borderRadius:"6px",cursor:"pointer",transition:"all .2s"}}>
    <span style={{display:"inline-block",transition:"transform .2s",transform:open?"rotate(90deg)":"none"}}>▸</span> {t("howItWorks").toUpperCase()}
  </button>
  {open&&<p style={{fontSize:".79rem",lineHeight:1.66,color:"rgba(232,232,240,.68)",whiteSpace:"pre-line",marginTop:".5rem",padding:".7rem .8rem",background:`${c}0a`,border:`1px solid ${c}22`,borderRadius:"8px",animation:"captionFade .18s ease"}}>{renderBold(text)}</p>}
</div>);};

function CategoryIntro({cat,c}){
  const[open,setOpen]=useState(false);
  return(<div style={{marginBottom:"1rem"}}>
    <Lb t={cat.label.toUpperCase()} c={c}/>
    {cat.lead&&<p style={{fontSize:".92rem",fontWeight:600,lineHeight:1.55,color:"rgba(255,255,255,.92)",marginBottom:".6rem"}}>{renderBold(cat.lead)}</p>}
    {cat.lead?(<>
      <button onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:".35rem",padding:".28rem .6rem",fontSize:".62rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".08em",color:c,background:`${c}14`,border:`1px solid ${c}44`,borderRadius:"6px",cursor:"pointer",transition:"all .2s"}}>
        <span style={{display:"inline-block",transition:"transform .2s",transform:open?"rotate(90deg)":"none"}}>▸</span> {open?"READ LESS":"READ MORE"}
      </button>
      {open&&<p style={{fontSize:".84rem",lineHeight:1.75,color:"rgba(232,232,240,.72)",whiteSpace:"pre-line",textAlign:"left",marginTop:".65rem",animation:"captionFade .18s ease"}}>{renderBold(cat.text)}</p>}
    </>):(
      <p style={{fontSize:".84rem",lineHeight:1.75,color:"rgba(232,232,240,.72)",whiteSpace:"pre-line",textAlign:"left"}}>{renderBold(cat.text)}</p>
    )}
  </div>);
}

function Countdown({targetDate,c}){
  const[rem,setRem]=useState({d:0,h:0,m:0,s:0});
  useEffect(()=>{const upd=()=>{const diff=new Date(targetDate)-new Date();if(diff<=0)return;setRem({d:Math.floor(diff/86400000),h:Math.floor(diff%86400000/3600000),m:Math.floor(diff%3600000/60000),s:Math.floor(diff%60000/1000)});};upd();const iv=setInterval(upd,1000);return()=>clearInterval(iv);},[targetDate]);
  return(<div style={{display:"flex",alignItems:"center",gap:".6rem",padding:".6rem .9rem",background:`${c}18`,border:`1px solid ${c}40`,borderRadius:"10px",marginBottom:".9rem"}}>
    <span style={{fontSize:".6rem",color:`${c}cc`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".12em",flexShrink:0}}>LAUNCH IN</span>
    <div style={{display:"flex",gap:".4rem"}}>{Object.entries(rem).map(([k,v])=>(<div key={k} style={{textAlign:"center",minWidth:"2.2rem"}}><div style={{fontSize:"1.05rem",fontFamily:"'JetBrains Mono',monospace",fontWeight:700,color:c,animation:"cdPulse 2s infinite"}}>{String(v).padStart(2,"0")}</div><div style={{fontSize:".5rem",color:`${c}88`,letterSpacing:".1em"}}>{k.toUpperCase()}</div></div>))}</div>
  </div>);
}

function MoonTooltip({moon,x,y}){
  if(!moon)return null;
  const thumb=moon.thumbnail||moon.imgs?.[0]?.src||moon.categories?.[0]?.imgs?.[0]?.src||moon.categories?.[0]?.subcategories?.[0]?.imgs?.[0]?.src||null;
  return(<div style={{position:"fixed",left:x+18,top:thumb?y-172:y-58,background:"rgba(7,7,17,.94)",backdropFilter:"blur(16px)",border:`1px solid ${moon.hex}44`,borderRadius:"10px",padding:".55rem .8rem",pointerEvents:"none",zIndex:150,fontFamily:"'Space Grotesk',sans-serif",minWidth:180,maxWidth:210,animation:"tipIn .15s ease"}}>
    {thumb&&<div style={{width:"100%",height:96,borderRadius:"7px",overflow:"hidden",marginBottom:".5rem",background:"rgba(255,255,255,.03)"}}><img src={thumb} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/></div>}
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

function Lightbox({imgs,idx,onIdx,onClose}){
  const cur=imgs[idx]||imgs[0];
  const[zoom,setZoom]=useState(1);
  const[pos,setPos]=useState({x:0,y:0});
  const dragRef=useRef(null);
  const pinchRef=useRef({dist:0,zoom:1});
  const wrapRef=useRef(null);
  useEffect(()=>{setZoom(1);setPos({x:0,y:0});},[idx]);
  const nav=dir=>{
    if(imgs.length<2)return;
    let i=idx;
    for(let k=0;k<imgs.length;k++){i=(i+dir+imgs.length)%imgs.length;if(imgs[i]?.src){onIdx(i);return;}}
  };
  useEffect(()=>{
    const onKey=e=>{
      if(e.key==="Escape")onClose();
      else if(e.key==="ArrowRight")nav(1);
      else if(e.key==="ArrowLeft")nav(-1);
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  });
  useEffect(()=>{
    const el=wrapRef.current;if(!el)return;
    const onWheel=e=>{e.preventDefault();setZoom(z=>{const nz=Math.max(1,Math.min(5,z-e.deltaY*.0016));if(nz<=1)setPos({x:0,y:0});return nz;});};
    el.addEventListener("wheel",onWheel,{passive:false});
    return()=>el.removeEventListener("wheel",onWheel);
  },[]);
  const startDrag=(x,y)=>{if(zoom>1)dragRef.current={x:x-pos.x,y:y-pos.y};};
  const moveDrag=(x,y)=>{if(dragRef.current)setPos({x:x-dragRef.current.x,y:y-dragRef.current.y});};
  const endDrag=()=>{dragRef.current=null;};
  const dist2=ts=>Math.hypot(ts[0].clientX-ts[1].clientX,ts[0].clientY-ts[1].clientY);
  const onTouchStart=e=>{
    if(e.touches.length===2)pinchRef.current={dist:dist2(e.touches),zoom};
    else if(e.touches.length===1)startDrag(e.touches[0].clientX,e.touches[0].clientY);
  };
  const onTouchMove=e=>{
    if(e.touches.length===2){e.preventDefault();const d=dist2(e.touches);const nz=Math.max(1,Math.min(5,pinchRef.current.zoom*(d/pinchRef.current.dist)));setZoom(nz);if(nz<=1)setPos({x:0,y:0});}
    else if(e.touches.length===1&&dragRef.current){e.preventDefault();moveDrag(e.touches[0].clientX,e.touches[0].clientY);}
  };
  return(
    <div ref={wrapRef} onClick={e=>{if(e.target===e.currentTarget&&zoom<=1)onClose();}}
      onMouseDown={e=>startDrag(e.clientX,e.clientY)} onMouseMove={e=>moveDrag(e.clientX,e.clientY)} onMouseUp={endDrag} onMouseLeave={endDrag}
      onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={endDrag}
      style={{position:"fixed",inset:0,background:"rgba(4,4,10,.96)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",cursor:zoom>1?"grab":"zoom-out",touchAction:"none"}}>
      <img src={cur.src} alt={cur.label||""} draggable={false} style={{maxWidth:"92vw",maxHeight:"92vh",width:"auto",height:"auto",objectFit:"contain",transform:`scale(${zoom}) translate(${pos.x/zoom}px,${pos.y/zoom}px)`,transition:dragRef.current?"none":"transform .12s ease-out",userSelect:"none",cursor:"inherit"}}/>
      {imgs.length>1&&<>
        <button onClick={e=>{e.stopPropagation();nav(-1);}} style={{position:"fixed",left:"1.2rem",top:"50%",transform:"translateY(-50%)",background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.25)",color:"#fff",width:44,height:44,borderRadius:"50%",fontSize:"1.4rem",cursor:"pointer",zIndex:1001,display:"flex",alignItems:"center",justifyContent:"center"}}>‹</button>
        <button onClick={e=>{e.stopPropagation();nav(1);}} style={{position:"fixed",right:"1.2rem",top:"50%",transform:"translateY(-50%)",background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.25)",color:"#fff",width:44,height:44,borderRadius:"50%",fontSize:"1.4rem",cursor:"pointer",zIndex:1001,display:"flex",alignItems:"center",justifyContent:"center"}}>›</button>
      </>}
      <button onClick={onClose} style={{position:"fixed",top:"1.2rem",right:"1.2rem",background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.25)",color:"#fff",width:38,height:38,borderRadius:"50%",fontSize:"1.15rem",cursor:"pointer",zIndex:1001}}>✕</button>
      <div style={{position:"fixed",bottom:"1.2rem",left:"50%",transform:"translateX(-50%)",fontSize:".62rem",fontFamily:"'JetBrains Mono',monospace",color:"rgba(255,255,255,.4)",letterSpacing:".08em",whiteSpace:"nowrap"}}>{imgs.length>1?`${idx+1}/${imgs.length} · `:""}SCROLL OR PINCH TO ZOOM · DRAG TO PAN · ESC TO CLOSE</div>
    </div>
  );
}

function Gallery({imgs,videoId,c,idx,onIdx,maxH}){
  if(!imgs?.length)return null;
  const[failed,setFailed]=useState(()=>new Set());
  const wrapRef=useRef(null);
  const lockRef=useRef(false);
  useEffect(()=>{
    const el=wrapRef.current;if(!el||imgs.length<2)return;
    const onWheel=e=>{
      e.preventDefault();e.stopPropagation();
      if(lockRef.current)return;
      lockRef.current=true;setTimeout(()=>{lockRef.current=false;},380);
      if(e.deltaY>0)onIdx(i=>(i+1)%imgs.length);else if(e.deltaY<0)onIdx(i=>(i-1+imgs.length)%imgs.length);
    };
    el.addEventListener("wheel",onWheel,{passive:false});
    return()=>el.removeEventListener("wheel",onWheel);
  },[imgs.length,onIdx]);
  const cur=imgs[idx]||imgs[0];
  const activeVid=cur.videoId??videoId;
  const showImg=cur.src&&!failed.has(cur.src);
  const mh=maxH||"44vh";
  const[lbOpen,setLbOpen]=useState(false);
  const nb=(dir,fn)=>(<button className="pf-nav" onClick={fn} style={{position:"absolute",[dir]:8,top:"50%",transform:"translateY(-50%)",background:"rgba(0,0,0,.6)",border:`1px solid ${c}44`,color:c,width:26,height:26,borderRadius:"50%",cursor:"pointer",fontSize:"1rem",display:"flex",alignItems:"center",justifyContent:"center",transition:"background .2s",zIndex:2}}>{dir==="left"?"‹":"›"}</button>);
  return(<div style={{marginBottom:".75rem"}}>
    <div ref={wrapRef} style={{position:"relative",width:"100%",borderRadius:"10px",overflow:"hidden",aspectRatio:"16/9",maxHeight:mh,border:`1px solid ${c}28`}}>
      {activeVid?<iframe src={`https://www.youtube.com/embed/${activeVid}?autoplay=1&mute=1`} title={cur.label||"video"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen style={{width:"100%",height:"100%",border:"none",display:"block"}}/>
        :showImg?<div onClick={()=>setLbOpen(true)} style={{width:"100%",height:"100%",background:cur.bg||"rgba(10,10,18,.65)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"zoom-in"}}><img src={cur.src} alt={cur.label||""} onError={()=>setFailed(s=>new Set(s).add(cur.src))} style={{width:"100%",height:"100%",objectFit:"contain"}}/></div>
        :cur.textPlaceholder?<div style={{width:"100%",height:"100%",background:"rgba(255,255,255,.02)",border:`1px dashed ${c}22`,display:"flex",alignItems:"center",justifyContent:"center",padding:"1.5rem",boxSizing:"border-box",overflowY:"auto"}}>
          <p style={{fontSize:".72rem",lineHeight:1.7,color:`${c}77`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".02em",whiteSpace:"pre-line",textAlign:"center",margin:0}}>{cur.caption}</p>
        </div>
        :<div style={{width:"100%",height:"100%",background:cur.bg||"rgba(255,255,255,.02)",position:"relative",overflow:"hidden"}}>
          <div style={{position:"absolute",inset:0,backgroundImage:`radial-gradient(circle,${c}07 1px,transparent 1px)`,backgroundSize:"22px 22px"}}/>
          <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at center,transparent 30%,rgba(0,0,0,.55) 100%)"}}/>
          {[["top","left"],["top","right"],["bottom","left"],["bottom","right"]].map(([v,h])=>(<div key={v+h} style={{position:"absolute",[v]:8,[h]:8,width:14,height:14,borderTop:v==="top"?`1.5px solid ${c}55`:"none",borderBottom:v==="bottom"?`1.5px solid ${c}55`:"none",borderLeft:h==="left"?`1.5px solid ${c}55`:"none",borderRight:h==="right"?`1.5px solid ${c}55`:"none"}}/>))}
          <div style={{position:"absolute",bottom:7,left:10,fontSize:".58rem",color:`${c}88`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".12em"}}>{(cur.label||"PLACEHOLDER").toUpperCase()}</div>
        </div>}
      {showImg&&!activeVid&&<button onClick={()=>setLbOpen(true)} style={{position:"absolute",top:8,right:8,background:"rgba(0,0,0,.6)",border:`1px solid ${c}44`,color:c,width:26,height:26,borderRadius:"50%",cursor:"pointer",fontSize:".85rem",display:"flex",alignItems:"center",justifyContent:"center",zIndex:2}}>⤢</button>}
      {imgs.length>1&&<>{nb("left",()=>onIdx(i=>(i-1+imgs.length)%imgs.length))}{nb("right",()=>onIdx(i=>(i+1)%imgs.length))}</>}
      {imgs.length>1&&(<div style={{position:"absolute",bottom:8,right:10,display:"flex",gap:4,zIndex:2}}>{imgs.map((_,i)=><div key={i} onClick={()=>onIdx(i)} style={{width:i===idx?14:5,height:5,borderRadius:"100px",background:i===idx?c:`${c}44`,cursor:"pointer",transition:"all .2s"}}/>)}</div>)}
    </div>
    {lbOpen&&showImg&&<Lightbox imgs={imgs} idx={idx} onIdx={onIdx} onClose={()=>setLbOpen(false)}/>}
  </div>);
}

function CoverGallery({imgs,videoId,c,idx,onIdx,big}){
  if(!imgs?.length)return null;
  const n=imgs.length;
  const[failed,setFailed]=useState(()=>new Set());
  const[lbOpen,setLbOpen]=useState(false);
  const reduce=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const go=d=>onIdx(i=>(i+d+n)%n);
  const cardW=big?"clamp(300px,54vw,640px)":"clamp(240px,44vw,480px)";
  const cur=imgs[idx]||imgs[0];
  return(<div style={{marginBottom:".75rem"}}>
    <div style={{position:"relative",height:big?"clamp(280px,46vh,420px)":"clamp(220px,38vh,340px)",display:"flex",alignItems:"center",justifyContent:"center",perspective:"1400px"}}>
      {imgs.map((im,i)=>{
        let off=i-idx;if(off>n/2)off-=n;if(off<-n/2)off+=n;
        const abs=Math.abs(off),center=off===0;
        const showImg=im.src&&!failed.has(im.src);
        const activeVid=center?(im.videoId??videoId):null;
        const style=reduce
          ?{opacity:center?1:0,pointerEvents:center?"auto":"none",transform:"none"}
          :{transform:`translateX(${off*CF.sideX}%) scale(${center?1:Math.pow(CF.sideScale,abs)}) rotateY(${-off*CF.sideRot}deg)`,
            opacity:center?1:abs===1?CF.sideOp:CF.farOp,
            zIndex:20-abs,
            pointerEvents:abs>1?"none":"auto",
            filter:center?"none":`blur(${abs*1.4}px)`};
        if(activeVid)style.transform="none"; // mobile Safari can render iframes blank inside 3D-transformed cards
        return(<div key={i} onClick={()=>center?(showImg&&setLbOpen(true)):onIdx(i)} style={{position:"absolute",width:cardW,aspectRatio:"16/9",borderRadius:"14px",overflow:"hidden",cursor:center?(showImg?"zoom-in":"default"):"pointer",background:im.bg||"rgba(10,10,18,.65)",border:`1px solid ${c}${center?"44":"28"}`,boxShadow:center?`0 30px 70px rgba(0,0,0,.7),0 0 40px ${c}1f`:"0 16px 40px rgba(0,0,0,.6)",transition:"transform .55s cubic-bezier(.2,.9,.3,1),opacity .45s ease,filter .45s ease,box-shadow .45s ease",...style}}>
          {activeVid?<iframe src={`https://www.youtube.com/embed/${activeVid}?autoplay=1&mute=1`} title={im.label||"video"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen style={{width:"100%",height:"100%",border:"none",display:"block"}}/>
          :showImg?<img src={im.src} alt={im.label||""} onError={()=>setFailed(s=>new Set(s).add(im.src))} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
          :im.textPlaceholder?<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",padding:"1.2rem",boxSizing:"border-box"}}><p style={{fontSize:".68rem",lineHeight:1.6,color:`${c}77`,fontFamily:TK.mono,whiteSpace:"pre-line",textAlign:"center",margin:0}}>{im.caption}</p></div>
          :<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:".6rem",color:`${c}66`,fontFamily:TK.mono,letterSpacing:".14em"}}>{(im.label||"IMAGE").toUpperCase()}</span></div>}
        </div>);
      })}
      {n>1&&<>
        <button onClick={()=>go(-1)} aria-label="Previous image" className="pf-btn" style={{position:"absolute",left:"1%",zIndex:30,width:38,height:38,borderRadius:"50%",background:"rgba(10,10,20,.8)",border:"1px solid rgba(255,255,255,.18)",color:"#e8e8f0",cursor:"pointer",fontSize:"1.2rem",display:"flex",alignItems:"center",justifyContent:"center"}}>‹</button>
        <button onClick={()=>go(1)} aria-label="Next image" className="pf-btn" style={{position:"absolute",right:"1%",zIndex:30,width:38,height:38,borderRadius:"50%",background:"rgba(10,10,20,.8)",border:"1px solid rgba(255,255,255,.18)",color:"#e8e8f0",cursor:"pointer",fontSize:"1.2rem",display:"flex",alignItems:"center",justifyContent:"center"}}>›</button>
      </>}
    </div>
    {n>1&&<div style={{display:"flex",gap:".45rem",justifyContent:"center",marginTop:"1rem"}}>
      {imgs.map((_,i)=><button key={i} onClick={()=>onIdx(i)} aria-label={`Go to image ${i+1}`} style={{width:i===idx?22:7,height:7,borderRadius:"100px",background:i===idx?c:"rgba(255,255,255,.22)",border:"none",cursor:"pointer",transition:"all .3s",padding:0}}/>)}
    </div>}
    {lbOpen&&cur.src&&<Lightbox imgs={imgs} idx={idx} onIdx={onIdx} onClose={()=>setLbOpen(false)}/>}
  </div>);
}

function Modal({c,onClose,children,width,backdropAlpha=.72,cardAlpha=.97}){
  return(<div onClick={onClose} style={{position:"fixed",inset:0,background:`rgba(0,0,8,${backdropAlpha})`,backdropFilter:"blur(8px)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:"clamp(1rem,3vw,2rem)"}}>
    <div onClick={e=>e.stopPropagation()} style={{width:width||"min(1400px,94vw)",maxHeight:"88vh",background:`rgba(7,7,17,${cardAlpha})`,backdropFilter:"blur(28px)",border:`1px solid ${c}30`,borderRadius:"20px",boxShadow:`0 0 80px ${c}18,0 30px 80px rgba(0,0,0,.7)`,overflowY:"auto",overflowX:"hidden",scrollbarWidth:"none",fontFamily:"'Space Grotesk',sans-serif",color:"#e8e8f0",animation:"modalIn .35s cubic-bezier(.16,1,.3,1)"}}>{children}</div>
  </div>);
}

const FORMSPREE_ID=import.meta.env.VITE_FORMSPREE_FORM_ID;

const DEVI=p=>`https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/${p}.svg`;
const SIMPLE=(slug,color)=>`https://cdn.simpleicons.org/${slug}/${color}`;
// inv: monochrome dark logos that need inverting on the dark background.
// mono: tools with no public logo, rendered as a lettered badge.
const TECH_GROUPS=[
  {label:"Technical Art & Games",items:[
    {n:"Unity",src:DEVI("unity/unity-original"),inv:true},
    {n:"C#",src:DEVI("csharp/csharp-original")},
    {n:"Shader Graph",mono:"SG",col:"#4fd8e8"},
    {n:"VFX Graph",mono:"VFX",col:"#c07ce8"},
    {n:"HDRP / URP",mono:"RP",col:"#8fb8ff"},
    {n:"Blender",src:DEVI("blender/blender-original")},
    {n:"Houdini",src:SIMPLE("houdini","FF4713")},
    {n:"Substance 3D Painter",src:"/icons/substance-painter.svg"},
    {n:"Photoshop",src:DEVI("photoshop/photoshop-plain")},
    {n:"Unreal Engine",src:DEVI("unrealengine/unrealengine-original"),inv:true},
    {n:"Godot",src:DEVI("godot/godot-original")},
  ]},
  {label:"Software, Data & AI",items:[
    {n:"Python",src:DEVI("python/python-original")},
    {n:"C++",src:DEVI("cplusplus/cplusplus-original")},
    {n:"FastAPI",src:DEVI("fastapi/fastapi-original")},
    {n:"PostgreSQL",src:DEVI("postgresql/postgresql-original")},
    {n:"ServiceNow",mono:"now",col:"#62d84e"},
    {n:"Claude API",src:SIMPLE("claude","D97757")},
    {n:"ComfyUI",src:"/icons/comfyui.svg"},
    {n:"Docker",src:DEVI("docker/docker-original")},
    {n:"Git",src:DEVI("git/git-original")},
    {n:"GitHub",src:DEVI("github/github-original"),inv:true},
  ]},
  {label:"Web",items:[
    {n:"TypeScript",src:DEVI("typescript/typescript-original")},
    {n:"JavaScript",src:DEVI("javascript/javascript-original")},
    {n:"React",src:DEVI("react/react-original")},
    {n:"Three.js",src:DEVI("threejs/threejs-original"),inv:true},
    {n:"HTML",src:DEVI("html5/html5-original")},
    {n:"CSS",src:DEVI("css3/css3-original")},
    {n:"PHP",src:DEVI("php/php-original")},
    {n:"WordPress",src:DEVI("wordpress/wordpress-plain"),inv:true},
  ]},
];
const EDUCATION=[
  {when:"2026 – Present",title:"Master's Degree in Real-Time Art and Visual Effects",org:"FH Salzburg (Salzburg University of Applied Sciences)",
   text:"Currently studying a master's focused on **real-time art** and **visual effects** for games and interactive media."},
  {when:"2020 – 2025",title:"Bachelor's Degree in Game Design and Development",org:"Universitat de Girona (UdG)",
   text:"A multidisciplinary degree spanning **programming**, **game design**, **3D art**, **level design** and **technical implementation**. Final Degree Project (*Hollow End*) awarded **High Honors**."},
];
const EXPERIENCE=[
  {when:"2024 – Present",title:"Technical Artist",org:"Self-employed",sub:"Hollow End · Photorealistic 3D exploration game · Unity HDRP · Steam release October 2026",
   points:[
    "**Art Pipelines & Workflows:** Designed a complete **real-time production pipeline** covering **140+ production-ready assets**, with modular workflows, naming conventions, export processes and in-engine implementation built for scalable content creation.",
    "**Shaders & Materials:** Developed **4 custom Shader Graph systems** and **PBR materials** for interactive effects, stained glass, retro screens, outlines and environmental storytelling, reusable across the project at minimal rendering cost.",
    "**Performance Optimization & Profiling:** Reduced material count by **43%** using **14 texture atlases** and **9 trim sheets**, and optimized **500+ lights** through **occlusion culling**, **Light Probes**, **LODs**, batching and **GPU/CPU profiling**.",
    "**Tools & Workflow Automation:** Built **custom editor tools** and modular systems that automate repetitive tasks and standardize asset organization across the whole development pipeline.",
   ]},
  {when:"2024 – 2026",title:"Software Engineer",org:"TeamNow",
   points:[
    "**Business Requirements to Software:** Worked directly with business users to understand their processes, then designed and built a **ServiceNow** application from the ground up for **AEMET**, covering **ITSM**/**CMDB** workflows, asset proposal, Configuration Item creation and custom forms.",
    "**Automation & API Integration:** Developed client scripts, business rules and **REST API**-based integrations between **ServiceNow** instances and external systems, automating manual processes and translating complex stakeholder requirements into working software.",
    "**Full Development Cycle in Agile Teams:** Took enterprise modules through analysis, design, build, testing and deployment for clients including **Banco Santander**, **La Caixa**, **Europastry** and **Sorigué**, maintaining reliable relational configuration data across **CMDB**, **ITSM**, **CSM** and **ITOM**.",
    "**Database Administration:** Administered and maintained the **relational databases** behind client ServiceNow instances, managing **CMDB** tables and relationships, data imports and clean-ups to keep configuration data accurate and consistent across environments.",
   ]},
  {when:"2023 – 2025",title:"Web Developer",org:"Freelance",
   points:[
    "**End-to-End Web Delivery:** Built and deployed **3** full production websites, handling development, **deployment** and client requirements end to end: tirambarcostadaurada.com, btt-valls.com and edujuguetes.com.",
   ]},
];
const WORKFLOW=[
  {icon:"image",t:"Reference first",d:"I collect references and pin down the constraints before building anything. For Hollow End that meant 300+ photos across Berlin's U-Bahn stations."},
  {icon:"gauge",t:"Set a budget",d:"I define performance budgets for materials, draw calls and lights up front, so art decisions are made inside them instead of fixed afterwards."},
  {icon:"blocks",t:"Build modular",d:"Modular kits, trim sheets and shared atlases keep assets reusable, consistent and cheap, and make large environments fast to assemble."},
  {icon:"activity",t:"Profile & iterate",d:"I profile on GPU and CPU, fix the biggest cost first, and iterate. Optimisation is part of the pipeline, not a final pass."},
];
const ICONS={
  user:<><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></>,
  pin:<><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></>,
  langs:<><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></>,
  sparkles:<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>,
  cap:<><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></>,
  briefcase:<><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></>,
  image:<><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></>,
  gauge:<><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></>,
  blocks:<><rect width="7" height="7" x="14" y="3" rx="1"/><path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3"/></>,
  activity:<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>,
};
function Ico({n,c,s=20}){return(<svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[n]}</svg>);}
function IcoBox({n,c}){return(<div style={{width:38,height:38,flexShrink:0,borderRadius:10,background:`${c}14`,border:`1px solid ${c}30`,display:"flex",alignItems:"center",justifyContent:"center"}}><Ico n={n} c={c}/></div>);}
const aboutCard={background:"linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.015))",border:"1px solid rgba(255,255,255,.09)",borderRadius:16,padding:"1.3rem 1.4rem"};
function AboutHeading({t,sub=null}){return(<div style={{marginBottom:"1.4rem"}}>
  <h3 style={{fontSize:"clamp(1.3rem,2.6vw,1.75rem)",fontWeight:700,color:"#f0f0f6",margin:0}}>{t}</h3>
  {sub&&<p style={{fontSize:".92rem",lineHeight:1.6,color:"rgba(232,232,240,.6)",margin:".55rem 0 0",maxWidth:640}}>{sub}</p>}
</div>);}
export function TechGrid(){
  return(<div style={{display:"flex",flexDirection:"column",gap:"1.4rem"}}>
    {TECH_GROUPS.map(g=>(<div key={g.label}>
      <div style={{fontSize:".62rem",color:"rgba(232,232,240,.45)",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".2em",marginBottom:".7rem",textAlign:"center"}}>{g.label.toUpperCase()}</div>
      <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:".7rem"}}>
        {g.items.map(it=>(<div key={it.n} className="pf-tech" title={it.n} style={{width:"clamp(68px,6vw,80px)",boxSizing:"border-box",background:"rgba(255,255,255,.03)",border:"1px solid rgba(255,255,255,.08)",borderRadius:14,padding:"1rem .4rem .8rem",display:"flex",flexDirection:"column",alignItems:"center",gap:".6rem",textAlign:"center"}}>
          {it.src
            ?<img src={it.src} alt="" loading="lazy" width={40} height={40} style={{width:40,height:40,objectFit:"contain",filter:it.inv?"invert(1) brightness(1.6)":"none"}}/>
            :<div style={{width:40,height:40,borderRadius:9,background:`${it.col}1c`,border:`1.5px solid ${it.col}88`,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:it.mono.length>2?".7rem":".95rem",color:it.col}}>{it.mono}</div>}
          <span style={{fontSize:".72rem",lineHeight:1.3,color:"rgba(232,232,240,.78)"}}>{it.n}</span>
        </div>))}
      </div>
    </div>))}
  </div>);
}
function TimelineCol({icon,label,items,c}){
  return(<div>
    <div style={{display:"flex",alignItems:"center",gap:".7rem",marginBottom:"1.1rem"}}><Ico n={icon} c={c}/><span style={{fontSize:".74rem",color:c,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".26em"}}>{label}</span></div>
    <div style={{position:"relative",paddingLeft:"1.4rem"}}>
      <div style={{position:"absolute",left:4,top:6,bottom:6,width:1.5,background:`linear-gradient(180deg,${c}88,${c}18)`}}/>
      {items.map((it,i)=>(<div key={i} style={{position:"relative",marginBottom:i<items.length-1?"1.1rem":0}}>
        <div style={{position:"absolute",left:"-1.4rem",top:"1.35rem",width:10,height:10,borderRadius:"50%",background:c,boxShadow:`0 0 10px ${c}`}}/>
        <div style={aboutCard}>
          <div style={{display:"flex",alignItems:"center",gap:".45rem",fontSize:".66rem",color:"rgba(232,232,240,.6)",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".16em",marginBottom:".55rem"}}><Ico n={icon} c="rgba(232,232,240,.6)" s={13}/>{it.when.toUpperCase()}</div>
          <div style={{fontSize:"1.02rem",fontWeight:700,color:"#f0f0f6",lineHeight:1.35}}>{it.title}</div>
          <div style={{fontSize:".76rem",color:c,marginTop:".25rem"}}>{it.org}</div>
          {it.sub&&<div style={{fontSize:".74rem",fontStyle:"italic",color:"rgba(232,232,240,.5)",marginTop:".3rem",lineHeight:1.5}}>{it.sub}</div>}
          {it.text&&<p style={{fontSize:".82rem",lineHeight:1.7,color:"rgba(232,232,240,.68)",margin:".75rem 0 0"}}>{renderBold(it.text)}</p>}
          {it.points&&<ul style={{margin:".75rem 0 0",paddingLeft:"1.05rem",display:"flex",flexDirection:"column",gap:".5rem"}}>
            {it.points.map((p,j)=><li key={j} style={{fontSize:".8rem",lineHeight:1.65,color:"rgba(232,232,240,.68)"}}>{renderBold(p)}</li>)}
          </ul>}
        </div>
      </div>))}
    </div>
  </div>);
}
export function ExperienceGrid({c}){
  return(<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,360px),1fr))",gap:"2rem",alignItems:"start"}}>
    <TimelineCol icon="cap" label="EDUCATION" items={EDUCATION} c={c}/>
    <TimelineCol icon="briefcase" label="PROFESSIONAL EXPERIENCE" items={EXPERIENCE} c={c}/>
  </div>);
}
export function AboutTab({c,onContact}){
  const[bioX,setBioX]=useState(false);
  const cv=`https://raw.githubusercontent.com/${GH_USER}/${GH_REPO}/${GH_BRANCH}/src/JordiAltisen_CV.pdf`;
  const now=new Date(),age=now.getFullYear()-2001-((now.getMonth()<9||(now.getMonth()===9&&now.getDate()<17))?1:0);
  const info=[
    {icon:"user",t:"Jordi Altisèn Cortijo",d:`${age} years old · born 17 October 2001`},
    {icon:"pin",t:"Salzburg, Austria",d:"Originally from Barcelona"},
    {icon:"langs",t:"Languages",d:STAR.langs.map(({l,lv})=>lv?`${l} ${lv}`:l).join(" · ")},
    {icon:"sparkles",t:"Currently",d:"Master’s in Real-Time Art & VFX at FH Salzburg"},
  ];
  const sec={marginTop:"3.2rem"};
  return(<div style={{padding:"0 clamp(1rem,3vw,2.5rem) 2.5rem"}}>
    <div style={{display:"flex",flexWrap:"wrap-reverse",alignItems:"center",gap:"2rem"}}>
      <div style={{flex:"1 1 360px"}}>
        <h2 style={{fontSize:"clamp(1.9rem,4.6vw,3.2rem)",fontWeight:700,lineHeight:1.08,margin:0,color:"#f4f4f8",letterSpacing:"-.01em"}}>Where <span style={{color:c}}>art</span> meets <span style={{color:c}}>engineering</span></h2>
        <p style={{fontSize:"clamp(.92rem,1.4vw,1.05rem)",lineHeight:1.65,color:"rgba(232,232,240,.68)",margin:"1.1rem 0 1.5rem",maxWidth:600}}>A bit of context on who I am, where I come from and how I work, inside and outside the engine.</p>
        <div style={{display:"flex",flexWrap:"wrap",gap:".7rem"}}>
          <a href={cv} download="JordiAltisen_CV.pdf" target="_blank" rel="noopener noreferrer" className="pf-btn" style={{padding:".75rem 1.5rem",background:c,borderRadius:"100px",color:"#0a0a12",textDecoration:"none",fontSize:".85rem",fontWeight:700,boxShadow:`0 0 30px ${c}33`}}>Download CV</a>
          <button onClick={onContact} className="pf-btn" style={{padding:".75rem 1.5rem",background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.2)",borderRadius:"100px",color:"#e8e8f0",cursor:"pointer",fontSize:".85rem",fontWeight:600,fontFamily:"inherit"}}>Contact me</button>
        </div>
      </div>
      <div style={{flex:"0 1 280px",maxWidth:"min(280px,72vw)",width:"100%",margin:"0 auto",aspectRatio:"1/1",borderRadius:20,overflow:"hidden",border:`1px solid ${c}44`,boxShadow:`0 20px 60px rgba(0,0,0,.6),0 0 40px ${c}18`,background:`radial-gradient(ellipse at 50% 30%,${c}12,#0a0a12)`}}>
        <img src={gh("profile_picture.png")} alt="Jordi Altisèn" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} onError={e=>{e.currentTarget.style.display="none";}}/>
      </div>
    </div>

    <div className="about-info-grid" style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:"1rem",marginTop:"2.2rem"}}>
      {info.map(it=>(<div key={it.t} style={aboutCard}>
        <div style={{display:"flex",alignItems:"center",gap:".8rem",marginBottom:".7rem"}}><IcoBox n={it.icon} c={c}/><span style={{fontSize:"1.05rem",fontWeight:700,color:"#f0f0f6"}}>{it.t}</span></div>
        <p style={{fontSize:".85rem",lineHeight:1.65,color:"rgba(232,232,240,.66)",margin:0}}>{it.d}</p>
      </div>))}
    </div>

    <div style={sec}>
      <AboutHeading t="Technologies & tools" sub="A quick look at the engines, languages and tools I work with day to day."/>
      <TechGrid/>
    </div>

    <div style={sec}>
      <AboutHeading t="Education & experience" sub="From game development to enterprise software: the path that shaped how I build."/>
      <ExperienceGrid c={c}/>
    </div>

    <div style={sec}>
      <AboutHeading t="Beyond the engine"/>
      <p style={{fontSize:".92rem",lineHeight:1.8,color:"rgba(232,232,240,.72)",whiteSpace:"pre-line",margin:0,maxWidth:860}}>{renderBold(bioX?STAR.bioExtended:STAR.bio)}</p>
      <button onClick={()=>setBioX(b=>!b)} style={{background:"none",border:"none",color:`${c}aa`,fontSize:".7rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".1em",cursor:"pointer",marginTop:".8rem",padding:0}}>{bioX?"↑ Read less":"↓ Read more"}</button>
    </div>

    <div style={sec}>
      <AboutHeading t="How I think & work" sub="My way of planning, building and optimising."/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,230px),1fr))",gap:"1rem"}}>
        {WORKFLOW.map(w=>(<div key={w.t} style={aboutCard}>
          <div style={{display:"flex",alignItems:"center",gap:".8rem",marginBottom:".7rem"}}><IcoBox n={w.icon} c={c}/><span style={{fontSize:"1rem",fontWeight:700,color:"#f0f0f6"}}>{w.t}</span></div>
          <p style={{fontSize:".83rem",lineHeight:1.65,color:"rgba(232,232,240,.64)",margin:0}}>{w.d}</p>
        </div>))}
      </div>
    </div>
  </div>);
}

export function StarPanel({onClose,initialTab,standalone}){
  const[tab,setTab]=useState(initialTab||"about");const[msg,setMsg]=useState({n:"",e:"",t:""});
  const[sendState,setSendState]=useState("idle");
  const sendMessage=async()=>{
    if(!msg.n.trim()||!msg.e.trim()||!msg.t.trim()){setSendState("invalid");return;}
    if(!FORMSPREE_ID){setSendState("unconfigured");return;}
    setSendState("sending");
    try{
      const res=await fetch(`https://formspree.io/f/${FORMSPREE_ID}`,{
        method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({name:msg.n,email:msg.e,message:msg.t}),
      });
      if(!res.ok)throw new Error(String(res.status));
      setSendState("sent");setMsg({n:"",e:"",t:""});
    }catch{setSendState("error");}
  };
  const c=STAR.hex;
  const inp=(ex={})=>({display:"block",width:"100%",padding:".55rem .7rem",marginBottom:".45rem",background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:"8px",color:"#e8e8f0",fontSize:".83rem",outline:"none",fontFamily:"'Space Grotesk',sans-serif",...ex});
  const L=({t})=><div style={{fontSize:".6rem",color:c,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".22em",marginBottom:".5rem"}}>{t}</div>;
  return(<Modal c={c} onClose={onClose} backdropAlpha={standalone?.18:.72} cardAlpha={standalone?.22:.97}>
    <div style={{padding:"1.75rem 1.75rem 0"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1rem"}}>
        <div style={{display:"flex",alignItems:"center",gap:"1rem"}}>
          <div style={{width:50,height:50,borderRadius:"50%",background:`${c}22`,border:`2px solid ${c}66`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:"1.2rem",color:c,fontFamily:"'JetBrains Mono',monospace",flexShrink:0}}>JA</div>
          <div><div style={{fontWeight:700,fontSize:"1.2rem",letterSpacing:".05em"}}>Jordi Altisèn</div><div style={{fontSize:".72rem",color:`${c}99`,marginTop:".1rem"}}>Barcelona · Game Dev · Technical Artist</div></div>
        </div>
        <button onClick={onClose} style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.14)",color:"#e8e8f0",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:"1.1rem",display:"flex",alignItems:"center",justifyContent:"center"}}>x</button>
      </div>
      <div style={{display:"flex",gap:".4rem",marginBottom:"1rem"}}>{["about","contact"].map(t=><button key={t} className="pf-tab" onClick={()=>setTab(t)} style={{padding:".32rem .8rem",background:tab===t?`${c}22`:"transparent",border:`1px solid ${tab===t?c+"66":"rgba(255,255,255,.1)"}`,borderRadius:"6px",color:tab===t?c:"rgba(232,232,240,.4)",cursor:"pointer",fontSize:".72rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".1em",transition:"all .2s"}}>{t.toUpperCase()}</button>)}</div>
      <div style={{height:1,background:`linear-gradient(90deg,${c}55,transparent)`,marginBottom:"1.25rem"}}/>
    </div>
    {tab==="about"&&<AboutTab c={c} onContact={()=>setTab("contact")}/>}
    {tab==="contact"&&(<div style={{padding:"0 1.75rem 1.75rem",maxWidth:520,margin:"0 auto"}}><input style={inp()} placeholder="Your name" value={msg.n} onChange={e=>setMsg(m=>({...m,n:e.target.value}))}/><input style={inp()} placeholder="your@email.com" value={msg.e} onChange={e=>setMsg(m=>({...m,e:e.target.value}))}/><textarea style={inp({resize:"vertical",marginBottom:"1rem"})} rows={5} placeholder="Your message" value={msg.t} onChange={e=>setMsg(m=>({...m,t:e.target.value}))}/>
      {sendState==="sent"&&<div style={{fontSize:".78rem",color:"#6ee78a",marginBottom:".7rem"}}>Message sent, thanks — I'll get back to you soon.</div>}
      {sendState==="error"&&<div style={{fontSize:".78rem",color:"#f0806b",marginBottom:".7rem"}}>Something went wrong sending this. Try again, or email me directly.</div>}
      {sendState==="invalid"&&<div style={{fontSize:".78rem",color:"#f0806b",marginBottom:".7rem"}}>Fill in name, email and message first.</div>}
      {sendState==="unconfigured"&&<div style={{fontSize:".78rem",color:"#f0806b",marginBottom:".7rem"}}>Contact form isn't wired up yet — email me directly via the links below.</div>}
      <button className="pf-btn" onClick={sendMessage} disabled={sendState==="sending"} style={{width:"100%",padding:".72rem",background:`${c}22`,border:`1px solid ${c}66`,borderRadius:"10px",color:c,cursor:sendState==="sending"?"default":"pointer",opacity:sendState==="sending"?.6:1,fontSize:".87rem",fontWeight:600,marginBottom:"1.25rem",transition:"filter .2s"}}>{sendState==="sending"?"Sending…":"Send Message"}</button>
      <div style={{display:"flex",gap:".5rem",justifyContent:"center"}}>{[{l:"GitHub",href:"https://github.com/CompCube"},{l:"LinkedIn",href:"https://www.linkedin.com/in/jordialtisencortijo/"},{l:"Itch.io",href:"https://jalcogames.itch.io/"}].map(({l,href})=><a key={l} href={href} target="_blank" rel="noopener noreferrer" style={{padding:".38rem .9rem",background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.11)",borderRadius:"8px",color:"rgba(232,232,240,.6)",textDecoration:"none",fontSize:".78rem",fontFamily:"'JetBrains Mono',monospace"}}>{l}</a>)}</div></div>)}
  </Modal>);
}

export function CaseStudy({project,onClose}){
  const pC=project.hex;
  const heroVid=project.videoId??(project.imgs?.length?null:project.categories?.[0]?.videoId);
  const cats=(project.categories||[]).filter(c=>!c.isOverview&&!(heroVid&&c.videoId===heroVid));
  const ordered=[...cats.filter(c=>c.id!=="results"),...cats.filter(c=>c.id==="results")];
  const[activeId,setActiveId]=useState("overview");
  const[ovIdx,setOvIdx]=useState(0);
  const secRefs=useRef({});
  const scrollRef=useRef(null);
  const reduce=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const dlgRef=useDialog(onClose);
  const parentCat=PLANETS.find(p=>p.moons.some(m=>m.id===project.id))?.id;
  const ovImgs=(project.imgs?.length?project.imgs:null)||project.categories?.[0]?.subcategories?.[0]?.imgs||project.categories?.[0]?.imgs||[];
  const inOverview=activeId==="overview";
  useEffect(()=>{
    const root=scrollRef.current;if(!root)return;
    const io=new IntersectionObserver(es=>{
      const vis=es.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
      if(vis[0])setActiveId(vis[0].target.dataset.secid);
    },{root,rootMargin:"-30% 0px -60% 0px",threshold:0});
    Object.values(secRefs.current).forEach(el=>el&&io.observe(el));
    return()=>io.disconnect();
  },[project.id]);
  const[prog,setProg]=useState(0);
  useEffect(()=>{
    const el=scrollRef.current;if(!el)return;
    const on=()=>{const max=el.scrollHeight-el.clientHeight;setProg(max>0?Math.min(1,el.scrollTop/max):0);};
    on();el.addEventListener("scroll",on,{passive:true});
    return()=>el.removeEventListener("scroll",on);
  },[]);
  const jumpTimer=useRef(null);
  const jump=id=>{
    const root=scrollRef.current,el=secRefs.current[id];
    if(!root||!el)return;
    if(jumpTimer.current){clearInterval(jumpTimer.current);jumpTimer.current=null;}
    const targetTop=()=>root.scrollTop+el.getBoundingClientRect().top-root.getBoundingClientRect().top-8;
    if(reduce){root.scrollTop=targetTop();return;}
    root.scrollTo({top:targetTop(),behavior:"smooth"});
    // el layout encara pot creixer mentre carreguen imatges: recalibrem fins que s'estabilitzi
    let ticks=0,settled=0;
    jumpTimer.current=setInterval(()=>{
      ticks++;
      const want=targetTop(),diff=Math.abs(root.scrollTop-want);
      if(diff<3){if(++settled>=3){clearInterval(jumpTimer.current);jumpTimer.current=null;}return;}
      settled=0;
      if(ticks>6)root.scrollTo({top:want,behavior:"smooth"});
      if(ticks>28){root.scrollTop=want;clearInterval(jumpTimer.current);jumpTimer.current=null;}
    },120);
  };
  useEffect(()=>()=>{if(jumpTimer.current)clearInterval(jumpTimer.current);},[]);
  const[copied,setCopied]=useState(false);
  const copyLink=()=>{const url=`${window.location.origin}/work/${project.id}`;
    const done=()=>{setCopied(true);setTimeout(()=>setCopied(false),1800);};
    if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(done,()=>window.prompt("Copy this link",url));
    else window.prompt("Copy this link",url);};
  return(<div ref={dlgRef} role="dialog" aria-modal="true" aria-label={project.label} tabIndex={-1} style={{position:"fixed",inset:0,zIndex:260,background:"rgba(5,5,13,.99)",fontFamily:TK.sans,display:"flex",flexDirection:"column",animation:"modalIn .4s cubic-bezier(.16,1,.3,1) both",outline:"none"}}>
    <div style={{flexShrink:0,background:"linear-gradient(180deg,rgba(5,5,13,.98),rgba(5,5,13,.9))",backdropFilter:"blur(16px)",borderBottom:"1px solid rgba(255,255,255,.07)"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"1rem",padding:"1rem clamp(1.2rem,4vw,3rem) .7rem",maxWidth:1500,margin:"0 auto",width:"100%",boxSizing:"border-box"}}>
        <div style={{minWidth:0}}>
          <div style={{fontSize:".6rem",color:pC,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".22em",marginBottom:".2rem"}}>{[project.type,project.status].filter(Boolean).join(" · ").toUpperCase()}</div>
          <div style={{fontSize:"1.3rem",fontWeight:700,color:"#e8e8f0",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{project.title||project.label}</div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:".5rem",flexShrink:0}}>
          <button onClick={copyLink} aria-live="polite" style={{background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.18)",color:copied?pC:"#e8e8f0",height:38,padding:"0 .9rem",borderRadius:"100px",cursor:"pointer",fontSize:".72rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".06em",whiteSpace:"nowrap",transition:"color .2s ease"}}>{copied?"Link copied":"Copy link"}</button>
          <button onClick={onClose} aria-label="Close" style={{background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.18)",color:"#e8e8f0",width:38,height:38,borderRadius:"50%",cursor:"pointer",fontSize:"1.1rem",flexShrink:0}}>✕</button>
        </div>
      </div>
      <div style={{height:2,background:"rgba(255,255,255,.06)"}}><div style={{height:"100%",width:"100%",transformOrigin:"left",transform:`scaleX(${prog})`,background:`linear-gradient(90deg,${pC}66,${pC})`,transition:"transform .1s linear"}}/></div>
      {ordered.length>0&&(<div className="qn-scroll" style={{display:"flex",gap:".45rem",overflowX:"auto",padding:inOverview?"0 clamp(1.2rem,4vw,3rem)":".9rem clamp(1.2rem,4vw,3rem)",maxWidth:1500,margin:"0 auto",width:"100%",boxSizing:"border-box",maxHeight:inOverview?0:76,opacity:inOverview?0:1,overflowY:"hidden",transition:"all .35s ease",pointerEvents:inOverview?"none":"auto"}}>
        {ordered.map(cat=>{
          const on=activeId===cat.id,ch=cat.hex||pC;
          return(<button key={cat.id} className="pill-a" onClick={()=>jump(cat.id)} style={{padding:".42rem .95rem",background:on?`${ch}22`:"rgba(255,255,255,.035)",border:`1px solid ${on?ch+"77":"rgba(255,255,255,.1)"}`,borderRadius:"100px",color:on?ch:"rgba(232,232,240,.55)",cursor:"pointer",fontSize:".72rem",fontWeight:600,fontFamily:TK.sans,whiteSpace:"nowrap",flexShrink:0,boxShadow:on?`0 0 18px ${ch}22`:"none"}}>{cat.label}</button>);
        })}
      </div>)}
    </div>
    <div ref={scrollRef} className="qn-scroll" style={{flex:1,overflowY:"auto",overflowX:"hidden",scrollBehavior:reduce?"auto":"smooth",background:"#0b0b16",position:"relative"}}>
      <div style={{position:"absolute",inset:0,pointerEvents:"none",opacity:.55,...patFor(parentCat,pC)}}/>
      <SpaceBg c={pC}/>
      <div style={{position:"absolute",inset:0,pointerEvents:"none",background:`radial-gradient(ellipse at 50% 0%,${pC}16,transparent 55%)`}}/>
      <div style={{position:"relative",zIndex:1,maxWidth:1100,margin:"0 auto",padding:"1.5rem clamp(1.2rem,4vw,3rem) 6rem"}}>
        <section data-secid="overview" ref={el=>{secRefs.current.overview=el;}} style={{scrollMarginTop:"1rem"}}>
          {ovImgs.length>0&&<CoverGallery imgs={ovImgs} videoId={heroVid} c={pC} idx={ovIdx} onIdx={setOvIdx} big/>}
          {(project.overview||project.desc)&&<p style={{fontSize:"clamp(.9rem,1.4vw,1rem)",lineHeight:1.75,color:"rgba(232,232,240,.72)",margin:"1.4rem 0 0",width:"100%",whiteSpace:"pre-line",textAlign:"justify",hyphens:"auto",WebkitHyphens:"auto"}}>{renderBold(project.overview||project.desc)}</p>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:"1.6rem",marginTop:"2rem"}}>
            {project.features?.length>0&&(<div>
              <Lb t="HIGHLIGHTS" c={pC}/>
              {project.features.map((f,i)=><div key={i} style={{display:"flex",gap:".5rem",fontSize:".84rem",lineHeight:1.6,color:"rgba(232,232,240,.72)",marginBottom:".45rem"}}><span style={{color:pC,flexShrink:0,fontSize:".65rem",marginTop:".25rem"}}>▸</span>{f}</div>)}
            </div>)}
            <div>
              {project.tags?.length>0&&(<div style={{marginBottom:"1.3rem"}}>
                <Lb t="STACK" c={pC}/>
                <div style={{display:"flex",flexWrap:"wrap",gap:".38rem"}}>{project.tags.map(tg=><span key={tg} style={{padding:".2rem .62rem",background:`${pC}18`,border:`1px solid ${pC}44`,borderRadius:"100px",fontSize:".68rem",color:pC,fontFamily:"'JetBrains Mono',monospace"}}>{tg}</span>)}</div>
              </div>)}
              {project.devPct!=null&&(<div style={{marginBottom:"1.3rem"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:"5px"}}><span style={{fontSize:".6rem",color:pC,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".18em"}}>DEV PROGRESS</span><span style={{fontSize:".6rem",color:pC,fontFamily:"'JetBrains Mono',monospace"}}>{project.devPct}%</span></div>
                <div style={{height:3,background:"rgba(255,255,255,.06)",borderRadius:2}}><div style={{height:"100%",width:`${project.devPct}%`,background:`linear-gradient(90deg,${pC}66,${pC})`,borderRadius:2}}/></div>
              </div>)}
              {project.launchDate&&<div style={{marginBottom:"1.3rem"}}><Countdown targetDate={project.launchDate} c={pC}/></div>}
              {project.cta&&(()=>{const href=project.ctaHref||"#";const ext=href.startsWith("http")||href.startsWith("/");const lp=ext?{href,target:"_blank",rel:"noopener noreferrer"}:{href:"#",onClick:e=>e.preventDefault()};
                return(<a {...lp} className="pf-btn" style={{display:"block",textAlign:"center",padding:".85rem",background:`${pC}22`,border:`1px solid ${pC}66`,borderRadius:"10px",color:pC,textDecoration:"none",fontSize:".9rem",fontWeight:600,transition:"filter .2s"}}>{project.cta}</a>);})()}
              {project.links?.length>0&&(<div style={{display:"flex",flexDirection:"column",gap:".55rem",marginTop:project.cta?".55rem":0}}>
                {project.links.map(l=>{const href=l.href||"#";const ext=href.startsWith("http")||href.startsWith("/");const lp=ext?{href,target:"_blank",rel:"noopener noreferrer"}:{href:"#",onClick:e=>e.preventDefault()};
                  return(<a key={l.label} {...lp} className="pf-btn" style={{display:"block",textAlign:"center",padding:".85rem",background:`${pC}14`,border:`1px solid ${pC}44`,borderRadius:"10px",color:pC,textDecoration:"none",fontSize:".9rem",fontWeight:600,transition:"filter .2s"}}>{l.label}</a>);
                })}
              </div>)}
            </div>
          </div>
        </section>
        {ordered.length>0&&(<div style={{minHeight:"26vh",display:"flex",alignItems:"flex-end",justifyContent:"center",paddingBottom:"3rem",marginTop:"5rem"}}>
          <div style={{textAlign:"center",opacity:.5}}>
            <div style={{fontSize:".58rem",color:"rgba(232,232,240,.35)",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".3em"}}>END OF OVERVIEW</div>
          </div>
        </div>)}
      </div>
      {ordered.length>0&&(<div style={{position:"relative",zIndex:1,background:"#07070f",borderTop:`2px solid ${pC}55`,borderRadius:"26px 26px 0 0",boxShadow:`0 -30px 80px rgba(0,0,0,.85),0 -2px 40px ${pC}22`,marginTop:"-1px"}}>
        <div style={{position:"absolute",top:0,left:"50%",transform:"translate(-50%,-50%)",width:54,height:54,borderRadius:"50%",background:"#07070f",border:`2px solid ${pC}55`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:"1.2rem",color:pC}}>↓</div>
        <div style={{maxWidth:1100,margin:"0 auto",padding:"clamp(3.5rem,9vh,6rem) clamp(1.2rem,4vw,3rem) 6rem"}}>
          <div style={{textAlign:"center",marginBottom:"1rem"}}>
            <div className="shine" style={{fontSize:"clamp(1.3rem,2.8vw,1.9rem)",fontWeight:700,color:"#e8e8f0",letterSpacing:".1em",marginBottom:".5rem"}}>FULL CASE STUDY</div>
            <div style={{fontSize:".64rem",color:`${pC}aa`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".24em"}}>{ordered.length} SECTIONS</div>
          </div>
        {ordered.map(cat=>{
          const ch=cat.hex||pC;
          return(<section key={cat.id} data-secid={cat.id} ref={el=>{secRefs.current[cat.id]=el;}} style={{paddingTop:"3.5rem",scrollMarginTop:"1rem"}}>
            <Reveal dir="l"><div style={{display:"flex",alignItems:"center",gap:".9rem",marginBottom:"1.4rem"}}>
              <h2 style={{fontSize:"clamp(1.3rem,2.7vw,1.85rem)",fontWeight:700,color:ch,margin:0,letterSpacing:".06em",textTransform:"uppercase",textShadow:`0 0 34px ${ch}44`}}>{cat.label}</h2>
              <div style={{flex:1,height:1,background:`linear-gradient(90deg,${ch}44,transparent)`}}/>
            </div></Reveal>
            {cat.lead&&<p style={{fontSize:"clamp(.95rem,1.5vw,1.08rem)",fontWeight:600,lineHeight:1.6,color:"rgba(255,255,255,.92)",margin:"0 0 1.1rem",maxWidth:820}}>{renderBold(cat.lead)}</p>}
            {cat.text&&<p style={{fontSize:".88rem",lineHeight:1.8,color:"rgba(232,232,240,.66)",whiteSpace:"pre-line",margin:"0 0 1.8rem",width:"100%",textAlign:"justify",hyphens:"auto",WebkitHyphens:"auto"}}>{renderBold(cat.text)}</p>}
            {cat.imgs?.length>0&&<CaseGallery imgs={cat.imgs} c={ch} vid={cat.videoId}/>}
            {cat.subcategories?.map(sub=>(
              <div key={sub.id} style={{marginTop:"2.6rem",paddingLeft:"clamp(0px,1.5vw,18px)",borderLeft:`2px solid ${ch}22`}}>
                <h3 style={{fontSize:"clamp(1rem,1.8vw,1.15rem)",fontWeight:600,color:"rgba(232,232,240,.9)",margin:"0 0 .3rem",paddingLeft:"1rem"}}>{sub.label}</h3>
                <div style={{paddingLeft:"1rem"}}>
                  {sub.groups?.length>0
                    ? sub.groups.map(g=>(<div key={g.id||g.label} style={{marginTop:"1.5rem"}}>
                        <div style={{fontSize:".62rem",color:`${ch}99`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".16em",marginBottom:".6rem"}}>{(g.label||"").toUpperCase()}</div>
                        <CaseGallery imgs={g.imgs||[]} c={ch} vid={g.videoId}/>
                      </div>))
                    : <CaseGallery imgs={sub.imgs||[]} c={ch} vid={sub.videoId} fallbackCaption={sub.caption} fallbackMore={sub.more}/>}
                </div>
              </div>
            ))}
          </section>);
        })}
        </div>
      </div>)}
    </div>
  </div>);
}

function SmartImg({im,c,onClick}){
  const[loaded,setLoaded]=useState(false);
  const[ar,setAr]=useState(null);
  return(<div onClick={onClick} style={{position:"relative",width:"100%",borderRadius:TK.r.md,overflow:"hidden",border:`1px solid ${c}${TK.op.soft}`,background:im.bg||"rgba(10,10,18,.6)",cursor:"zoom-in",display:"flex",alignItems:"center",justifyContent:"center",maxHeight:"78vh",aspectRatio:ar||"16/9"}}>
    {!loaded&&<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{fontSize:TK.fs.xs,color:`${c}66`,fontFamily:TK.mono,letterSpacing:".2em",animation:"introBlink 1.4s infinite"}}>LOADING</div>
    </div>}
    <img src={im.src} alt={im.label||""} loading="lazy" onLoad={e=>{const n=e.currentTarget;if(n.naturalWidth&&n.naturalHeight)setAr(`${n.naturalWidth} / ${n.naturalHeight}`);setLoaded(true);}} onError={()=>setLoaded(true)} style={{width:"100%",height:"auto",maxHeight:"78vh",objectFit:"contain",display:"block",opacity:loaded?1:0,transition:"opacity .45s ease"}}/>
  </div>);
}

function Reveal({dir,children}){
  const ref=useRef(null);
  const[on,setOn]=useState(false);
  useEffect(()=>{
    const el=ref.current;if(!el)return;
    const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){setOn(true);io.unobserve(e.target);}});},{rootMargin:"0px 0px -12% 0px",threshold:.08});
    io.observe(el);return()=>io.disconnect();
  },[]);
  return <div ref={ref} className="cs-reveal" style={{opacity:on?1:0,animation:on?`${dir==="l"?"revealL":"revealR"} .7s cubic-bezier(.16,1,.3,1) both`:"none"}}>{children}</div>;
}

function CaseGallery({imgs,c,vid,fallbackCaption,fallbackMore,offset=0}){
  const[lb,setLb]=useState(-1);
  const[moreOpen,setMoreOpen]=useState(false);
  const pStyle={fontSize:".84rem",lineHeight:1.75,color:"rgba(232,232,240,.66)",whiteSpace:"pre-line",marginTop:".8rem",width:"100%",textAlign:"justify",hyphens:"auto",WebkitHyphens:"auto"};
  if(!imgs?.length)return fallbackCaption?(<>
    <p style={pStyle}>{renderBold(fallbackCaption)}</p>
    {fallbackMore&&(<>
      {moreOpen&&<p style={{...pStyle,animation:"captionFade .25s ease"}}>{renderBold(fallbackMore)}</p>}
      <button onClick={()=>setMoreOpen(o=>!o)} style={{background:"none",border:"none",color:`${c}88`,fontSize:".72rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".1em",cursor:"pointer",marginTop:".6rem",padding:0,display:"block"}}>{moreOpen?"↑ Read less":"↓ Read more"}</button>
    </>)}
  </>):null;
  const vidAt=vid?imgs.findIndex(im=>!im.videoId&&!im.compare):-1;
  const shots=imgs.map((im,i)=>i===vidAt?{...im,videoId:vid}:im).filter(im=>im.src||im.videoId||im.compare||im.textPlaceholder);
  return(<div style={{marginTop:".9rem",display:"flex",flexDirection:"column",gap:"2.2rem"}}>
    {shots.map((im,i)=>{
      const dir=(i+offset)%2===0?"l":"r";
      const cap=im.caption||(shots.length===1?fallbackCaption:null);
      return(<Reveal key={i} dir={dir}>
        {im.compare
          ? <div style={{display:"grid",gridTemplateColumns:im.compare.stacked?"1fr":"1fr 1fr",gap:"1rem"}}>
              {["left","right"].map(side=>{const cd=im.compare[side];if(!cd)return null;
                return(<div key={side}>
                  <div style={{fontSize:".6rem",color:`${c}99`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".14em",marginBottom:".45rem"}}>{(cd.label||"").toUpperCase()}</div>
                  <CaseGallery imgs={cd.imgs||[]} c={c} offset={side==="right"?1:0}/>
                </div>);})}
            </div>
          : im.videoId
            ? <div style={{width:"100%",aspectRatio:"16/9",borderRadius:"12px",overflow:"hidden",border:`1px solid ${c}28`}}>
                <iframe src={`https://www.youtube.com/embed/${im.videoId}`} title={im.label||"video"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen style={{width:"100%",height:"100%",border:"none",display:"block"}}/>
              </div>
            : im.src
              ? <SmartImg im={im} c={c} onClick={()=>setLb(i)}/>
              : <div style={{width:"100%",padding:"1.6rem",borderRadius:"12px",border:`1px dashed ${c}22`,background:"rgba(255,255,255,.02)"}}>
                  <p style={{fontSize:".8rem",lineHeight:1.7,color:`${c}88`,fontFamily:"'JetBrains Mono',monospace",whiteSpace:"pre-line",margin:0,textAlign:"center"}}>{im.caption}</p>
                </div>}
        {cap&&!(im.textPlaceholder&&!im.src)&&<p style={{fontSize:".84rem",lineHeight:1.75,color:"rgba(232,232,240,.66)",whiteSpace:"pre-line",marginTop:".8rem",width:"100%",textAlign:"justify",hyphens:"auto",WebkitHyphens:"auto"}}>{renderBold(cap)}</p>}
      </Reveal>);
    })}
    {lb>=0&&shots[lb]?.src&&<Lightbox imgs={shots} idx={lb} onIdx={setLb} onClose={()=>setLb(-1)}/>}
  </div>);
}

function ProjectPanel({project,onClose}){
  const t=useT();
  const hasCats=!!(project.categories?.length);
  const hasSubcats=hasCats&&project.categories.some(c=>c.subcategories?.length>0);
  const[catId,setCatId]=useState(null);
  const[subcatId,setSubcatId]=useState(null);
  const[imgIdx,setImgIdx]=useState(0);
  const[imgIdx2,setImgIdx2]=useState(0);
  const[groupIdx,setGroupIdx]=useState(0);
  const[cmpL,setCmpL]=useState(0);
  const[cmpR,setCmpR]=useState(0);
  useEffect(()=>{setImgIdx(0);const cat=project.categories?.find(c=>c.id===catId);setSubcatId(cat?.subcategories?.[0]?.id||null);},[catId]);
  useEffect(()=>{setImgIdx(0);setGroupIdx(0);},[subcatId]);
  useEffect(()=>{setCmpL(0);setCmpR(0);},[imgIdx,subcatId,groupIdx]);
  const pC=project.hex;
  const T=({t})=><span style={{padding:".18rem .6rem",background:`${pC}18`,border:`1px solid ${pC}44`,borderRadius:"100px",fontSize:".68rem",color:pC,fontFamily:"'JetBrains Mono',monospace"}}>{t}</span>;
  const CloseBtn=()=><button onClick={onClose} style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.14)",color:"#e8e8f0",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:"1.1rem",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>x</button>;
  const EmptySlot=({c})=><div style={{aspectRatio:"16/9",background:"rgba(255,255,255,.02)",border:`1px dashed ${c}22`,borderRadius:"10px",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:".75rem"}}><span style={{fontSize:".72rem",color:`${c}44`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".1em"}}>Coming soon</span></div>;
  const RightMeta=({c=pC})=>{
    return(<div style={{marginBottom:"1.1rem"}}><Lb t={t("features").toUpperCase()} c={c}/>{project.features.map((f,i)=><div key={i} style={{display:"flex",gap:".45rem",fontSize:".82rem",color:"rgba(232,232,240,.72)",marginBottom:".3rem"}}><span style={{color:pC,flexShrink:0,fontSize:".65rem",marginTop:".1rem"}}>▸</span>{f}</div>)}</div>);
  };
  const TagsRow=()=><div style={{display:"flex",flexWrap:"wrap",gap:".38rem"}}>{project.tags.map(t=><T key={t} t={t}/>)}</div>;
  const WishlistBtn=({c=pC})=>{
    if(!project.cta)return null;
    const href=project.ctaHref||"#";const isExt=href.startsWith("http")||href.startsWith("/");
    const lp=isExt?{href,target:"_blank",rel:"noopener noreferrer"}:{href:"#",onClick:e=>e.preventDefault()};
    return(<a {...lp} className="pf-btn" style={{display:"block",textAlign:"center",padding:".85rem",background:`${c}22`,border:`1px solid ${c}66`,borderRadius:"10px",color:c,textDecoration:"none",fontSize:".9rem",fontWeight:600,transition:"filter .2s"}}>{project.cta}</a>);
  };
  const typeLabel=[project.type,project.status].filter(s=>s&&s.trim()).map(s=>s.toUpperCase()).join(" · ");
  const linkBtn=(l,c)=>{const ext=(l.href||"#").startsWith("http");const lp=ext?{href:l.href,target:"_blank",rel:"noopener noreferrer"}:{href:"#",onClick:e=>e.preventDefault()};return(<a key={l.label} {...lp} className="pf-btn" style={{display:"flex",alignItems:"center",gap:".6rem",padding:".7rem",background:`${c}22`,border:`1px solid ${c}66`,borderRadius:"10px",color:c,textDecoration:"none",fontWeight:600,marginTop:".6rem",fontSize:".88rem",transition:"filter .2s"}}>{l.label}</a>);};

  if(hasSubcats){
    const activeCat=project.categories.find(c=>c.id===catId);
    const activeSubcat=activeCat?.subcategories?.find(s=>s.id===subcatId);
    const c=activeCat?.hex||pC;
    const ovImgs=(project.imgs?.length?project.imgs:null)||project.categories[0]?.subcategories?.[0]?.imgs||project.categories[0]?.imgs||[];
    const imgs=activeCat?(activeSubcat?(activeSubcat.groups?(activeSubcat.groups[groupIdx]?.imgs||[]):(activeSubcat.imgs||[])):(activeCat.imgs||[])):[];
    const vid=activeSubcat?.videoId??activeCat?.videoId??project.videoId;
    const caption=imgs[imgIdx]?.caption||activeSubcat?.caption;
    return(<Modal c={pC} onClose={onClose} width="min(1400px,94vw)">
      <div style={{padding:"1.75rem 1.75rem 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:".75rem"}}><div><div style={{fontSize:".62rem",color:c,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".22em",marginBottom:".25rem"}}>{typeLabel}</div><h2 style={{fontSize:"1.5rem",fontWeight:600,display:"flex",gap:".5rem",alignItems:"center"}}>{project.label}</h2></div><CloseBtn/></div>
        <div style={{display:"flex",gap:".28rem",flexWrap:"wrap",margin:".65rem 0 .85rem"}}>
          <button onClick={()=>setCatId(null)} style={{padding:".22rem .58rem",fontSize:".66rem",fontFamily:"'JetBrains Mono',monospace",background:catId===null?`${pC}22`:"transparent",border:`1px solid ${catId===null?pC+"66":"rgba(255,255,255,.07)"}`,borderRadius:"100px",color:catId===null?pC:"rgba(232,232,240,.35)",cursor:"pointer",transition:"all .2s",whiteSpace:"nowrap",letterSpacing:".06em",textTransform:"uppercase"}}>{t("overview")}</button>
          {project.categories.map(cat=>(<button key={cat.id} onClick={()=>setCatId(cat.id)} style={{padding:".22rem .58rem",fontSize:".66rem",fontFamily:"'JetBrains Mono',monospace",background:catId===cat.id?`${cat.hex||pC}22`:"transparent",border:`1px solid ${catId===cat.id?(cat.hex||pC)+"66":"rgba(255,255,255,.07)"}`,borderRadius:"100px",color:catId===cat.id?(cat.hex||pC):"rgba(232,232,240,.35)",cursor:"pointer",transition:"all .2s",whiteSpace:"nowrap",letterSpacing:".06em",textTransform:"uppercase"}}>{cat.label}</button>))}
        </div>
        <div style={{height:1,background:`linear-gradient(90deg,${c}55,transparent)`,marginBottom:"1.25rem"}}/>
      </div>
      {catId===null?(
        <div style={{padding:"0 1.75rem 1.75rem"}}>
          <div style={{display:"grid",gridTemplateColumns:"55fr 45fr",gap:"2rem",marginBottom:"1.3rem"}}>
            <div>
              {ovImgs.length>0?<Gallery imgs={ovImgs} videoId={project.videoId} c={pC} idx={imgIdx} onIdx={setImgIdx}/>:<EmptySlot c={pC}/>}
              {project.devPct!=null&&(<div style={{marginTop:".85rem"}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:"4px"}}><span style={{fontSize:".6rem",color:pC,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".18em"}}>{t("devProgress").toUpperCase()}</span><span style={{fontSize:".6rem",color:pC,fontFamily:"'JetBrains Mono',monospace"}}>{project.devPct}%</span></div><div style={{height:3,background:"rgba(255,255,255,.06)",borderRadius:2}}><div style={{height:"100%",width:`${project.devPct}%`,background:`linear-gradient(90deg,${pC}66,${pC})`,borderRadius:2,animation:"progFill 1s ease"}}/></div></div>)}
              <div style={{marginTop:"1rem"}}><TagsRow/></div>
            </div>
            <div>
              <div style={{marginBottom:"1.1rem"}}><Lb t={t("aboutProject").toUpperCase()} c={pC}/><p style={{fontSize:".82rem",lineHeight:1.72,color:"rgba(232,232,240,.65)",textAlign:"justify"}}>{renderBold(project.desc)}</p></div>
              <RightMeta c={pC}/>
              {ovImgs.length>1&&(<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:".5rem",marginTop:"1.1rem"}}>
                <button onClick={()=>setImgIdx(ovImgs.length-2)} style={{padding:".55rem",fontSize:".72rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".04em",background:imgIdx===ovImgs.length-2?`${pC}22`:`${pC}0a`,border:`1px solid ${imgIdx===ovImgs.length-2?pC+"66":pC+"28"}`,borderRadius:"8px",color:imgIdx===ovImgs.length-2?pC:"rgba(232,232,240,.55)",cursor:"pointer",transition:"all .2s"}}>▸ {t("shortVideo")}</button>
                <button onClick={()=>setImgIdx(ovImgs.length-1)} style={{padding:".55rem",fontSize:".72rem",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".04em",background:imgIdx===ovImgs.length-1?`${pC}22`:`${pC}0a`,border:`1px solid ${imgIdx===ovImgs.length-1?pC+"66":pC+"28"}`,borderRadius:"8px",color:imgIdx===ovImgs.length-1?pC:"rgba(232,232,240,.55)",cursor:"pointer",transition:"all .2s"}}>▸ {t("fullShowcase")}</button>
              </div>)}
              {project.launchDate&&<div style={{marginTop:"1.1rem"}}><Countdown targetDate={project.launchDate} c={pC}/></div>}
            </div>
          </div>
          <WishlistBtn c={pC}/>
        </div>
      ):activeCat.dualGallery?(
        <div style={{padding:"0 1.75rem 1.75rem"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1.5rem",marginBottom:"1.2rem"}}>
            <div>
              <Lb t={activeCat.dualGallery.left.label.toUpperCase()} c={c}/>
              {activeCat.dualGallery.left.imgs?.length>0?<Gallery imgs={activeCat.dualGallery.left.imgs} c={c} idx={imgIdx} onIdx={setImgIdx}/>:<EmptySlot c={c}/>}
            </div>
            <div>
              <Lb t={activeCat.dualGallery.right.label.toUpperCase()} c={c}/>
              {activeCat.dualGallery.right.imgs?.length>0?<Gallery imgs={activeCat.dualGallery.right.imgs} c={c} idx={imgIdx2} onIdx={setImgIdx2}/>:<EmptySlot c={c}/>}
            </div>
          </div>
          <div>
            <Lb t={activeCat.label.toUpperCase()} c={c}/>
            <p style={{fontSize:".84rem",lineHeight:1.75,color:"rgba(232,232,240,.72)",whiteSpace:"pre-line",textAlign:"left"}}>{renderBold(activeCat.text)}</p>
          </div>
        </div>
      ):(
        <div style={{padding:"0 1.75rem 1.75rem",display:"grid",gridTemplateColumns:"55fr 45fr",gap:"2rem"}}>
          <div>
            {activeSubcat?.groups&&(<div style={{display:"flex",gap:".28rem",flexWrap:"wrap",marginBottom:".7rem"}}>{activeSubcat.groups.map((g,i)=>(<button key={g.label} onClick={()=>{setGroupIdx(i);setImgIdx(0);}} style={{padding:".22rem .58rem",fontSize:".64rem",fontFamily:"'JetBrains Mono',monospace",background:groupIdx===i?`${c}22`:"transparent",border:`1px solid ${groupIdx===i?c+"55":"rgba(255,255,255,.08)"}`,borderRadius:"100px",color:groupIdx===i?c:"rgba(232,232,240,.35)",cursor:"pointer",transition:"all .2s",letterSpacing:".06em",whiteSpace:"nowrap",textTransform:"uppercase"}}>{g.label}</button>))}</div>)}
            {imgs[imgIdx]?.compare?(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1rem",marginBottom:".75rem"}}>
                {["left","right"].map(side=>{
                  const cd=imgs[imgIdx].compare[side];
                  return(<div key={side}>
                    <Lb t={cd.label.toUpperCase()} c={c}/>
                    {imgs[imgIdx].compare.stacked?
                      (cd.imgs||[]).map((im,i)=>(<div key={i} style={{aspectRatio:"4/3",borderRadius:"10px",overflow:"hidden",border:`1px solid ${c}28`,marginBottom:i<cd.imgs.length-1?".5rem":0,background:im.bg||"rgba(255,255,255,.02)"}}>{im.src?<img src={im.src} alt={im.label||""} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:".62rem",color:`${c}44`,fontFamily:"'JetBrains Mono',monospace"}}>Coming soon</span></div>}</div>))
                      :(cd.imgs?.length>0?<Gallery imgs={cd.imgs} c={c} idx={side==="left"?cmpL:cmpR} onIdx={side==="left"?setCmpL:setCmpR}/>:<EmptySlot c={c}/>)}
                  </div>);
                })}
                {imgs.length>1&&(<div style={{gridColumn:"1 / -1",display:"flex",justifyContent:"space-between",gap:".6rem",marginTop:".3rem"}}>
                  <button onClick={()=>setImgIdx(i=>(i-1+imgs.length)%imgs.length)} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:".4rem",padding:".55rem .9rem",background:`${c}18`,border:`1px solid ${c}55`,borderRadius:"8px",color:c,fontSize:".78rem",fontWeight:600,fontFamily:"'JetBrains Mono',monospace",cursor:"pointer",transition:"background .2s"}}>{t("prevSlide").toUpperCase()}</button>
                  <button onClick={()=>setImgIdx(i=>(i+1)%imgs.length)} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:".4rem",padding:".55rem .9rem",background:`${c}18`,border:`1px solid ${c}55`,borderRadius:"8px",color:c,fontSize:".78rem",fontWeight:600,fontFamily:"'JetBrains Mono',monospace",cursor:"pointer",transition:"background .2s"}}>{t("nextSlide").toUpperCase()}</button>
                </div>)}
              </div>
            ):(imgs.length>0?<Gallery imgs={imgs} videoId={vid} c={c} idx={imgIdx} onIdx={setImgIdx}/>:<EmptySlot c={c}/>)}
            {caption&&(<div key={`${catId}-${subcatId}-${imgIdx}`} style={{marginTop:".2rem",animation:"captionFade .22s ease"}}><div style={{fontSize:".6rem",color:`${c}88`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".14em",marginBottom:".3rem"}}>{!imgs[imgIdx]?.compare&&(imgs[imgIdx]?.label||activeSubcat?.label)?.toUpperCase()}{!imgs[imgIdx]?.compare&&imgs.length>0?` · ${imgIdx+1}/${imgs.length}`:""}</div><p style={{fontSize:".82rem",lineHeight:1.65,color:"rgba(232,232,240,.72)",whiteSpace:"pre-line",textAlign:"left"}}>{renderBold(caption)}</p><HowItWorks text={imgs[imgIdx]?.details} c={c}/></div>)}
            {activeCat.links?.map(l=>linkBtn(l,c))}
          </div>
          <div>
            {activeCat.isOverview&&activeCat.shortDesc&&(<div style={{padding:".65rem .85rem",background:`${c}08`,border:`1px solid ${c}22`,borderRadius:"8px",marginBottom:"1rem"}}><p style={{fontSize:".8rem",lineHeight:1.7,color:"rgba(232,232,240,.55)",fontStyle:"italic",textAlign:"left"}}>{renderBold(activeCat.shortDesc)}</p></div>)}
            {!activeCat.isOverview&&activeCat.text&&<CategoryIntro key={activeCat.id} cat={activeCat} c={c}/>}
            {!activeCat.isOverview&&activeCat.subcategories?.length>0&&(<div>
              <Lb t={t("explore").toUpperCase()} c={c}/>
              <div style={{display:"flex",flexDirection:"column",gap:".5rem"}}>{activeCat.subcategories.map(sc=>(<button key={sc.id} onClick={()=>{setSubcatId(sc.id);setImgIdx(0);}} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:".7rem .9rem",fontSize:".84rem",fontFamily:"'Space Grotesk',sans-serif",background:subcatId===sc.id?`${c}20`:`${c}0a`,border:`1px solid ${subcatId===sc.id?c+"77":c+"33"}`,borderRadius:"8px",color:subcatId===sc.id?"rgba(255,255,255,.95)":"rgba(232,232,240,.85)",cursor:"pointer",transition:"all .2s",textAlign:"left",textTransform:"uppercase",letterSpacing:".03em"}}>{sc.label}<span style={{color:c,fontSize:".7rem",textTransform:"none"}}>{sc.imgs?.length||0} · →</span></button>))}</div>
            </div>)}
          </div>
        </div>
      )}
    </Modal>);
  }

  const effCatId=catId??project.categories?.[0]?.id;
  const cat=hasCats?(project.categories.find(c=>c.id===effCatId)||project.categories[0]):null;
  const imgs=cat?.imgs||project.imgs||[];const vid=cat?.videoId??project.videoId;const caption=imgs[imgIdx]?.caption||cat?.caption;
  return(<Modal c={pC} onClose={onClose}>
    <div style={{padding:"1.75rem 1.75rem 0"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:".75rem"}}><div><div style={{fontSize:".62rem",color:pC,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".22em",marginBottom:".25rem"}}>{typeLabel}</div><h2 style={{fontSize:"1.5rem",fontWeight:600,display:"flex",gap:".5rem",alignItems:"center"}}>{project.label}</h2></div><CloseBtn/></div>
      <div style={{height:1,background:`linear-gradient(90deg,${pC}55,transparent)`,marginBottom:"1.25rem"}}/>
    </div>
    <div style={{padding:"0 1.75rem 1.75rem",display:"grid",gridTemplateColumns:"55fr 45fr",gap:"2rem"}}>
      <div>
        {imgs.length>0?<Gallery imgs={imgs} videoId={vid} c={pC} idx={imgIdx} onIdx={setImgIdx}/>:<EmptySlot c={pC}/>}
        {hasCats&&(<><div style={{height:1,background:`linear-gradient(90deg,${pC}33,transparent)`,margin:".4rem 0"}}/><div style={{display:"flex",gap:".28rem",flexWrap:"wrap",margin:".35rem 0 .4rem"}}>{project.categories.map(cat=>(<button key={cat.id} className="pf-tab" onClick={()=>{setCatId(cat.id);setImgIdx(0);}} style={{padding:".22rem .58rem",fontSize:".64rem",fontFamily:"'JetBrains Mono',monospace",background:effCatId===cat.id?`${pC}22`:"transparent",border:`1px solid ${effCatId===cat.id?pC+"55":"rgba(255,255,255,.08)"}`,borderRadius:"100px",color:effCatId===cat.id?pC:"rgba(232,232,240,.35)",cursor:"pointer",transition:"all .2s",letterSpacing:".06em",whiteSpace:"nowrap",textTransform:"uppercase"}}>{cat.label}</button>))}</div><div style={{height:1,background:`linear-gradient(90deg,${pC}22,transparent)`,marginBottom:".55rem"}}/></>)}
        {caption&&(<div key={effCatId} style={{animation:"captionFade .22s ease"}}><div style={{fontSize:".58rem",color:`${pC}88`,fontFamily:"'JetBrains Mono',monospace",letterSpacing:".14em",marginBottom:".3rem"}}>{(imgs[imgIdx]?.label||cat?.label)?.toUpperCase()}{imgs.length>0?` · ${imgIdx+1}/${imgs.length}`:""}</div><p style={{fontSize:".81rem",lineHeight:1.72,color:"rgba(232,232,240,.72)",whiteSpace:"pre-line"}}>{renderBold(caption)}</p><HowItWorks text={imgs[imgIdx]?.details} c={pC}/></div>)}
      </div>
      <div><div style={{marginBottom:"1.1rem"}}><Lb t={t("aboutProject").toUpperCase()} c={pC}/><p style={{fontSize:".82rem",lineHeight:1.72,color:"rgba(232,232,240,.65)",textAlign:"justify"}}>{renderBold(project.desc)}</p></div><RightMeta/><div style={{marginBottom:"1.3rem"}}><TagsRow/></div><WishlistBtn/></div>
    </div>
  </Modal>);
}

function useDialog(onClose){
  const ref=useRef(null);
  useEffect(()=>{
    const prev=document.activeElement;
    const el=ref.current;
    if(el){const f=el.querySelector("button,a[href],input,textarea,[tabindex]:not([tabindex='-1'])");(f||el).focus?.();}
    const onKey=e=>{
      if(e.key==="Escape"){e.stopPropagation();onClose?.();return;}
      if(e.key!=="Tab"||!el)return;
      const items=[...el.querySelectorAll("button,a[href],input,textarea,select,[tabindex]:not([tabindex='-1'])")].filter(n=>n.offsetParent!==null);
      if(!items.length)return;
      const first=items[0],last=items[items.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    };
    document.addEventListener("keydown",onKey);
    return()=>{document.removeEventListener("keydown",onKey);prev?.focus?.();};
  },[onClose]);
  return ref;
}

const PATTERNS={
  games:c=>`repeating-linear-gradient(45deg,${c}0d 0 2px,transparent 2px 11px),repeating-linear-gradient(-45deg,${c}0a 0 2px,transparent 2px 11px)`,
  environments:c=>`linear-gradient(${c}0e 1px,transparent 1px),linear-gradient(90deg,${c}0e 1px,transparent 1px)`,
  props:c=>`radial-gradient(circle at 50% 50%,${c}18 1.4px,transparent 1.6px)`,
  vfx:c=>`radial-gradient(ellipse at 20% 30%,${c}14,transparent 55%),radial-gradient(ellipse at 80% 70%,${c}12,transparent 55%)`,
  tools:c=>`repeating-linear-gradient(90deg,${c}12 0 1px,transparent 1px 26px),repeating-linear-gradient(0deg,${c}0a 0 1px,transparent 1px 26px)`,
  ai:c=>`radial-gradient(circle at 25% 25%,${c}16 2px,transparent 2.4px),radial-gradient(circle at 75% 75%,${c}12 2px,transparent 2.4px)`,
  web:c=>`repeating-linear-gradient(0deg,${c}10 0 1px,transparent 1px 18px)`,
};
const PATSIZE={games:"22px 22px",environments:"34px 34px",props:"18px 18px",vfx:"100% 100%",tools:"26px 26px",ai:"46px 46px",web:"18px 18px"};
const patFor=(id,c)=>PATTERNS[id]?{backgroundImage:PATTERNS[id](c),backgroundSize:PATSIZE[id]||"28px 28px"}:{};

const FEATURED_IDS=["hollow-end","careerpilot-ai","magic-barrier","scatter-tool","waterfall"];
const ALL_PROJECTS_ORDER=["hollow-end","magic-barrier","careerpilot-ai","subway-modular-kit","waterfall","scatter-tool"];
const CF={sideScale:.86,sideX:54,sideRot:0,sideOp:1,farOp:0};
const featuredProjects=()=>FEATURED_IDS.map(id=>{
  for(const p of PLANETS){const m=p.moons.find(x=>x.id===id);if(m)return{...m,catLabel:p.label,catHex:p.hex,catId:p.id};}
  return null;
}).filter(Boolean);

function hexToRgb(h){const n=parseInt(h.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255];}

export function SpaceBg({c,fixed}){
  const cvRef=useRef(null);
  useEffect(()=>{
    const cv=cvRef.current;if(!cv)return;
    const ctx=cv.getContext("2d");
    const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const[r,g,b]=hexToRgb(c);
    let w=0,h=0,cells=[],raf=0,t=0;
    const R=26;
    const HW=Math.sqrt(3)*R, VH=1.5*R;
    const build=()=>{
      const s=Math.min(devicePixelRatio,2);
      w=cv.width=Math.max(1,cv.offsetWidth*s);
      h=cv.height=Math.max(1,cv.offsetHeight*s);
      cells=[];
      const cols=Math.ceil((w/s)/HW)+2, rows=Math.ceil((h/s)/VH)+2;
      for(let row=-1;row<rows;row++)for(let col=-1;col<cols;col++){
        const x=col*HW+(row%2?HW/2:0), y=row*VH;
        cells.push({x,y,seed:Math.random()*Math.PI*2,amp:.35+Math.random()*.65,lit:Math.random()<.05});
      }
    };
    const hexPath=(x,y)=>{
      ctx.beginPath();
      for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-30);const px=x+R*Math.cos(a),py=y+R*Math.sin(a);i?ctx.lineTo(px,py):ctx.moveTo(px,py);}
      ctx.closePath();
    };
    const draw=()=>{
      const s=Math.min(devicePixelRatio,2);
      ctx.setTransform(s,0,0,s,0,0);
      const W=w/s,H=h/s;
      ctx.clearRect(0,0,W,H);
      const cx=W*.5,cy=H*.42,maxD=Math.hypot(W,H)*.62;
      for(const cell of cells){
        const d=Math.hypot(cell.x-cx,cell.y-cy)/maxD;
        const falloff=Math.max(0,1-d*.85);
        const pulse=reduce?.6:.55+.45*Math.sin(t*.00042+cell.seed);
        const base=falloff*cell.amp*pulse;
        hexPath(cell.x,cell.y);
        ctx.fillStyle=`rgba(${r},${g},${b},${base*.022})`;
        ctx.fill();
        ctx.lineWidth=1;
        ctx.strokeStyle=`rgba(${r},${g},${b},${base*.11})`;
        ctx.stroke();
        if(cell.lit){
          ctx.save();
          ctx.shadowBlur=12;ctx.shadowColor=`rgba(${r},${g},${b},${base*.5})`;
          ctx.strokeStyle=`rgba(${Math.min(255,r+60)},${Math.min(255,g+60)},${Math.min(255,b+70)},${base*.3})`;
          ctx.lineWidth=1.1;hexPath(cell.x,cell.y);ctx.stroke();
          ctx.restore();
        }
      }
    };
    const loop=ts=>{t=ts;draw();raf=requestAnimationFrame(loop);};
    const onR=()=>{build();draw();};
    build();
    if(reduce)draw();else raf=requestAnimationFrame(loop);
    window.addEventListener("resize",onR);
    const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(onR):null;
    if(ro)ro.observe(cv);
    return()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",onR);ro?.disconnect();};
  },[c]);
  const mask="linear-gradient(180deg,transparent 0%,#000 12%,#000 88%,transparent 100%)";
  return(<div style={{position:fixed?"fixed":"absolute",inset:0,pointerEvents:"none",overflow:"hidden",zIndex:0,maskImage:mask,WebkitMaskImage:mask}}>
    <div style={{position:"absolute",inset:0,background:`radial-gradient(ellipse at 50% 25%,${c}12,transparent 55%),radial-gradient(ellipse at 15% 80%,rgba(90,70,190,.10),transparent 55%)`}}/>
    <canvas ref={cvRef} style={{position:"absolute",inset:0,width:"100%",height:"100%"}}/>
    <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at 50% 40%,transparent 20%,rgba(2,2,8,.8) 100%)"}}/>
  </div>);
}

const NEB_VS=`attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}`;
const NEB_FS=`precision highp float;
uniform vec2 uRes;uniform float uTime;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);float a=hash(i),b=hash(i+vec2(1.0,0.0)),c=hash(i+vec2(0.0,1.0)),d=hash(i+vec2(1.0,1.0));vec2 u=f*f*(3.0-2.0*f);return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
float fbm(vec2 p){float v=0.0,amp=0.5;for(int i=0;i<5;i++){v+=amp*noise(p);p=rot(0.5)*p*2.02;amp*=0.5;}return v;}
vec3 nebula(vec2 p,float t){
  vec2 q=p*1.6+vec2(0.0,t*0.06);
  float n1=fbm(q);
  float n2=fbm(q*1.7+9.2-t*0.04);
  float n=fbm(vec2(n1,n2)*1.3+p*0.6);
  vec3 games=vec3(0.349,0.267,0.651);
  vec3 ai=vec3(0.106,0.761,0.890);
  vec3 gold=vec3(0.929,0.765,0.165);
  vec3 col=mix(games,ai,smoothstep(0.25,0.7,n1));
  col=mix(col,gold,smoothstep(0.55,0.95,n2)*0.6);
  float density=smoothstep(0.15,0.85,n);
  // Gamma lift keeps faint wisps above the level low-contrast screens crush to black.
  return pow(col*density,vec3(0.8))*1.2;
}
float starsStatic(vec2 p){
  vec2 gp=p*70.0*1.11;
  vec2 gi=floor(gp);
  vec2 gf=fract(gp)-0.5;
  float rr=hash(gi);
  float size=smoothstep(0.965,0.999,rr)*0.86;
  float d=length(gf);
  float core=smoothstep(0.15,0.0,d);
  float twBase=0.8+1.8*hash(gi+7.0);
  // Stars rest dim (10%) and briefly flash to full brightness: pow() sharpens the sine peak.
  float tw=0.1+0.9*pow(0.5+0.5*sin(uTime*twBase+hash(gi+1.0)*6.2831),2.5);
  return size*core*tw;
}
float zoomLayer(vec2 p,float phase){
  float t=fract(uTime*1.57*0.05+phase);
  float scale=mix(1.0,2.95,t);
  vec2 gp=p*scale*46.0;
  vec2 gi=floor(gp);
  vec2 gf=fract(gp)-0.5;
  float rr=hash(gi+3.1);
  float size=smoothstep(0.975,0.999,rr)*0.86*mix(0.6,1.8,t);
  float d=length(gf);
  float core=smoothstep(0.15,0.0,d);
  float fade=smoothstep(0.0,0.18,t)*smoothstep(1.0,0.8,t);
  float bright=mix(0.7,1.4,t);
  return size*core*fade*bright;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes.xy;
  vec2 p=(uv-0.5);p.x*=uRes.x/uRes.y;
  vec3 neb=nebula(p,uTime*0.47);
  float stat=starsStatic(p);
  float approach=(zoomLayer(p,0.0)+zoomLayer(p,0.5))*0.69;
  vec3 starCol=vec3(1.0,0.98,0.92)*(stat+approach)*0.99;
  vec3 col=neb+starCol+vec3(0.02,0.02,0.035);
  gl_FragColor=vec4(col,1.0);
}`;

export function NebulaBg({fixed}){
  const cvRef=useRef(null);
  useEffect(()=>{
    const cv=cvRef.current;if(!cv)return;
    const gl=cv.getContext("webgl");if(!gl)return;
    const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){console.error("NebulaBg shader error:",gl.getShaderInfoLog(sh));return null;}return sh;};
    const vs=compile(gl.VERTEX_SHADER,NEB_VS),fs=compile(gl.FRAGMENT_SHADER,NEB_FS);
    if(!vs||!fs)return;
    const prog=gl.createProgram();
    gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){console.error("NebulaBg link error:",gl.getProgramInfoLog(prog));return;}
    gl.useProgram(prog);
    const buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const aPos=gl.getAttribLocation(prog,"aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);
    const uRes=gl.getUniformLocation(prog,"uRes"),uTime=gl.getUniformLocation(prog,"uTime");
    let w=0,h=0,raf=0;
    const resize=()=>{
      const s=Math.min(devicePixelRatio,2);
      w=cv.width=Math.max(1,cv.offsetWidth*s);
      h=cv.height=Math.max(1,cv.offsetHeight*s);
      gl.viewport(0,0,w,h);
    };
    const draw=t=>{gl.uniform2f(uRes,w,h);gl.uniform1f(uTime,t);gl.drawArrays(gl.TRIANGLES,0,3);};
    const NEB_START_OFFSET=50; // skip past the noise field's visible seam near t=0
    const start=performance.now()-NEB_START_OFFSET*1000;
    const loop=()=>{draw((performance.now()-start)/1000);raf=requestAnimationFrame(loop);};
    resize();
    if(reduce)draw(NEB_START_OFFSET);else raf=requestAnimationFrame(loop);
    const onR=()=>{resize();if(reduce)draw(0);};
    window.addEventListener("resize",onR);
    const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(onR):null;
    if(ro)ro.observe(cv);
    return()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",onR);ro?.disconnect();};
  },[]);
  const mask="linear-gradient(180deg,transparent 0%,#000 12%,#000 88%,transparent 100%)";
  return(<div style={{position:fixed?"fixed":"absolute",inset:0,pointerEvents:"none",overflow:"hidden",zIndex:0,maskImage:mask,WebkitMaskImage:mask}}>
    <canvas ref={cvRef} style={{position:"absolute",inset:0,width:"100%",height:"100%"}}/>
    <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at 50% 40%,transparent 25%,rgba(2,2,8,.35) 70%,rgba(2,2,8,.65) 130%)"}}/>
  </div>);
}

function useMedia(q){
  const get=()=>typeof window!=="undefined"&&!!window.matchMedia?.(q).matches;
  const[m,setM]=useState(get);
  useEffect(()=>{const mq=window.matchMedia?.(q);if(!mq)return;const f=()=>setM(mq.matches);f();mq.addEventListener?.("change",f);return()=>mq.removeEventListener?.("change",f);},[q]);
  return m;
}
// Phone layout for the landing page: a row of cards you swipe with your finger, the next one peeking in.
function SwipeCarousel({items,onOpen}){
  // The cards are rendered three times in a row. We always keep the scroll inside the middle copy:
  // when a swipe settles in the first or last copy, we jump by one copy's width, which looks identical,
  // so the row never runs out in either direction.
  const ref=useRef(null),idle=useRef(null);
  const n=items.length,loop=[...items,...items,...items];
  const[idx,setIdx]=useState(0);
  const leftFor=(el,c)=>c.offsetLeft-(el.clientWidth-c.offsetWidth)/2;
  const nearest=el=>{const mid=el.scrollLeft+el.clientWidth/2;let best=0,bd=Infinity;
    [...el.children].forEach((c,i)=>{const d=Math.abs(c.offsetLeft+c.offsetWidth/2-mid);if(d<bd){bd=d;best=i;}});return best;};
  // Start on the first project of the middle copy, and keep it there while the layout settles
  // (fonts, images, the reveal animation) until the visitor touches the row.
  const touched=useRef(false);
  useEffect(()=>{const el=ref.current;if(!el)return;
    const place=()=>{if(!touched.current)el.scrollLeft=leftFor(el,el.children[n]);};
    place();const ro=new ResizeObserver(place);ro.observe(el);[...el.children].forEach(c=>ro.observe(c));
    const t=setTimeout(place,600);return()=>{ro.disconnect();clearTimeout(t);};},[n]);
  const recenter=()=>{const el=ref.current;if(!el)return;const i=nearest(el);
    if(i<n||i>=2*n){const span=el.children[n].offsetLeft-el.children[0].offsetLeft;el.scrollLeft+=i<n?span:-span;}};
  const onScroll=()=>{const el=ref.current;if(!el)return;setIdx(nearest(el)%n);clearTimeout(idle.current);idle.current=setTimeout(recenter,140);};
  useEffect(()=>()=>clearTimeout(idle.current),[]);
  const goTo=i=>{const el=ref.current;if(!el)return;const cur=nearest(el),base=cur-(cur%n);el.scrollTo({left:leftFor(el,el.children[base+i]),behavior:"smooth"});};
  return(<div style={{margin:"0 calc(50% - 50vw)"}}>
    <div ref={ref} onScroll={onScroll} onPointerDown={()=>{touched.current=true;}} onTouchStart={()=>{touched.current=true;}} className="swipe-row" style={{position:"relative",display:"flex",gap:"12px",overflowX:"auto",scrollSnapType:"x mandatory",overscrollBehaviorX:"contain",padding:"4px 9vw 12px",scrollPaddingInline:"9vw",WebkitOverflowScrolling:"touch",scrollbarWidth:"none"}}>
      {loop.map((m,k)=>{
        const thumb=m.thumbnail||m.imgs?.[0]?.src||m.categories?.[0]?.imgs?.[0]?.src||m.categories?.[0]?.subcategories?.[0]?.imgs?.[0]?.src||null;
        return(<button key={k} onClick={()=>onOpen(m)} aria-label={`Open ${m.label}`} tabIndex={k>=n&&k<2*n?0:-1} aria-hidden={k>=n&&k<2*n?undefined:true} style={{flex:"0 0 82vw",maxWidth:360,scrollSnapAlign:"center",textAlign:"left",background:"rgba(12,12,22,.96)",border:`1px solid ${m.catHex}44`,borderRadius:"18px",overflow:"hidden",padding:0,cursor:"pointer",display:"flex",flexDirection:"column"}}>
          <div style={{width:"100%",aspectRatio:"16/10",background:"rgba(255,255,255,.04)",overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center"}}>
            {thumb?<img src={thumb} alt="" loading="lazy" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.2rem"}}>{m.icon}</span>}
          </div>
          <div style={{padding:"1rem 1.1rem 1.2rem",flex:1}}>
            <div style={{fontSize:".58rem",color:m.catHex,fontFamily:TK.mono,letterSpacing:".18em",marginBottom:".4rem"}}>{m.catLabel.toUpperCase()}</div>
            <div style={{fontSize:"1.05rem",fontWeight:700,color:"#e8e8f0",marginBottom:".45rem"}}>{m.label}</div>
            <div style={{fontSize:".8rem",color:TK.tx.mid,lineHeight:1.55,marginBottom:".8rem",display:"-webkit-box",WebkitLineClamp:4,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{m.cardDesc||m.desc||m.type}</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:".3rem"}}>
              {(m.tags||[]).slice(0,3).map(tg=><span key={tg} style={{fontSize:".6rem",padding:".18rem .5rem",background:`${m.catHex}18`,border:`1px solid ${m.catHex}38`,borderRadius:"5px",color:m.catHex,fontFamily:TK.mono}}>{tg}</span>)}
              {(m.tags||[]).length>3&&<span style={{fontSize:".6rem",padding:".18rem .5rem",background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.14)",borderRadius:"5px",color:TK.tx.mid,fontFamily:TK.mono}}>+{m.tags.length-3}</span>}
            </div>
          </div>
        </button>);
      })}
    </div>
    <div style={{display:"flex",justifyContent:"center",marginTop:".6rem"}}>
      {items.map((m,i)=><button key={m.id} onClick={()=>goTo(i)} aria-label={`Go to ${m.label}`} style={{width:24,height:44,display:"flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",padding:0,cursor:"pointer"}}><span style={{width:i===idx?18:7,height:7,borderRadius:"100px",background:i===idx?m.catHex:"rgba(255,255,255,.22)",transition:"width .25s ease,background-color .25s ease"}}/></button>)}
    </div>
  </div>);
}
export function FeaturedCarousel({onOpen,big,swipeOnMobile}){
  const items=featuredProjects();
  const phone=useMedia("(max-width:640px)");
  const[idx,setIdx]=useState(0);
  const[hoverIdx,setHoverIdx]=useState(null);
  const wheelLock=useRef(false);
  const stageRef=useRef(null);
  const[cardH,setCardH]=useState(0);
  useEffect(()=>{
    const st=stageRef.current;if(!st||typeof ResizeObserver==="undefined")return;
    const measure=()=>{let h=0;st.querySelectorAll("[data-fc-card]").forEach(c=>{h=Math.max(h,c.offsetHeight);});setCardH(h);};
    const ro=new ResizeObserver(measure);st.querySelectorAll("[data-fc-card]").forEach(c=>ro.observe(c));measure();
    return()=>ro.disconnect();
  });
  const reduce=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if(!items.length)return null;
  if(swipeOnMobile&&phone)return <SwipeCarousel items={items} onOpen={onOpen}/>;
  const n=items.length;
  const go=d=>setIdx(i=>(i+d+n)%n);
  const onWheel=e=>{
    if(reduce)return;
    const d=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX;
    if(Math.abs(d)<8)return;
    e.preventDefault();
    if(wheelLock.current)return;
    wheelLock.current=true;
    go(d>0?1:-1);
    setTimeout(()=>{wheelLock.current=false;},420);
  };
  const cardW=big?"clamp(280px,42vw,460px)":"clamp(250px,22vw,360px)";
  return(<div style={{position:"relative",width:"100%"}}>
    <div ref={stageRef} onWheel={onWheel} style={{position:"relative",height:cardH?cardH+72:big?"calc(clamp(430px,58vh,540px) + 64px)":"calc(clamp(430px,52vh,520px) + 64px)",margin:"-32px max(-60px,-4vw)",padding:"0 min(60px,4vw)",display:"flex",alignItems:"center",justifyContent:"center",perspective:"1400px",overflow:"visible",boxSizing:"border-box"}}>
      {items.map((m,i)=>{
        let off=i-idx;if(off>n/2)off-=n;if(off<-n/2)off+=n;
        const abs=Math.abs(off),center=off===0;
        const hovered=hoverIdx===i&&abs<=1;
        const thumb=m.thumbnail||m.imgs?.[0]?.src||m.categories?.[0]?.imgs?.[0]?.src||m.categories?.[0]?.subcategories?.[0]?.imgs?.[0]?.src||null;
        const style=reduce
          ? {opacity:center?1:0,pointerEvents:center?"auto":"none",transform:"none"}
          : {transform:`translateX(${abs<=1?off*CF.sideX:Math.sign(off)*CF.sideX*.45}%) translateY(${hovered?-14:0}px) scale(${center?(hovered?1.03:1):abs===1?CF.sideScale*(hovered?1.05:1):.68})`,
             opacity:center?1:abs===1?CF.sideOp:CF.farOp,
             zIndex:20-abs,
             pointerEvents:abs>1?"none":"auto",
             filter:"none"};
        return(<button key={m.id} onClick={()=>center?onOpen(m):setIdx(i)} onMouseEnter={()=>setHoverIdx(i)} onMouseLeave={()=>setHoverIdx(h=>h===i?null:h)} data-fc-card="" aria-label={center?`Open ${m.label}`:`Show ${m.label}`} style={{position:"absolute",width:cardW,textAlign:"left",background:"#0d0d18",border:`1px solid ${m.catHex}${hovered?"88":"44"}`,borderRadius:"18px",overflow:"hidden",cursor:"pointer",padding:0,boxShadow:hovered?`0 20px 50px rgba(0,0,0,.6),0 0 0 1px ${m.catHex}88,0 0 28px ${m.catHex}40`:center?"0 30px 70px rgba(0,0,0,.7)":"0 16px 40px rgba(0,0,0,.6)",transition:"transform .28s cubic-bezier(.2,.9,.3,1),opacity .25s ease,box-shadow .2s ease,border-color .2s ease",...style}}>
          <div style={{width:"100%",aspectRatio:"16/10",background:"rgba(255,255,255,.04)",overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center"}}>
            {thumb?<img src={thumb} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.2rem"}}>{m.icon}</span>}
          </div>
          <div style={{padding:big?"1.15rem 1.3rem 1.4rem":"1rem 1.15rem 1.25rem"}}>
            <div style={{fontSize:".58rem",color:m.catHex,fontFamily:TK.mono,letterSpacing:".18em",marginBottom:".4rem"}}>{m.catLabel.toUpperCase()}</div>
            <div style={{fontSize:big?"1.1rem":".98rem",fontWeight:700,color:"#e8e8f0",marginBottom:".45rem"}}>{m.label}</div>
            <div style={{fontSize:".76rem",color:TK.tx.mid,lineHeight:1.55,marginBottom:".8rem",display:"-webkit-box",WebkitLineClamp:4,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{m.cardDesc||m.desc||m.type}</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:".3rem"}}>
              {(m.tags||[]).slice(0,3).map(tg=><span key={tg} style={{fontSize:".58rem",padding:".18rem .5rem",background:`${m.catHex}18`,border:`1px solid ${m.catHex}38`,borderRadius:"5px",color:m.catHex,fontFamily:TK.mono}}>{tg}</span>)}
              {(m.tags||[]).length>3&&<span style={{fontSize:".58rem",padding:".18rem .5rem",background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.14)",borderRadius:"5px",color:TK.tx.mid,fontFamily:TK.mono}}>+{m.tags.length-3}</span>}
            </div>
          </div>
        </button>);
      })}
      <button onClick={()=>go(-1)} aria-label="Previous project" className="pf-btn" style={{position:"absolute",left:"1%",zIndex:30,width:42,height:42,borderRadius:"50%",background:"rgba(10,10,20,.8)",border:"1px solid rgba(255,255,255,.18)",color:"#e8e8f0",cursor:"pointer",fontSize:"1.3rem",display:"flex",alignItems:"center",justifyContent:"center"}}>‹</button>
      <button onClick={()=>go(1)} aria-label="Next project" className="pf-btn" style={{position:"absolute",right:"1%",zIndex:30,width:42,height:42,borderRadius:"50%",background:"rgba(10,10,20,.8)",border:"1px solid rgba(255,255,255,.18)",color:"#e8e8f0",cursor:"pointer",fontSize:"1.3rem",display:"flex",alignItems:"center",justifyContent:"center"}}>›</button>
    </div>
    <div style={{display:"flex",gap:".45rem",justifyContent:"center",marginTop:"1rem"}}>
      {items.map((m,i)=><button key={m.id} onClick={()=>setIdx(i)} aria-label={`Go to ${m.label}`} style={{width:i===idx?22:7,height:7,borderRadius:"100px",background:i===idx?m.catHex:"rgba(255,255,255,.22)",border:"none",cursor:"pointer",transition:"all .3s",padding:0}}/>)}
    </div>
    <p style={{textAlign:"center",fontSize:".72rem",color:"rgba(232,232,240,.45)",margin:".8rem 0 0"}}>Click a project to see more details</p>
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

export function Header({onHome,onAbout,onProjects,onContact}){
  const c=STAR.hex;
  const[menuOpen,setMenuOpen]=useState(false);
  const items=[["Home",onHome],["About me",onAbout],["Projects",onProjects],["Contact",onContact]];
  const go=fn=>{setMenuOpen(false);fn();};
  return(<div style={{position:"fixed",top:0,left:0,right:0,zIndex:180,background:"linear-gradient(180deg,rgba(5,5,14,.82) 0%,rgba(5,5,14,.55) 65%,transparent 100%)",backdropFilter:"blur(14px)",WebkitBackdropFilter:"blur(14px)",borderBottom:`1px solid ${c}1f`,pointerEvents:"none"}}>
    <div style={{maxWidth:1500,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",gap:"2rem",padding:"1rem clamp(1.5rem,5vw,3.5rem)"}}>
      <div style={{fontFamily:TK.sans,fontWeight:700,fontSize:"1.08rem",color:"#f2f2f7",letterSpacing:".02em",pointerEvents:"auto",textShadow:`0 0 22px ${c}33`,whiteSpace:"nowrap"}}>Jordi Altisèn</div>
      <nav className="hdr-nav-desktop" style={{display:"flex",alignItems:"center",gap:"clamp(.4rem,1.6vw,1.4rem)",pointerEvents:"auto"}}>
        {items.map(([label,fn])=>(
          <button key={label} onClick={fn} className="pf-btn hdr-link" style={{background:"none",border:"none",borderRadius:"6px",padding:".45rem .3rem",color:"rgba(232,232,240,.78)",cursor:"pointer",fontSize:".84rem",fontFamily:TK.sans,fontWeight:600,letterSpacing:".01em",whiteSpace:"nowrap",position:"relative"}}>{label}</button>
        ))}
      </nav>
      <button aria-label={menuOpen?"Close menu":"Open menu"} onClick={()=>setMenuOpen(o=>!o)} className="hdr-burger" style={{display:"none",pointerEvents:"auto",background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.16)",borderRadius:"8px",width:38,height:38,color:"#e8e8f0",cursor:"pointer",fontSize:"1.1rem",flexShrink:0}}>{menuOpen?"✕":"☰"}</button>
    </div>
    {menuOpen&&<nav className="hdr-nav-mobile" style={{pointerEvents:"auto",display:"flex",flexDirection:"column",padding:"0 clamp(1.5rem,5vw,3.5rem) 1rem",background:"rgba(5,5,14,.96)",backdropFilter:"blur(14px)",borderBottom:`1px solid ${c}1f`}}>
      {items.map(([label,fn])=>(
        <button key={label} onClick={()=>go(fn)} className="pf-btn" style={{background:"none",border:"none",textAlign:"left",padding:".75rem .2rem",color:"rgba(232,232,240,.85)",cursor:"pointer",fontSize:".92rem",fontFamily:TK.sans,fontWeight:600,borderTop:"1px solid rgba(255,255,255,.06)"}}>{label}</button>
      ))}
    </nav>}
  </div>);
}

export function QuickNav({open,onClose,onSelectProject,filter,onFilterChange,jumpToAll}){
  const[visible,setVisible]=useState(open);
  const[closing,setClosing]=useState(false);
  const dlgRef=useDialog(onClose);
  const gridRef=useRef(null);
  useEffect(()=>{
    if(open&&jumpToAll){const t=setTimeout(()=>{gridRef.current?.scrollIntoView({behavior:"auto",block:"start"});},60);return()=>clearTimeout(t);}
  },[open,jumpToAll]);
  useEffect(()=>{
    if(open){setVisible(true);setClosing(false);}
    else if(visible){setClosing(true);const t=setTimeout(()=>{setVisible(false);setClosing(false);},400);return()=>clearTimeout(t);}
  },[open]);
  if(!visible)return null;
  const cats=PLANETS.filter(p=>p.moons.length>0);
  const active=filter||"all";
  const shown=active==="all"?cats:cats.filter(p=>p.id===active);
  const pill=(id,label,icon,hex)=>(<button key={id} onClick={()=>onFilterChange(id)} style={{display:"flex",alignItems:"center",gap:".4rem",padding:".5rem 1.05rem",background:active===id?`${hex}22`:"rgba(255,255,255,.04)",border:`1px solid ${active===id?hex+"77":"rgba(255,255,255,.12)"}`,borderRadius:"100px",color:active===id?hex:"rgba(232,232,240,.6)",cursor:"pointer",fontSize:".76rem",fontWeight:600,fontFamily:TK.sans,whiteSpace:"nowrap"}} className="pill-a">{label}</button>);
  const actCat=cats.find(p=>p.id===active);
  const aC=actCat?.hex||STAR.hex;
  const pat=actCat?patFor(actCat.id,aC):{};
  return(<div ref={dlgRef} role="dialog" aria-modal="true" aria-label="All projects" tabIndex={-1} className="qn-scroll" style={{position:"fixed",inset:0,zIndex:250,background:"rgba(5,5,13,.98)",backdropFilter:"blur(18px)",overflowY:"auto",overflowX:"hidden",animation:closing?"modalOut .38s ease forwards":"modalIn .4s cubic-bezier(.16,1,.3,1) both",fontFamily:TK.sans,outline:"none"}}>
    <div style={{position:"fixed",inset:0,pointerEvents:"none",transition:"opacity .5s ease,background .5s ease",opacity:actCat?1:.5,background:actCat?`radial-gradient(ellipse at 50% 0%,${aC}1f,transparent 62%)`:"radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.03),transparent 62%)"}}/>
    <div style={{position:"fixed",inset:0,pointerEvents:"none",opacity:actCat?.6:.2,transition:"opacity .5s ease",...(actCat?pat:patFor("props",STAR.hex))}}/>
    <SpaceBg c={aC} fixed/>
    <div style={{position:"sticky",top:0,zIndex:3,background:"linear-gradient(180deg,rgba(5,5,13,.97),rgba(5,5,13,.85))",backdropFilter:"blur(14px)",borderBottom:"1px solid rgba(255,255,255,.07)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"1.3rem clamp(1.2rem,4vw,3rem) 1rem"}}>
        <div style={{textAlign:"center",flex:1}}>
          <div style={{fontSize:"1.25rem",fontWeight:700,color:"#e8e8f0"}}>All Projects</div>
          <div style={{fontSize:".66rem",color:"rgba(232,232,240,.4)",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".08em",marginTop:".2rem"}}>Click any project to see the full case study</div>
        </div>
        <button onClick={onClose} style={{position:"absolute",right:"clamp(1.2rem,4vw,3rem)",background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.18)",color:"#e8e8f0",width:40,height:40,borderRadius:"50%",cursor:"pointer",fontSize:"1.2rem",flexShrink:0}}>✕</button>
      </div>
      <div style={{display:"flex",gap:".55rem",flexWrap:"wrap",justifyContent:"center",padding:"0 clamp(1.2rem,4vw,3rem) 1.15rem"}}>
        {pill("all","All",null,STAR.hex)}
        {cats.map(p=>pill(p.id,p.label,p.icon,p.hex))}
      </div>
    </div>
    <div style={{position:"relative",zIndex:1,padding:"2.2rem clamp(1.2rem,4vw,3rem) 4rem",maxWidth:1360,margin:"0 auto"}}>
      {active==="all"&&(<div style={{marginBottom:"3.5rem"}}>
        <div style={{textAlign:"center",marginBottom:"1.6rem"}}>
          <div style={{fontSize:"clamp(1.2rem,2.4vw,1.7rem)",fontWeight:700,color:"#e8e8f0",marginBottom:".4rem"}}>Featured Projects</div>
          <div style={{fontSize:".64rem",color:TK.tx.lo,fontFamily:TK.mono,letterSpacing:".24em"}}>THE WORK THAT BEST REPRESENTS ME</div>
        </div>
        <FeaturedCarousel big onOpen={onSelectProject}/>
        <div style={{display:"flex",alignItems:"center",gap:"1rem",margin:"3rem 0 0"}}>
          <div style={{flex:1,height:1,background:"rgba(255,255,255,.09)"}}/>
          <div ref={gridRef} style={{fontSize:".64rem",color:TK.tx.lo,fontFamily:TK.mono,letterSpacing:".24em",whiteSpace:"nowrap",scrollMarginTop:"120px"}}>ALL PROJECTS</div>
          <div style={{flex:1,height:1,background:"rgba(255,255,255,.09)"}}/>
        </div>
      </div>)}
      {active==="all"?(
        <div className="qn-grid" style={{display:"grid",gap:"1.2rem"}}>
          {cats.flatMap(p=>p.moons.map(m=>({...m,_catHex:p.hex}))).sort((a,b)=>{
            const ai=ALL_PROJECTS_ORDER.indexOf(a.id),bi=ALL_PROJECTS_ORDER.indexOf(b.id);
            if(ai===-1&&bi===-1)return 0;
            if(ai===-1)return 1;
            if(bi===-1)return -1;
            return ai-bi;
          }).map((m,i)=>{
            const thumb=m.thumbnail||m.imgs?.[0]?.src||m.categories?.[0]?.imgs?.[0]?.src||m.categories?.[0]?.subcategories?.[0]?.imgs?.[0]?.src||null;
            return(<button key={m.id} className="qn-item" onClick={()=>onSelectProject(m)} style={{"--c":m.hex,textAlign:"left",background:"rgba(255,255,255,.025)",border:`1px solid ${m.hex}28`,borderRadius:"14px",overflow:"hidden",cursor:"pointer",display:"flex",flexDirection:"column",padding:0,animation:`cardIn .6s cubic-bezier(.16,1,.3,1) ${Math.min(i*.045,.5)}s both`}}>
              <div style={{height:4,background:`linear-gradient(90deg,${m.hex},${m.hex}55)`,flexShrink:0}}/>
              <div style={{width:"100%",aspectRatio:"16/10",background:"rgba(255,255,255,.04)",overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center"}}>
                {thumb?<img src={thumb} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.1rem"}}>{m.icon}</span>}
              </div>
              <div style={{padding:"1rem 1.15rem 1.2rem"}}>
                <div style={{fontSize:".95rem",fontWeight:700,color:"#e8e8f0",marginBottom:".35rem"}}>{m.label}</div>
                <div style={{fontSize:".73rem",color:"rgba(232,232,240,.55)",lineHeight:1.55,marginBottom:".75rem",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{m.cardDesc||m.desc||m.type}</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:".32rem"}}>
                  {(m.tags||[]).slice(0,4).map(tg=><span key={tg} style={{fontSize:".6rem",padding:".2rem .5rem",background:`${m.hex}14`,border:`1px solid ${m.hex}33`,borderRadius:"5px",color:m.hex,fontFamily:"'JetBrains Mono',monospace"}}>{tg}</span>)}
                </div>
              </div>
            </button>);
          })}
        </div>
      ):shown.map(p=>(
        <div key={p.id} style={{marginBottom:"2.8rem"}}>
          <div className="qn-grid" style={{display:"grid",gap:"1.2rem"}}>
            {p.moons.map((m,i)=>{
              const thumb=m.thumbnail||m.imgs?.[0]?.src||m.categories?.[0]?.imgs?.[0]?.src||m.categories?.[0]?.subcategories?.[0]?.imgs?.[0]?.src||null;
              return(<button key={m.id} className="qn-item" onClick={()=>onSelectProject(m)} style={{"--c":m.hex,textAlign:"left",background:"rgba(255,255,255,.025)",border:`1px solid ${m.hex}28`,borderRadius:"14px",overflow:"hidden",cursor:"pointer",display:"flex",flexDirection:"column",padding:0,animation:`cardIn .6s cubic-bezier(.16,1,.3,1) ${Math.min(i*.045,.5)}s both`}}>
                <div style={{height:4,background:`linear-gradient(90deg,${m.hex},${m.hex}55)`,flexShrink:0}}/>
                <div style={{width:"100%",aspectRatio:"16/10",background:"rgba(255,255,255,.04)",overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  {thumb?<img src={thumb} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.1rem"}}>{m.icon}</span>}
                </div>
                <div style={{padding:"1rem 1.15rem 1.2rem"}}>
                  <div style={{fontSize:".95rem",fontWeight:700,color:"#e8e8f0",marginBottom:".35rem"}}>{m.label}</div>
                  <div style={{fontSize:".73rem",color:"rgba(232,232,240,.55)",lineHeight:1.55,marginBottom:".75rem",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{m.cardDesc||m.desc||m.type}</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:".32rem"}}>
                    {(m.tags||[]).slice(0,4).map(tg=><span key={tg} style={{fontSize:".6rem",padding:".2rem .5rem",background:`${m.hex}14`,border:`1px solid ${m.hex}33`,borderRadius:"5px",color:m.hex,fontFamily:"'JetBrains Mono',monospace"}}>{tg}</span>)}
                  </div>
                </div>
              </button>);
            })}
          </div>
        </div>
      ))}
    </div>
  </div>);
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
export function SecReveal({children,root}){
  const ref=useRef(null);
  const[on,setOn]=useState(false);
  useEffect(()=>{
    const el=ref.current;if(!el)return;
    const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){setOn(true);io.unobserve(e.target);}});},{root:root?.current||null,rootMargin:"0px 0px -14% 0px",threshold:.12});
    io.observe(el);return()=>io.disconnect();
  },[root]);
  return <div ref={ref} className={`sec-rv${on?" on":""}`}>{children}</div>;
}

export function SecTitle({t,c}){
  return(<div style={{display:"flex",alignItems:"center",gap:"1rem",marginBottom:"1.5rem",justifyContent:"center"}}>
    <div style={{flex:1,maxWidth:120,height:1,background:`linear-gradient(90deg,transparent,${c}44)`}}/>
    <div style={{fontSize:".64rem",color:"rgba(232,232,240,.45)",fontFamily:"'JetBrains Mono',monospace",letterSpacing:".32em",whiteSpace:"nowrap"}}>{t}</div>
    <div style={{flex:1,maxWidth:120,height:1,background:`linear-gradient(90deg,${c}44,transparent)`}}/>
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
