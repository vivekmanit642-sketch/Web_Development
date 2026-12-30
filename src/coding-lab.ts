import { chapterNames, entries } from './coding-catalog.ts'
import { createCanonicalProgram, experimentCatalog, codeBlocksFor, type ProgramLanguage } from './programs.ts'
import { blanksFor, filledSource, isComplete, type FillLevel } from './fill-code.ts'

export const languages: ProgramLanguage[] = ['C','C++','Java','Python']
export function codingLesson(language:ProgramLanguage,chapter:number,index:number) {
  if(chapter===0) {
    const e=experimentCatalog[index]
    return {title:e.title,concept:e.description,steps:[e.description],samples:[{label:'Default sample',code:createCanonicalProgram(language,index),input:e.inputs.join('\n'),output:e.expectedOutput}]}
  }
  const e=entries[String(chapter+1)][index]
  return {title:e.title,concept:e.concept,steps:e.steps,samples:e.cases.map(c=>({label:c[2],code:e.templates[languages.indexOf(language)].split('@').join(c[0]),input:'',output:c[1]}))}
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
type Mode='Blocks'|'Learn'|'Fill Code'|'Simulation'
export function openCodingLab(root:HTMLElement, initial:ProgramLanguage, back:()=>void) {
  let language=initial, chapter=0, index=0, mode:Mode='Blocks', level:FillLevel=1, line=0, sample=0
  let answers:Record<number,string>={}, hints:Record<number,boolean>={}, accepted:number[]=[], active=0, output='', editor=''
  const reset=()=>{answers={};hints={};accepted=[];active=0;output='';line=0;sample=0;editor=''}
  const options=(items:string[],chosen:number)=>items.map((v,i)=>`<option value="${i}" ${i===chosen?'selected':''}>${esc(v)}</option>`).join('')
  const explain=(s:string,concept:string)=>{
    if(/^\s*#include|^\s*import\b/.test(s))return 'Import the header or library required by this program.'
    if(/\b(for|while)\b/.test(s))return 'Repeat the statements while the loop condition holds.'
    if(/\b(if|else)\b/.test(s))return 'Choose a branch according to the condition.'
    if(/printf|println|cout|\bprint\(|\bputs\(/.test(s))return 'Display the computed value on the console.'
    if(/scanf|\bcin\b|Scanner|input\(/.test(s))return 'Read the sample input.'
    if(/\breturn\b/.test(s))return 'Return the value or exit from this function.'
    if(/^[\s{};]*$/.test(s))return 'Separate or close the program block.'
    return concept
  }
  const render=()=>{
    const e=codingLesson(language,chapter,index), current=e.samples[sample], source=current.code
    const blanks=blanksFor(source,level,true), blocks=codeBlocksFor(source,'Medium')
    const count=blanks.filter(b=>answers[b.id]===b.answer).length, done=isComplete(blanks,answers)
    const lines=source.split('\n')
    const fillLines=lines.map((s,i)=>{let pos=0, html='';for(const b of blanks.filter(b=>b.line===i)){html+=esc(s.slice(pos,b.start));const val=answers[b.id]||'', exact=val===b.answer;html+=`<span class="fill-slot"><input data-cblank="${b.id}" value="${esc(val)}" aria-label="Blank ${b.id+1}" autocomplete="off" spellcheck="false" ${level===1?'readonly':''} class="${exact?'fill-correct':''}" style="width:${Math.min(22,Math.max(5,b.answer.length+2))}ch"><span class="fill-feedback" data-cfeedback="${b.id}" ${exact||!val||level===1?'hidden':''}>${!exact&&level!==1?[...val].map((c,j)=>`<span class="${c===b.answer[j]?'letter-correct':'letter-wrong'}">${esc(c)}</span>`).join(''):''}</span><small data-chint="${b.id}" class="fill-hint" ${!hints[b.id]||exact?'hidden':''}>${hints[b.id]&&!exact?esc(b.answer):''}</small></span>`;pos=b.end}return `<div class="fill-line"><span class="fill-number">${i+1}</span><code>${html+esc(s.slice(pos))}</code></div>`}).join('')
    const blockList=blocks.map((b,i)=>({b,i,key:Math.random()})).filter(x=>!accepted.includes(x.i)).sort((a,b)=>a.key-b.key).map(({b,i})=>`<button class="secondary" data-cblock="${i}"><code>${esc(b.label)}</code></button>`).join('')
    const available=blanks.map(b=>({b,key:Math.random()})).sort((a,b)=>a.key-b.key).map(({b})=>`<button class="secondary" data-cword="${b.id}">${esc(b.answer)}</button>`).join('')
    root.innerHTML=`<main class="app-shell"><header class="topbar"><div class="brand"><div class="brand-logo">&lt;/&gt;</div><div><div class="brand-title">Code With Vivek</div><div class="brand-subtitle">Programming Virtual Lab</div></div></div><div class="nav-controls"><label>Technology<select id="c-language"><option value="web">Web Development</option>${languages.map(l=>`<option value="${l}" ${language===l?'selected':''}>${l}</option>`).join('')}</select></label><label>Chapter<select id="c-chapter">${options(chapterNames,chapter)}</select></label><label>Experiment<select id="c-index">${options(Array.from({length:10},(_,i)=>codingLesson(language,chapter,i).title),index)}</select></label></div></header><nav class="tabs" aria-label="Learning sections">${(['Blocks','Learn','Fill Code','Simulation'] as Mode[]).map(m=>`<button data-cmode="${m}" class="${mode===m?'active':''}">${m}</button>`).join('')}</nav><div class="content"><section class="panel fill-code coding-lab"><div class="panel-heading"><h2>${esc(e.title)}</h2><span>Chapter ${chapter+1} · Experiment ${index+1}</span></div>
    ${mode==='Blocks'?`<div class="fill-progress">${accepted.length}/${blocks.length} Blocks</div><pre class="generated-code">${esc(accepted.map(i=>blocks[i].source).join('')||'Select the first code block')}</pre><div class="coding-blocks">${blockList}</div><div class="fill-actions"><button id="c-reset" class="secondary">Reset</button><button id="c-blockhint" class="secondary">Hint</button><button id="c-run" class="primary" ${accepted.length===blocks.length?'':'disabled'}>Run</button></div>`:''}
    ${mode==='Learn'?`<div class="code-window">${lines.map((s,i)=>`<button class="code-line ${line===i?'selected':''}" data-cline="${i}"><span>${i+1}</span><code>${esc(s)}</code></button>`).join('')}</div><aside class="explanation"><strong>Line ${line+1} Explanation</strong><p>${esc(explain(lines[line],e.concept))}</p></aside><div class="line-nav"><button id="c-prev" ${line===0?'disabled':''}>Previous Line</button><button id="c-next" ${line===lines.length-1?'disabled':''}>Next Line</button><button id="c-run" class="primary">Run</button></div>`:''}
    ${mode==='Fill Code'?`<div class="fill-levels">${[1,2,3].map(n=>`<button data-clevel="${n}" class="${n===level?'primary':'secondary'}">Level ${n}</button>`).join('')}</div><div class="fill-progress"><span id="c-count">${count}/${blanks.length} Completed</span><progress id="c-progress" max="${blanks.length}" value="${count}"></progress></div><div class="fill-source">${fillLines}</div>${level===1?`<div class="fill-word-list"><strong>Available Words</strong><div>${available}</div></div>`:''}<div class="fill-actions"><button id="c-reset" class="secondary">Reset</button><button id="c-hint" class="secondary">Hint</button><button id="c-run" class="primary" ${done?'':'disabled'}>Run</button></div>`:''}
    ${mode==='Simulation'?`<label>Suggested Modifications<select id="c-sample">${options(e.samples.map(s=>s.label),sample)}</select></label><textarea id="c-editor" class="coding-editor" spellcheck="false">${esc(editor||source)}</textarea><div class="fill-actions"><button id="c-reset" class="secondary">Restore Code</button><button id="c-run" class="primary">Run</button></div>`:''}
    ${current.input?`<div><strong>Sample input</strong><pre>${esc(current.input)}</pre></div>`:''}<div class="coding-console"><strong>Console Output</strong><pre id="c-output" aria-live="polite">${esc(output||'Complete the code, then Run.')}</pre></div><small>Guided sample simulation. A live compiler is not connected; arbitrary edited code is not executed.</small></section></div></main>`
    const find=<T extends HTMLElement>(sel:string)=>root.querySelector<T>(sel)
    find<HTMLSelectElement>('#c-language')!.onchange=ev=>{const v=(ev.target as HTMLSelectElement).value;if(v==='web'){back();return}language=v as ProgramLanguage;reset();render()}
    find<HTMLSelectElement>('#c-chapter')!.onchange=ev=>{chapter=Number((ev.target as HTMLSelectElement).value);index=0;reset();render()}
    find<HTMLSelectElement>('#c-index')!.onchange=ev=>{index=Number((ev.target as HTMLSelectElement).value);reset();render()}
    root.querySelectorAll<HTMLButtonElement>('[data-cmode]').forEach(b=>b.onclick=()=>{mode=b.dataset.cmode as Mode;reset();render()})
    const setOutput=(s:string)=>{output=s;find('#c-output')!.textContent=s}
    const refresh=()=>{
      for(const b of blanks){const inp=find<HTMLInputElement>(`[data-cblank="${b.id}"]`)!;const val=answers[b.id]||'', exact=val===b.answer;if(inp.value!==val)inp.value=val;inp.classList.toggle('fill-correct',exact);const fb=find(`[data-cfeedback="${b.id}"]`)!;fb.innerHTML=level!==1&&!exact?[...val].map((c,j)=>`<span class="${c===b.answer[j]?'letter-correct':'letter-wrong'}">${esc(c)}</span>`).join(''):'';fb.hidden=!fb.textContent;const h=find(`[data-chint="${b.id}"]`)!;h.hidden=exact||!hints[b.id];h.textContent=h.hidden?'':b.answer}
      const n=blanks.filter(b=>answers[b.id]===b.answer).length,complete=isComplete(blanks,answers);find('#c-count')!.textContent=`${n}/${blanks.length} Completed`;const p=find<HTMLProgressElement>('#c-progress')!;p.value=n;p.classList.toggle('complete',complete);find<HTMLButtonElement>('#c-run')!.disabled=!complete;find<HTMLButtonElement>('#c-hint')!.disabled=complete
      root.querySelectorAll<HTMLButtonElement>('[data-cword]').forEach(btn=>{const b=blanks[Number(btn.dataset.cword)];const matching=blanks.filter(x=>x.answer===b.answer);btn.disabled=matching.indexOf(b)<matching.filter(x=>answers[x.id]===x.answer).length})
    }
    root.querySelectorAll<HTMLButtonElement>('[data-clevel]').forEach(b=>b.onclick=()=>{level=Number(b.dataset.clevel) as FillLevel;reset();render()})
    root.querySelectorAll<HTMLInputElement>('[data-cblank]').forEach(inp=>{inp.onfocus=()=>{active=Number(inp.dataset.cblank)};inp.oninput=()=>{answers[Number(inp.dataset.cblank)]=inp.value;setOutput('Complete the code, then Run.');refresh()}})
    root.querySelectorAll<HTMLButtonElement>('[data-cword]').forEach(b=>b.onclick=()=>{if(blanks[active]&&answers[active]===blanks[active].answer)active=blanks.find(x=>answers[x.id]!==x.answer)?.id??active;answers[active]=blanks[Number(b.dataset.cword)].answer;if(answers[active]===blanks[active].answer)active=blanks.find(x=>answers[x.id]!==x.answer)?.id??active;refresh()})
    root.querySelectorAll<HTMLButtonElement>('[data-cblock]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.cblock);if(i===accepted.length){accepted.push(i);output='';render()}else setOutput('Select the next block in the correct order.')})
    root.querySelectorAll<HTMLButtonElement>('[data-cline]').forEach(b=>b.onclick=()=>{line=Number(b.dataset.cline);render()})
    find('#c-prev')?.addEventListener('click',()=>{line=Math.max(0,line-1);render()})
    find('#c-next')?.addEventListener('click',()=>{line=Math.min(lines.length-1,line+1);render()})
    find('#c-reset')?.addEventListener('click',()=>{reset();render()})
    find('#c-blockhint')?.addEventListener('click',()=>setOutput(blocks[accepted.length]?.label||'All blocks complete.'))
    find('#c-hint')?.addEventListener('click',()=>{const b=blanks.find(x=>x.id===active&&answers[x.id]!==x.answer)||blanks.find(x=>answers[x.id]!==x.answer);if(b){hints[b.id]=true;refresh()}})
    find<HTMLSelectElement>('#c-sample')?.addEventListener('change',ev=>{sample=Number((ev.target as HTMLSelectElement).value);editor='';output='';render()})
    find<HTMLTextAreaElement>('#c-editor')?.addEventListener('input',ev=>{editor=(ev.target as HTMLTextAreaElement).value})
    find('#c-run')?.addEventListener('click',()=>{
      const code=mode==='Simulation'?(find<HTMLTextAreaElement>('#c-editor')?.value??source):mode==='Fill Code'?filledSource(source,blanks,answers):mode==='Blocks'?accepted.map(i=>blocks[i].source).join(''):source
      if(mode==='Fill Code'&&!isComplete(blanks,answers)||mode==='Blocks'&&accepted.length!==blocks.length)return
      const match=e.samples.find(s=>s.code.trim()===code.trim())
      setOutput(match?match.output:'This edit is not a supported sample. Select a suggested modification or restore the code. No live compiler is connected.')
    })
    if(mode==='Fill Code')refresh()
  }
  render()
}
