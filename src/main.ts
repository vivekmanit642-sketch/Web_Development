import './style.css'
import { openCodingLab, languages } from './coding-lab'
import type { ProgramLanguage } from './programs'
import { blanksFor, filledSource, isComplete, type FillLevel } from './fill-code'
import { levels, webTasks, type WebTask } from './webAcademy'

type Theme = 'classic' | 'dark' | 'glass' | 'game'
type Tab = 'Learn' | 'Visual' | 'Experiment' | 'Challenge' | 'Quiz' | 'Fill Code'

type ChallengeState = {
  accepted: string[]
  lives: number
  mistakes: number
  score: number
  completed: boolean
  editedCode: string
  redId?: string
}

const app = document.querySelector<HTMLDivElement>('#app')!

const themeNames: Record<Theme, string> = {
  classic: 'Classic Blue',
  dark: 'Developer Dark',
  glass: 'Modern Glass',
  game: 'Gamified Academy',
}

const load = <T>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback } catch { return fallback }
}
const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))

const state = {
  levelId: load('wa-level', 1),
  chapterId: load('wa-chapter', 1),
  taskId: load('wa-task', '1-1-1'),
  tab: load<Tab>('wa-tab', 'Learn'),
  theme: (localStorage.getItem('wa-theme') as Theme) || 'classic',
  line: 0,
  fillLevel: load<FillLevel>('wa-fill-level', 1),
  fillAnswers: load<Record<string, Record<number,string>>>('wa-fill-answers', {}),
  challenge: load<Record<string, ChallengeState>>('wa-challenges', {}),
  quiz: load<Record<string, { answers: number[]; completed: boolean }>>('wa-quizzes', {}),
  experimentValues: load<Record<string, Record<string, string>>>('wa-experiment-values', {}),
}

function getTask(): WebTask {
  return webTasks.find(task => task.id === state.taskId) || webTasks[0]
}

function ensureChallenge(task: WebTask): ChallengeState {
  if (!state.challenge[task.id]) {
    state.challenge[task.id] = { accepted: [], lives: 5, mistakes: 0, score: 0, completed: false, editedCode: task.source }
  }
  return state.challenge[task.id]
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}

function previewHtml(task: WebTask, source = task.source) {
  return source
}

function generatedCode(task: WebTask, accepted: string[]) {
  const byId = new Map(task.blocks.map(block => [block.id, block]))
  return accepted.map(id => byId.get(id)?.source || '').join('')
}

function taskSourceFromExperiment(task: WebTask) {
  const values = state.experimentValues[task.id] || {}
  const heading = values.heading || task.title
  const color = values.color || '#2563eb'
  const size = values.padding || values.width || '560'
  const css = `body { min-height:100vh; display:grid; place-items:center; background:#eff6ff; color:#172033; }\nmain { width:min(${size}px,90%); padding:${values.padding || 24}px; text-align:center; border:2px solid ${color}; border-radius:18px; background:white; box-shadow:0 12px 32px #dbeafe; }\nh1 { color:${color}; }`
  const body = `<main><h1>${escapeHtml(heading)}</h1><p>Live experiment preview</p><button id="experimentButton">Test JavaScript</button></main>`
  const js = `document.getElementById("experimentButton").addEventListener("click", () => alert("Experiment works!"));`
  return `<!doctype html>\n<html><head><meta charset="UTF-8"><style>${css}</style></head><body>${body}<script>${js}</script></body></html>`
}

function chapterForTask(task: WebTask) {
  return levels.find(level => level.id === task.levelId)?.chapters.find(chapter => chapter.id === task.chapterId)
}

function saveState() {
  save('wa-level', state.levelId)
  save('wa-chapter', state.chapterId)
  save('wa-task', state.taskId)
  save('wa-tab', state.tab)
  save('wa-challenges', state.challenge)
  save('wa-quizzes', state.quiz)
  save('wa-fill-level', state.fillLevel)
  save('wa-fill-answers', state.fillAnswers)
  save('wa-experiment-values', state.experimentValues)
  localStorage.setItem('wa-theme', state.theme)
  document.documentElement.dataset.theme = state.theme
}

