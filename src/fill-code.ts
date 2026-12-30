/** Shared, source-preserving Fill Code model for every web task. */
export type FillLevel = 1 | 2 | 3
export type Blank = { id: number; line: number; start: number; end: number; answer: string }
const preferred = /^(h[1-6]|div|main|section|button|input|form|label|table|tr|td|ul|li|a|img|p|id|class|href|src|type|display|color|background|padding|margin|border|width|height|grid|flex|center|const|let|var|function|return|if|else|for|while|document|getElementById|querySelector|addEventListener|textContent|innerHTML|classList|click|alert|style|value|length|map|filter|fetch)$/i

export function blanksFor(source: string, level: FillLevel, programming = false): Blank[] {
  const candidates: Omit<Blank, 'id'>[] = []
  source.split('\n').forEach((line, index) => {
    if (/^\s*(<!doctype|<\/?html|<\/?head|<meta|<title|<\/?style>|<\/?script>|<\/?body>)/i.test(line)) return
    for (const match of line.matchAll(/[A-Za-z_$][\w$-]*/g)) {
      if (programming || preferred.test(match[0])) candidates.push({line: index, start: match.index!, end: match.index! + match[0].length, answer: match[0]})
    }
  })
  const distinct = candidates.filter((b,i,a)=>a.findIndex(x=>x.answer===b.answer)===i)
  const pool = [...distinct, ...candidates.filter(b=>!distinct.includes(b))]
  const count = level===1 ? Math.min(3,pool.length) : level===2 ? Math.min(Math.max(5,Math.ceil(pool.length/3)),12,pool.length) : pool.length
  return pool.slice(0,count).sort((a,b)=>a.line-b.line||a.start-b.start).map((b,id)=>({...b,id}))
}
export function filledSource(source: string, blanks: Blank[], answers: Record<number,string>): string {
  return source.split('\n').map((line,index)=>{
    let result=line
    for (const b of blanks.filter(b=>b.line===index).sort((a,b)=>b.start-a.start)) result=result.slice(0,b.start)+(answers[b.id]??'')+result.slice(b.end)
    return result
  }).join('\n')
}
export function isComplete(blanks: Blank[], answers: Record<number,string>): boolean {
  return blanks.length>0 && blanks.every(b=>answers[b.id]===b.answer)
}
