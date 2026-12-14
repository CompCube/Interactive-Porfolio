import { useState, useRef, useEffect, useCallback, createContext, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createPortal } from "react-dom";
import {gd,GH_USER,GH_REPO,GH_BRANCH,ghRaw,SRCSET,gh,rs,CARD_SIZES,WIDE_SIZES,TARGET_DATE,bgEnv,bgTeal,bgBlue,bgSH,bgIM,bgN,bg0,bg1,bg2,HE_CATEGORIES,STAR,CP_CATEGORIES,PLANETS,lightenHex,ALL_ITEMS,TK,FEATURED_IDS,ALL_PROJECTS_ORDER} from "./data/projects";
export {STAR,PLANETS,TK,gh,rs} from "./data/projects";
const LANGS=["ca","es","en"];
const STRINGS={
  ca:{overview:"Resum",aboutProject:"Sobre el projecte",features:"Característiques",explore:"Explorar",devProgress:"Progrés de desenvolupament",howItWorks:"Com funciona",prevSlide:"‹ Anterior",nextSlide:"Següent ›",shortVideo:"Vídeo curt",fullShowcase:"Vídeo complet",hintZoomT:"ZOOM",hintZoomD:"Roda del ratolí per acostar-te o allunyar-te.",hintMoveT:"MOURE'S",hintMoveD:"Clica i arrossega per girar la vista.",hintPlanetT:"PLANETES",hintPlanetD:"Cada planeta és una categoria de projectes.",hintMoonT:"LLUNES",hintMoonD:"Cada lluna és un projecte individual."},
  es:{overview:"Resumen",aboutProject:"Sobre el proyecto",features:"Características",explore:"Explorar",devProgress:"Progreso de desarrollo",howItWorks:"Cómo funciona",prevSlide:"‹ Anterior",nextSlide:"Siguiente ›",shortVideo:"Vídeo corto",fullShowcase:"Vídeo completo",hintZoomT:"ZOOM",hintZoomD:"Rueda del ratón para acercarte o alejarte.",hintMoveT:"MOVERSE",hintMoveD:"Haz clic y arrastra para girar la vista.",hintPlanetT:"PLANETAS",hintPlanetD:"Cada planeta es una categoría de proyectos.",hintMoonT:"LUNAS",hintMoonD:"Cada luna es un proyecto individual."},
  en:{overview:"Overview",aboutProject:"About This Project",features:"Features",explore:"Explore",devProgress:"Dev Progress",howItWorks:"How It Works",prevSlide:"‹ Prev Slide",nextSlide:"Next Slide ›",shortVideo:"Short Video",fullShowcase:"Full Showcase",hintZoomT:"ZOOM",hintZoomD:"Scroll wheel to zoom in and out.",hintMoveT:"MOVE",hintMoveD:"Click and drag to rotate the view.",hintPlanetT:"PLANETS",hintPlanetD:"Each planet is a project category.",hintMoonT:"MOONS",hintMoonD:"Each moon is an individual project."},
};
export const LangContext=createContext("en");
export const useT=()=>{const lang=useContext(LangContext);return k=>STRINGS[lang]?.[k]??STRINGS.en[k]??k;};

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

// Rendered into <body> so it always covers the whole screen, even when opened from an animated
// (transformed) section, where position:fixed would otherwise be relative to that section.
function Lightbox(props){return createPortal(<LightboxView {...props}/>,document.body);}
function LightboxView({imgs,idx,onIdx,onClose}){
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
        :showImg?<div onClick={()=>setLbOpen(true)} style={{width:"100%",height:"100%",background:cur.bg||"rgba(10,10,18,.65)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"zoom-in"}}><img {...rs(cur.src,WIDE_SIZES)} alt={cur.label||""} onError={()=>setFailed(s=>new Set(s).add(cur.src))} style={{width:"100%",height:"100%",objectFit:"contain"}}/></div>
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
          :showImg?<img {...rs(im.src,WIDE_SIZES)} alt={im.label||""} onError={()=>setFailed(s=>new Set(s).add(im.src))} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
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
        <img {...rs(gh("profile_picture.png"),"320px")} alt="Jordi Altisèn" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} onError={e=>{e.currentTarget.style.display="none";}}/>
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
    <img {...rs(im.src,WIDE_SIZES)} alt={im.label||""} loading="lazy" onLoad={e=>{const n=e.currentTarget;if(n.naturalWidth&&n.naturalHeight)setAr(`${n.naturalWidth} / ${n.naturalHeight}`);setLoaded(true);}} onError={()=>setLoaded(true)} style={{width:"100%",height:"auto",maxHeight:"78vh",objectFit:"contain",display:"block",opacity:loaded?1:0,transition:"opacity .45s ease"}}/>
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

export function ProjectPanel({project,onClose}){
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
                      (cd.imgs||[]).map((im,i)=>(<div key={i} style={{aspectRatio:"4/3",borderRadius:"10px",overflow:"hidden",border:`1px solid ${c}28`,marginBottom:i<cd.imgs.length-1?".5rem":0,background:im.bg||"rgba(255,255,255,.02)"}}>{im.src?<img {...rs(im.src,WIDE_SIZES)} alt={im.label||""} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:".62rem",color:`${c}44`,fontFamily:"'JetBrains Mono',monospace"}}>Coming soon</span></div>}</div>))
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
            {thumb?<img {...rs(thumb,CARD_SIZES)} alt="" loading="lazy" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.2rem"}}>{m.icon}</span>}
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
            {thumb?<img {...rs(thumb,CARD_SIZES)} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.2rem"}}>{m.icon}</span>}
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
        <FeaturedCarousel big swipeOnMobile onOpen={onSelectProject}/>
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
                {thumb?<img {...rs(thumb,CARD_SIZES)} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.1rem"}}>{m.icon}</span>}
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
                  {thumb?<img {...rs(thumb,CARD_SIZES)} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{fontSize:"2.1rem"}}>{m.icon}</span>}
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