function renderHeader(task: WebTask) {
  const level = levels.find(item => item.id === state.levelId)!
  const chapter = level.chapters.find(item => item.id === state.chapterId)!
  return `<header class="topbar">
    <div class="brand"><div class="brand-logo">&lt;/&gt;</div><div><div class="brand-title">Code With Vivek</div><div class="brand-subtitle">Web Development Academy</div></div></div>
    <div class="nav-controls">
      <label>Technology<select id="technologySelect"><option value="web">Web Development</option>${languages.map(l=>`<option value="${l}">${l}</option>`).join('')}</select></label>
      <label>Level<select id="levelSelect">${levels.map(item => `<option value="${item.id}" ${item.id === state.levelId ? 'selected' : ''}>${item.title}</option>`).join('')}</select></label>
      <label>Chapter<select id="chapterSelect">${level.chapters.map(item => `<option value="${item.id}" ${item.id === state.chapterId ? 'selected' : ''}>${item.id}. ${item.title}</option>`).join('')}</select></label>
      <label>Topic / Task<select id="taskSelect">${chapter.topics.map((topic, i) => {
        const id = `${level.id}-${chapter.id}-${i + 1}`
        return `<option value="${id}" ${id === task.id ? 'selected' : ''}>${i + 1}. ${topic}</option>`
      }).join('')}</select></label>
    </div>
    <div class="header-actions">
      <button class="icon-button" id="themeButton" title="Theme palette" aria-label="Theme palette">🎨</button>
      <button class="android-button" id="androidButton" title="Android app" aria-label="Android app">▶ <span>Android</span></button>
    </div>
  </header>
  <div class="theme-menu" id="themeMenu" hidden>${(['classic','dark','glass','game'] as Theme[]).map(theme => `<button data-theme="${theme}" class="${theme === state.theme ? 'selected' : ''}">${themeNames[theme]}</button>`).join('')}</div>`
}

function renderTabs(task: WebTask) {
  const tabs: Tab[] = ['Learn','Visual','Experiment','Challenge','Quiz','Fill Code']
  const completedChallenges = Object.values(state.challenge).filter(item => item.completed).length
  const certificates = completedChallenges >= 150 ? 3 : completedChallenges >= 100 ? 2 : completedChallenges >= 50 ? 1 : 0
  return `<nav class="tabs" aria-label="Learning sections">${tabs.map(tab => `<button data-tab="${tab}" class="${state.tab === tab ? 'active' : ''}">${tab}</button>`).join('')}</nav>
  <section class="task-strip"><div><span>Chapter ${task.chapterId} · Certificates ${certificates}/3 · Challenges ${completedChallenges}/150</span><strong>${task.title}</strong></div><div class="task-nav"><button id="prevTask">‹ Prev</button><span>${task.taskNo} / 10</span><button id="nextTask">Next ›</button></div></section>`
}

function highlightedCode(task: WebTask) {
  return task.source.split('\n').map((line, i) => `<button class="code-line ${i === state.line ? 'selected' : ''}" data-line="${i}"><span>${i + 1}</span><code>${escapeHtml(line)}</code></button>`).join('')
}

function renderLearn(task: WebTask) {
  state.line = Math.min(state.line, task.source.split('\n').length - 1)
  const lines = task.source.split('\n')
  return `<div class="learn-layout">
    <section class="panel learn-main">
      <div class="panel-heading"><h1>${task.title}</h1><span>Learn</span></div>
      <div class="learn-workspace">
        <div class="preview-card"><div class="preview-label">Interactive Live Website</div><iframe title="Live website" sandbox="allow-scripts" srcdoc="${escapeHtml(previewHtml(task))}"></iframe></div>
        <div class="learn-code">
          <div class="code-heading"><strong>Complete Source Code</strong><span>${lines.length} lines</span></div>
          <div class="code-window" id="codeWindow">${highlightedCode(task)}</div>
          <aside class="explanation"><strong>Line ${state.line + 1} Explanation</strong><p>${escapeHtml(task.explanations[state.line] || 'This line contributes to the lesson.')}</p></aside>
          <div class="line-nav"><button id="prevLine" ${state.line === 0 ? 'disabled' : ''}>‹ Previous Line</button><button id="nextLine" ${state.line >= lines.length - 1 ? 'disabled' : ''}>Next Line ›</button></div>
        </div>
      </div>
    </section>
  </div>`
}

