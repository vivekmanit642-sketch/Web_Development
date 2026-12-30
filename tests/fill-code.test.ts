import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blanksFor, filledSource, isComplete } from '../src/fill-code.ts'
import { webTasks } from '../src/webAcademy.ts'

test('all 150 existing tasks have three reversible fill levels',()=>{
  assert.equal(webTasks.length,150)
  for(const task of webTasks) {
    let previous=0
    for(const level of [1,2,3] as const) {
      const blanks=blanksFor(task.source,level)
      assert.ok(blanks.length>=previous && blanks.length>0,task.title)
      previous=blanks.length
      assert.equal(isComplete(blanks,{}),false)
      const answers=Object.fromEntries(blanks.map(b=>[b.id,b.answer]))
      assert.equal(isComplete(blanks,answers),true)
      assert.equal(filledSource(task.source,blanks,answers),task.source)
      answers[0]='wrong'
      assert.equal(isComplete(blanks,answers),false)
    }
  }
})
