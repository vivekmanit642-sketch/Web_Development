import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chapterNames} from '../src/coding-catalog.ts'
import {codingLesson,languages} from '../src/coding-lab.ts'
import {codeBlocksFor} from '../src/programs.ts'
import {blanksFor,filledSource,isComplete} from '../src/fill-code.ts'
test('all 600 programs have source, sample output, blocks and all three fill levels',()=>{
  assert.equal(chapterNames.length,15)
  let n=0
  for(const lang of languages)for(let c=0;c<15;c++)for(let i=0;i<10;i++){
    const e=codingLesson(lang,c,i)
    assert.ok(e.title&&e.concept&&e.samples.length)
    for(const sample of e.samples){
      assert.ok(sample.code.trim())
      assert.equal(typeof sample.output,'string')
      assert.equal(codeBlocksFor(sample.code,'Medium').map(b=>b.source).join('').trim(),sample.code.trim())
    }
    const code=e.samples[0].code
    let prev=0
    for(const level of [1,2,3] as const){
      const b=blanksFor(code,level,true), answers=Object.fromEntries(b.map(x=>[x.id,x.answer]))
      assert.ok(b.length>=prev&&b.length>0,lang+' '+e.title);prev=b.length
      assert.ok(isComplete(b,answers));assert.equal(filledSource(code,b,answers),code)
    }
    n++
  }
  assert.equal(n,600)
})
