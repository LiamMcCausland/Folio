import React,{useEffect,useId,useState} from 'react';

// Mermaid is loaded lazily so it only ships when a diagram is actually rendered.
export default function Mermaid({chart,theme}){
 const [svg,setSvg]=useState('');
 const baseId=useId().replace(/[^a-zA-Z0-9]/g,'');
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const mermaid=(await import('mermaid')).default;
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:theme==='light'?'default':'dark'});
    const {svg}=await mermaid.render('mermaid-'+baseId,chart.trim());
    if(active)setSvg(svg);
   }catch(e){
    if(active)setSvg('');
   }
  })();
  return()=>{active=false;};
 },[chart,theme,baseId]);
 if(!svg)return <pre className="mermaid-fallback"><code>{chart}</code></pre>;
 return <div className="mermaid" dangerouslySetInnerHTML={{__html:svg}}/>;
}