function renderVisual(task: WebTask) {
  return `<div class="section-grid visual-layout">
    <section class="panel"><div class="panel-heading"><h2>How the website is built</h2></div>
      <div class="stage-buttons"><button data-stage="html" class="active">1 · HTML structure</button><button data-stage="css">2 · CSS styling</button><button data-stage="js">3 · JavaScript function</button></div>
      <div class="stage-preview" id="stagePreview">${visualPreview(task, 'html')}</div>
    </section>
  </div>`
}

function visualPreview(task: WebTask, stage: string) {
  let source = task.source
  if (stage === 'html') source = source.replace(/<style[\s\S]*?<\/style>/, '<style>body{font-family:system-ui;padding:24px}</style>')
  if (stage === 'html') source = source.replace(/<script[\s\S]*?<\/script>/, '')
  if (stage === 'css') source = source.replace(/<script[\s\S]*?<\/script>/, '')
  if (stage === 'js') return `<div class="js-visual"><div class="dom-node">button</div><span>click</span><div class="dom-node">function()</div><span>updates website</span></div><iframe title="${stage} preview" sandbox="allow-scripts" srcdoc="${escapeHtml(source)}"></iframe>`
  return `<iframe title="${stage} preview" sandbox="allow-scripts" srcdoc="${escapeHtml(source)}"></iframe>`
}

function renderExperiment(task: WebTask) {
  const values = state.experimentValues[task.id] || {}
  const fields = task.experiment.fields.map(field => {
    const value = values[field.id] ?? field.value
    if (field.type === 'select') return `<label>${field.label}<select data-experiment="${field.id}">${field.options?.map(option => `<option ${option === value ? 'selected' : ''}>${option}</option>`).join('')}</select></label>`
    return `<label>${field.label}<input data-experiment="${field.id}" type="${field.type}" value="${escapeHtml(value)}" ${field.min !== undefined ? `min="${field.min}" max="${field.max}"` : ''}></label>`
  }).join('')
  return `<div class="section-grid experiment-layout">
    <section class="panel"><div class="panel-heading"><h2>Experiment Controls</h2></div><div class="experiment-controls">${fields}<button id="resetExperiment" class="secondary">Reset Experiment</button></div></section>
    <section class="panel"><div class="panel-heading"><h2>Live Effect</h2></div><iframe title="Experiment preview" sandbox="allow-scripts" srcdoc="${escapeHtml(taskSourceFromExperiment(task))}"></iframe></section>
  </div>`
}

