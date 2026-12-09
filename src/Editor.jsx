import React,{useEffect,useRef,forwardRef,useImperativeHandle} from 'react';
import {EditorView,keymap,lineNumbers,highlightActiveLine,drawSelection} from '@codemirror/view';
import {EditorState} from '@codemirror/state';
import {markdown} from '@codemirror/lang-markdown';
import {syntaxHighlighting,HighlightStyle} from '@codemirror/language';
import {tags} from '@lezer/highlight';
const colors=HighlightStyle.define([{tag:tags.heading,color:'var(--syntax-heading)',fontWeight:'700'},{tag:tags.processingInstruction,color:'var(--syntax-marker)'},{tag:tags.monospace,color:'var(--syntax-code)',backgroundColor:'var(--field)',borderRadius:'4px'},{tag:tags.strong,fontWeight:'700',color:'var(--syntax-heading)'},{tag:tags.emphasis,fontStyle:'italic'},{tag:tags.link,color:'var(--accent)',textDecoration:'underline'},{tag:tags.url,color:'var(--accent)'},{tag:tags.quote,color:'var(--syntax-marker)'},{tag:tags.list,color:'var(--syntax-marker)'}]);
export default forwardRef(function Editor({value,onChange},ref){const host=useRef(),view=useRef(),callback=useRef(onChange);callback.current=onChange;
useImperativeHandle(ref,()=>({get selectionStart(){return view.current?.state.selection.main.from||0},get selectionEnd(){return view.current?.state.selection.main.to||0},focus(){view.current?.focus()},setSelectionRange(from,to){view.current?.dispatch({selection:{anchor:from,head:to}})}}));
useEffect(()=>{view.current=new EditorView({parent:host.current,state:EditorState.create({doc:value,extensions:[lineNumbers(),highlightActiveLine(),drawSelection(),markdown(),syntaxHighlighting(colors),EditorView.lineWrapping,EditorView.contentAttributes.of({'aria-label':'Markdown editor',role:'textbox','aria-multiline':'true',spellcheck:'false'}),keymap.of([{key:'Tab',run:v=>{v.dispatch(v.state.replaceSelection('  '));return true;}}]),EditorView.updateListener.of(u=>{if(u.docChanged)callback.current(u.state.doc.toString())})]})});return()=>view.current.destroy()},[]);
// Keep the editor in sync when the active note changes outside CodeMirror.
useEffect(()=>{const v=view.current;if(v&&v.state.doc.toString()!==value)v.dispatch({changes:{from:0,to:v.state.doc.length,insert:value}})},[value]);return <div className="code-editor" ref={host}/>});
