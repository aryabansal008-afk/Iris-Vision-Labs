"use client";

import { Check, ChevronDown, Globe2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { AssistantLocale } from "../assistant-language";
import s from "./scan-experience.module.css";

const options = [["en","English"],["hi","हिन्दी"]] as const;
export function ClinicLanguage({locale,onChange}:{locale:AssistantLocale;onChange:(v:AssistantLocale)=>void}) {
  const id = useId(), root = useRef<HTMLDivElement>(null);
  const [open,setOpen] = useState(false);
  const selected = locale === "hi" ? 1 : 0;
  const [active,setActive] = useState(selected);
  const choose = (index:number) => {onChange(options[index][0]); setOpen(false);};
  useEffect(()=>{
    if (!open) return;
    const outside = (e:PointerEvent) => {if (!root.current?.contains(e.target as Node)) setOpen(false);};
    document.addEventListener("pointerdown",outside);
    return ()=>document.removeEventListener("pointerdown",outside);
  },[open]);
  return <div ref={root} className={s.lang} onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);}}>
    <button type="button" role="combobox" aria-label={`Assistant reply language, ${options[selected][1]}`} aria-expanded={open} aria-controls={id} aria-activedescendant={open?`${id}-${active}`:undefined}
      onClick={()=>{setActive(selected);setOpen(!open);}} onKeyDown={e=>{
        if (["ArrowDown","ArrowUp","Home","End"].includes(e.key)) {
          e.preventDefault(); setActive(e.key==="Home"?0:e.key==="End"?1:open?1-active:selected); setOpen(true);
        } else if(open && ["Enter"," "].includes(e.key)){e.preventDefault(); choose(active);}
        else if(e.key==="Escape"){setOpen(false);}
      }}>
      <Globe2 size={17}/><span><small>Assistant reply language</small><b>{options[selected][1]}</b></span><ChevronDown size={14}/>
    </button>
    <div id={id} role="listbox" aria-label="Assistant reply language" inert={!open} data-open={open} className={s.options}>
      {options.map(([code,name],i)=><div key={code} role="option" id={`${id}-${i}`} aria-selected={locale===code} data-active={i===active} onPointerMove={()=>setActive(i)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}>
        <span>{name}{code==="hi" && <small>AI generated, pending clinical review</small>}</span>{locale===code && <Check size={16}/>}
      </div>)}
    </div>
  </div>;
}