function renderChallenge(task: WebTask) {
  const challenge = ensureChallenge(task)
  const completed = challenge.completed || challenge.accepted.length === task.blocks.length
  if (completed) {
    challenge.completed = true
    saveState()
  }
  const code = completed ? (challenge.editedCode || generatedCode(task, challenge.accepted)) : generatedCode(task, challenge.accepted)
  const available = task.blocks
    .filter(block => !challenge.accepted.includes(block.id))
    .map(block => ({ block, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(item => item.block)
  const availableHtml = available.map(block => `<button class="block block-${block.kind} ${challenge.redId === block.id ? 'rejected' : ''}" draggable="true" data-block="${block.id}"><span>${block.kind.toUpperCase()}</span>${escapeHtml(block.label)}</button>`).join('')
  const workspace = task.blocks.map((block, i) => `<div class="block-slot ${challenge.accepted.includes(block.id) ? 'accepted' : ''}" data-slot="${i}" data-block-id="${block.id}">${challenge.accepted.includes(block.id) ? `<span>${block.kind.toUpperCase()}</span>${escapeHtml(block.label)} <b>✓</b>` : `<span>Slot ${i + 1}</span>`}</div>`).join('')
  const accuracy = challenge.mistakes === 0 ? 100 : Math.round((challenge.score / (challenge.score + challenge.mistakes * 10)) * 100)
  return `<div class="challenge-layout">
    <section class="challenge-top panel">
      <div class="challenge-instructions"><strong>Task instructions</strong><p>${task.instructions}</p></div>
      <div class="challenge-stats"><div>Lives <span>${Array.from({length:5}, (_,i) => i < challenge.lives ? '♥' : '♡').join('')}</span></div><div>Mistakes <strong>${challenge.mistakes}</strong></div><div>Score <strong>${challenge.score}</strong></div><div>Accuracy <strong>${accuracy}%</strong></div></div>
      <div class="progress-track"><span style="width:${Math.round(challenge.accepted.length / task.blocks.length * 100)}%"></span></div>
    </section>
    <div class="challenge-previews">
      <section class="panel preview-card"><div class="preview-label">Target Website</div><iframe title="Target" sandbox="allow-scripts" srcdoc="${escapeHtml(task.source)}"></iframe></section>
      <section class="panel preview-card"><div class="preview-label">Live Website</div><iframe title="Live challenge" sandbox="allow-scripts" srcdoc="${escapeHtml(code || '<h1>Build the website</h1>')}"></iframe></section>
    </div>
    ${challenge.lives <= 0 ? `<section class="game-over panel"><h2>Game Over</h2><button id="restartChallenge" class="primary">Restart Challenge</button></section>` : ''}
    ${completed ? `<section class="completion-banner"><strong>Challenge Completed</strong><p>What Did You Learn? ${task.learning.join(', ')}.</p></section>` : ''}
    <div class="challenge-work">
      <section class="panel workspace-panel"><div class="panel-heading"><h2>Common Workspace</h2></div><div class="workspace">${workspace}</div></section>
      <section class="panel available-panel"><div class="panel-heading"><h2>Available Blocks</h2></div><div class="block-list">${availableHtml || '<p>All required blocks placed.</p>'}</div></section>
      <section class="panel code-panel"><div class="panel-heading"><h2>${completed ? 'Editable Code' : 'Generated Code'}</h2><div class="code-actions">${completed ? '<button id="runCode">Run Code</button><button id="resetCode">Reset Code</button><button id="copyCode">Copy</button><button id="downloadCode">Download</button>' : ''}</div></div>
        ${completed ? `<textarea id="codeEditor" spellcheck="false">${escapeHtml(code)}</textarea><div class="console" id="console">Console ready</div>` : `<pre class="generated-code">${escapeHtml(code || '// Place all required blocks')}</pre>`}
      </section>
    </div>
    ${challenge.lives > 0 && !completed ? `<div class="hint-bar"><button id="hintButton" class="secondary">Get Hint</button><p id="hintText"></p></div>` : ''}
  </div>`
}

function renderQuiz(task: WebTask) {
  const quiz = state.quiz[task.id] || { answers: [], completed: false }
  const index = quiz.answers.length
  if (quiz.completed) {
    const correct = quiz.answers.filter((answer, i) => answer === task.quiz[i].answer).length
    return `<section class="panel quiz-panel"><div class="panel-heading"><h2>Quiz Complete</h2></div><div class="quiz-score">${correct} / ${task.quiz.length}<span>${Math.round(correct / task.quiz.length * 100)}%</span></div><button id="retryQuiz" class="primary">Retry Quiz</button></section>`
  }
  if (index >= task.quiz.length) {
    quiz.completed = true
    state.quiz[task.id] = quiz
    saveState()
  } else {
    const question = task.quiz[index]
    return `<section class="panel quiz-panel"><div class="panel-heading"><h2>Question ${index + 1} / ${task.quiz.length}</h2></div><h3>${question.question}</h3><div class="quiz-options">${question.options.map((option, i) => `<button data-answer="${i}" ${quiz.answers[index] !== undefined ? 'disabled' : ''}>${String.fromCharCode(65+i)}. ${escapeHtml(option)}</button>`).join('')}</div></section>`
  }
  return renderQuiz(task)
}

function fillKey(task: WebTask) { return task.id + ':' + state.fillLevel }
function fillData(task: WebTask) {
  const blanks = blanksFor(task.source, state.fillLevel)
  const answers = state.fillAnswers[fillKey(task)] ||= {}
  return { blanks, answers }
}

function renderFillCode(task: WebTask) {
  const { blanks, answers } = fillData(task)
  const source = task.source.split('\n').map((line, index) => {
    let cursor = 0
    let content = ''
    for (const b of blanks.filter(b => b.line === index)) {
      content += escapeHtml(line.slice(cursor, b.start))
      content += `<span class="fill-slot"><input data-fill="${b.id}" aria-label="Blank ${b.id+1}, line ${index+1}" spellcheck="false" autocomplete="off" autocapitalize="off" ${state.fillLevel === 1 ? 'readonly' : ''} value="${escapeHtml(answers[b.id] || '')}" style="width:${Math.min(24,Math.max(6,b.answer.length+2))}ch"><span class="fill-feedback" data-feedback="${b.id}"></span><small class="fill-hint" data-fill-hint="${b.id}" hidden></small></span>`
      cursor = b.end
    }
    return `<div class="fill-line"><span class="fill-number">${index+1}</span><code>${content + escapeHtml(line.slice(cursor))}</code></div>`
  }).join('')
  // For level one only, present precisely the missing words, shuffled once per render.
  const words = state.fillLevel === 1 ? [...blanks].map(b=>({b,key:Math.random()})).sort((a,b)=>a.key-b.key).map(item=>item.b).map(b=>`<button class="secondary" data-fill-word="${b.id}">${escapeHtml(b.answer)}</button>`).join('') : ''
  return `<section class="panel fill-code"><div class="panel-heading"><h2>${escapeHtml(task.title)}</h2><span>Fill the Code</span></div>
    <div class="fill-levels">${([1,2,3] as FillLevel[]).map(l=>`<button data-fill-level="${l}" class="${l === state.fillLevel ? 'primary' : 'secondary'}">Level ${l}</button>`).join('')}</div>
    <div class="preview-card"><div class="preview-label">Live Website Preview</div><iframe id="fill-preview" title="Fill Code output" sandbox="allow-scripts" srcdoc="&lt;p&gt;Complete the code, then Run.&lt;/p&gt;"></iframe></div>
    <div class="fill-progress"><span id="fill-count"></span><progress id="fill-progress" max="${blanks.length}" value="0"></progress></div>
    <div class="fill-source" aria-label="Code with blanks">${source}</div>
    ${words ? `<div class="fill-word-list"><strong>Available Words</strong><div>${words}</div></div>` : ''}
    <div class="fill-actions"><button id="fill-reset" class="secondary">Reset</button><button id="fill-hint" class="secondary">Hint</button><button id="fill-run" class="primary" disabled>Run</button></div><p id="fill-status" aria-live="polite"></p></section>`
}

function bindFillCode(task: WebTask) {
  const { blanks, answers } = fillData(task)
  let active = blanks.find(b=>answers[b.id]!==b.answer)?.id ?? 0
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-fill]'))
  const select = (id:number) => {
    active=id
    inputs.forEach(input=>input.classList.toggle('fill-active', Number(input.dataset.fill)===active))
  }
  const refresh = () => {
    for (const b of blanks) {
      const input = inputs.find(i=>Number(i.dataset.fill)===b.id)!
      const value = answers[b.id] || ''
      const correct = value===b.answer
      if(input.value!==value) input.value=value
      input.classList.toggle('fill-correct',correct)
      const feedback=document.querySelector<HTMLElement>(`[data-feedback="${b.id}"]`)!
      feedback.innerHTML = state.fillLevel!==1 && !correct ? [...value].map((c,i)=>`<span class="${c===b.answer[i]?'letter-correct':'letter-wrong'}">${escapeHtml(c)}</span>`).join('') : ''
      feedback.hidden = !feedback.textContent
      if(correct) { const hint=document.querySelector<HTMLElement>(`[data-fill-hint="${b.id}"]`)!; hint.hidden=true; hint.textContent='' }
    }
    const count=blanks.filter(b=>answers[b.id]===b.answer).length
    const complete=isComplete(blanks,answers)
    document.querySelector('#fill-count')!.textContent=`${count}/${blanks.length} Completed`
    const progress=document.querySelector<HTMLProgressElement>('#fill-progress')!; progress.value=count;progress.classList.toggle('complete',complete)
    document.querySelector<HTMLButtonElement>('#fill-run')!.disabled=!complete
    document.querySelector<HTMLButtonElement>('#fill-hint')!.disabled=complete
    document.querySelectorAll<HTMLButtonElement>('[data-fill-word]').forEach(btn=>{
      const b=blanks.find(b=>b.id===Number(btn.dataset.fillWord))!
      const matching=blanks.filter(x=>x.answer===b.answer)
      const used=matching.filter(x=>answers[x.id]===x.answer).length
      btn.disabled=matching.indexOf(b)<used
    })
    saveState()
  }
  const invalidatePreview=()=>{
    const preview=document.querySelector<HTMLIFrameElement>('#fill-preview')!
    preview.srcdoc='<p>Complete the code, then Run.</p>'
    document.querySelector('#fill-status')!.textContent=''
  }
  inputs.forEach(input=>{
    const id=Number(input.dataset.fill)
    input.addEventListener('focus',()=>select(id))
    input.addEventListener('click',()=>select(id))
    input.addEventListener('input',()=>{answers[id]=input.value;invalidatePreview();refresh()})
  })
  document.querySelectorAll<HTMLButtonElement>('[data-fill-word]').forEach(btn=>btn.addEventListener('click',()=>{
    if (blanks.find(b=>b.id===active)?.answer===answers[active]) {
      const next=blanks.find(b=>answers[b.id]!==b.answer); if(!next) return; select(next.id)
    }
    const b=blanks.find(b=>b.id===Number(btn.dataset.fillWord))!
    answers[active]=b.answer
    if(blanks.find(x=>x.id===active)?.answer===b.answer) {
      const next=blanks.find(x=>answers[x.id]!==x.answer)
      if(next)select(next.id)
    }
    invalidatePreview();refresh()
  }))
  document.querySelectorAll<HTMLButtonElement>('[data-fill-level]').forEach(btn=>btn.addEventListener('click',()=>{state.fillLevel=Number(btn.dataset.fillLevel) as FillLevel;render()}))
  document.querySelector('#fill-reset')?.addEventListener('click',()=>{ delete state.fillAnswers[fillKey(task)];render() })
  document.querySelector('#fill-hint')?.addEventListener('click',()=>{
    const b=blanks.find(b=>b.id===active && answers[b.id]!==b.answer) || blanks.find(b=>answers[b.id]!==b.answer)
    if(!b)return
    select(b.id)
    const hint=document.querySelector<HTMLElement>(`[data-fill-hint="${b.id}"]`)!
    hint.textContent=b.answer;hint.hidden=false
  })
  document.querySelector('#fill-run')?.addEventListener('click',()=>{
    if(!isComplete(blanks,answers))return
    document.querySelector<HTMLIFrameElement>('#fill-preview')!.srcdoc=filledSource(task.source,blanks,answers)
    document.querySelector('#fill-status')!.textContent='Code completed. Live preview updated.'
  })
  select(active);refresh()
}

function render() {
  const task = getTask()
  document.documentElement.dataset.theme = state.theme
  app.innerHTML = `<main class="app-shell">${renderHeader(task)}${renderTabs(task)}<div class="content">
    ${state.tab === 'Learn' ? renderLearn(task) : ''}
    ${state.tab === 'Visual' ? renderVisual(task) : ''}
    ${state.tab === 'Experiment' ? renderExperiment(task) : ''}
    ${state.tab === 'Challenge' ? renderChallenge(task) : ''}
    ${state.tab === 'Quiz' ? renderQuiz(task) : ''}
    ${state.tab === 'Fill Code' ? renderFillCode(task) : ''}
  </div></main>`
  bind(task)
  saveState()
}

function placeBlock(task: WebTask, blockId: string) {
  const challenge = ensureChallenge(task)
  if (challenge.completed || challenge.lives <= 0) return
  const block = task.blocks.find(item => item.id === blockId)
  if (!block) return
  const expected = task.blocks[challenge.accepted.length]
  if (block.id === expected?.id) {
    challenge.accepted.push(block.id)
    challenge.score += 10
    challenge.redId = undefined
  } else {
    challenge.mistakes += 1
    challenge.lives -= 1
    challenge.redId = block.id
  }
  if (challenge.accepted.length === task.blocks.length) {
    challenge.completed = true
    challenge.editedCode = task.source
  }
  saveState()
  render()
}

function bind(task: WebTask) {
  document.querySelector<HTMLSelectElement>('#technologySelect')?.addEventListener('change', ev => { const value=(ev.target as HTMLSelectElement).value; if(value!=='web')openCodingLab(app,value as ProgramLanguage,render) })
  if (state.tab === 'Fill Code') bindFillCode(task)
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(button => button.addEventListener('click', () => {
    state.tab = button.dataset.tab as Tab
    render()
  }))
  document.querySelector<HTMLSelectElement>('#levelSelect')?.addEventListener('change', event => {
    state.levelId = Number((event.target as HTMLSelectElement).value)
    const level = levels.find(item => item.id === state.levelId)!
    state.chapterId = level.chapters[0].id
    const firstTaskId = `${level.id}-${state.chapterId}-1`
    state.taskId = firstTaskId
    state.line = 0
    render()
  })
  document.querySelector<HTMLSelectElement>('#chapterSelect')?.addEventListener('change', event => {
    state.chapterId = Number((event.target as HTMLSelectElement).value)
    state.taskId = `${state.levelId}-${state.chapterId}-1`
    state.line = 0
    render()
  })
  document.querySelector<HTMLSelectElement>('#taskSelect')?.addEventListener('change', event => {
    state.taskId = (event.target as HTMLSelectElement).value
    state.line = 0
    render()
  })
  document.querySelector('#themeButton')?.addEventListener('click', () => {
    const menu = document.querySelector<HTMLElement>('#themeMenu')!
    menu.hidden = !menu.hidden
  })
  document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach(button => button.addEventListener('click', () => {
    state.theme = button.dataset.theme as Theme
    render()
  }))
  document.querySelector('#androidButton')?.addEventListener('click', () => {
    const apk = document.querySelector<HTMLAnchorElement>('link[rel="android-apk"]')
    if (apk) window.open(apk.href, '_blank')
  })
  document.querySelector('#prevTask')?.addEventListener('click', () => moveTask(-1))
  document.querySelector('#nextTask')?.addEventListener('click', () => moveTask(1))
  document.querySelectorAll<HTMLButtonElement>('[data-line]').forEach(button => button.addEventListener('click', () => {
    state.line = Number(button.dataset.line)
    render()
  }))
  document.querySelector('#prevLine')?.addEventListener('click', () => { state.line = Math.max(0, state.line - 1); render() })
  document.querySelector('#nextLine')?.addEventListener('click', () => { state.line = Math.min(task.source.split('\n').length - 1, state.line + 1); render() })
  document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-stage]').forEach(item => item.classList.remove('active'))
    button.classList.add('active')
    document.querySelector('#stagePreview')!.innerHTML = visualPreview(task, button.dataset.stage!)
  }))
  document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-experiment]').forEach(control => control.addEventListener('input', () => {
    const values = state.experimentValues[task.id] || {}
    values[control.dataset.experiment!] = (control as HTMLInputElement).value
    state.experimentValues[task.id] = values
    saveState()
    const preview = document.querySelector<HTMLIFrameElement>('.experiment-layout iframe')
    if (preview) preview.srcdoc = taskSourceFromExperiment(task)
  }))
  document.querySelector('#resetExperiment')?.addEventListener('click', () => {
    delete state.experimentValues[task.id]
    render()
  })
  document.querySelectorAll<HTMLButtonElement>('[data-block]').forEach(button => {
    button.addEventListener('click', () => placeBlock(task, button.dataset.block!))
    button.addEventListener('dragstart', event => (event as DragEvent).dataTransfer?.setData('text/plain', button.dataset.block!))
  })
  document.querySelectorAll<HTMLElement>('[data-slot]').forEach(slot => {
    slot.addEventListener('dragover', event => event.preventDefault())
  })
  document.querySelectorAll<HTMLElement>('[data-slot]').forEach(slot => slot.addEventListener('drop', event => {
    event.preventDefault()
    const blockId = (event as DragEvent).dataTransfer?.getData('text/plain')
    if (blockId) placeBlock(task, blockId)
  }))
  document.querySelector('#hintButton')?.addEventListener('click', () => {
    const challenge = ensureChallenge(task)
    const position = challenge.accepted.length
    document.querySelector('#hintText')!.textContent = task.hints[Math.min(position, task.hints.length - 1)]
  })
  document.querySelector('#restartChallenge')?.addEventListener('click', () => {
    state.challenge[task.id] = { accepted: [], lives: 5, mistakes: 0, score: 0, completed: false, editedCode: task.source }
    render()
  })
  document.querySelector('#runCode')?.addEventListener('click', runEditedCode)
  document.querySelector('#resetCode')?.addEventListener('click', () => {
    const challenge = ensureChallenge(task)
    challenge.editedCode = task.source
    const editor = document.querySelector<HTMLTextAreaElement>('#codeEditor')
    if (editor) editor.value = challenge.editedCode
    saveState()
  })
  document.querySelector('#copyCode')?.addEventListener('click', () => {
    const editor = document.querySelector<HTMLTextAreaElement>('#codeEditor')
    if (editor) navigator.clipboard.writeText(editor.value)
  })
  document.querySelector('#downloadCode')?.addEventListener('click', () => {
    const editor = document.querySelector<HTMLTextAreaElement>('#codeEditor')
    if (!editor) return
    const url = URL.createObjectURL(new Blob([editor.value], { type: 'text/html' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${task.title.replace(/\s+/g,'-').toLowerCase()}.html`
    link.click()
    URL.revokeObjectURL(url)
  })
  document.querySelector<HTMLTextAreaElement>('#codeEditor')?.addEventListener('input', event => {
    const challenge = ensureChallenge(task)
    challenge.editedCode = (event.target as HTMLTextAreaElement).value
    saveState()
  })
  document.querySelectorAll<HTMLButtonElement>('[data-answer]').forEach(button => button.addEventListener('click', () => {
    const answer = Number(button.dataset.answer)
    const quiz = state.quiz[task.id] || { answers: [], completed: false }
    const question = task.quiz[quiz.answers.length]
    quiz.answers.push(answer)
    state.quiz[task.id] = quiz
    saveState()
    document.querySelectorAll<HTMLButtonElement>('[data-answer]').forEach(option => option.disabled = true)
    button.classList.add(answer === question.answer ? 'correct' : 'incorrect')
    const correctButton = document.querySelector<HTMLButtonElement>(`[data-answer="${question.answer}"]`)
    correctButton?.classList.add('correct')
    const panel = document.querySelector('.quiz-panel')!
    panel.insertAdjacentHTML('beforeend', `<div class="quiz-explanation">${answer === question.answer ? 'Correct!' : 'Incorrect.'} ${escapeHtml(question.explanation)}<button id="nextQuiz" class="primary">Next Question</button></div>`)
    document.querySelector('#nextQuiz')?.addEventListener('click', () => render())
  }))
  document.querySelector('#retryQuiz')?.addEventListener('click', () => {
    state.quiz[task.id] = { answers: [], completed: false }
    render()
  })
}

function runEditedCode() {
  const editor = document.querySelector<HTMLTextAreaElement>('#codeEditor')
  if (!editor) return
  const preview = document.querySelector<HTMLIFrameElement>('.code-panel')
  const old = document.querySelector('.edited-preview')
  old?.remove()
  const iframe = document.createElement('iframe')
  iframe.className = 'edited-preview'
  iframe.title = 'Edited code preview'
  iframe.setAttribute('sandbox', 'allow-scripts')
  iframe.srcdoc = editor.value
  preview?.appendChild(iframe)
  const consoleBox = document.querySelector('#console')
  if (consoleBox) consoleBox.textContent = 'Console ready — JavaScript runs in the sandbox.'
}

function moveTask(direction: number) {
  const index = webTasks.findIndex(task => task.id === state.taskId)
  const next = webTasks[Math.max(0, Math.min(webTasks.length - 1, index + direction))]
  state.taskId = next.id
  state.levelId = next.levelId
  state.chapterId = next.chapterId
  state.line = 0
  render()
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => undefined))
}

render()
