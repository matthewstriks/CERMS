import { useEffect, useState } from 'react'
import {
  courseTabs,
  practiceTasks,
  practiceComplete,
  type PracticeState,
} from '../../../domain/practice-training'
import { practiceLessons, practiceReply } from '../../../domain/practice-guide'
import type { PracticeDatabase } from '../../../data/practice-database'
export default function TrainingGuide({
  state,
  database,
  close,
}: {
  state: PracticeState
  database: PracticeDatabase
  close(): void
}) {
  const tabs = courseTabs(state.track),
    [tab, setTab] = useState(() => {
      const requested = location.hash.slice(1)
      return tabs.includes(requested) ? requested : 'overview'
    }),
    [mode, setMode] = useState<'tour' | 'tasks'>('tour'),
    [question, setQuestion] = useState(''),
    [error, setError] = useState(''),
    [chat, setChat] = useState([
      {
        from: 'coach',
        text: `Welcome to ${state.track === 'management' ? 'manager/owner' : 'employee'} training. You are using the live screens with isolated sample data. Review each lesson, then complete the saved-outcome exercises. Hide the guide when you need the full screen.`,
      },
    ])
  useEffect(() => {
    const sync = () => {
      const requested = location.hash.slice(1)
      setTab(courseTabs(state.track).includes(requested) ? requested : 'overview')
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [state.track])
  const lesson = practiceLessons[tab] ?? practiceLessons.overview!,
    tasks = practiceTasks(state),
    complete = practiceComplete(state)
  const go = (tab: string) => {
    location.hash = tab
  }
  async function next() {
    try {
      await database.mark('tour', tab)
      const next = tabs.find((t) => t !== tab && !state.toured.includes(t))
      if (next) go(next)
      else {
        setMode('tasks')
        go('registers')
      }
    } catch {
      setError('The lesson could not be saved. Try again.')
    }
  }
  return (
    <aside className="training-guide" aria-label="Training guide">
      <header>
        <h2>Your training guide</h2>
        <button onClick={close} aria-label="Hide training guide">
          Hide
        </button>
      </header>
      <div className="training-guide-tabs">
        <button onClick={() => setMode('tour')}>
          Tab tour {state.toured.filter((t) => tabs.includes(t)).length}/{tabs.length}
        </button>
        <button onClick={() => setMode('tasks')}>
          Exercises {tasks.filter((t) => t.complete).length}/{tasks.length}
        </button>
      </div>
      <div className="training-guide-content">
        {mode === 'tour' ? (
          <section>
            <span className="eyebrow">
              {state.track === 'management' ? 'Manager / owner' : 'Employee'} course
            </span>
            <h3>{lesson.title}</h3>
            <p>{lesson.text}</p>
            <strong>Try it</strong>
            <p>{lesson.tryIt}</p>
            <button className="primary" onClick={() => void next()}>
              Reviewed · Continue
            </button>
            <details>
              <summary>Tour checklist</summary>
              {tabs.map((t) => (
                <button className="training-checklist-item" key={t} onClick={() => go(t)}>
                  {state.toured.includes(t) ? '✓' : '○'} {practiceLessons[t]?.title}
                </button>
              ))}
            </details>
          </section>
        ) : (
          <section>
            <h3>Complete the exercises</h3>
            <p>
              These checks use saved practice records. Opening a form or leaving an order unpaid
              does not complete it.
            </p>
            {tasks.map((task) => (
              <article className={`training-exercise${task.complete ? ' done' : ''}`} key={task.id}>
                <h4>
                  {task.complete ? '✓ ' : ''}
                  {task.title}
                </h4>
                <p>{task.instruction}</p>
                <strong>{task.complete ? 'Completed' : 'To do'}</strong>
                <button onClick={() => go(task.tab)}>
                  Open{' '}
                  {task.tab === 'staff'
                    ? 'Users & permissions'
                    : task.tab === 'activity'
                      ? 'Admissions & rentals'
                      : task.tab.charAt(0).toUpperCase() + task.tab.slice(1)}
                </button>
              </article>
            ))}
          </section>
        )}
        {complete && (
          <div className="training-success" role="status">
            <strong>Training complete!</strong>
            <p>
              You finished every lesson and exercise. Return to live when ready. The top Training
              button will move to Settings for future practice on this computer.
            </p>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <section>
          <h3>Ask the guide</h3>
          <div className="training-chat-log" role="log" aria-label="Training conversation">
            {chat.map((m, i) => (
              <p className={`training-chat ${m.from}`} key={i}>
                <strong>{m.from === 'coach' ? 'Training guide' : 'You'}</strong>
                <br />
                {m.text}
              </p>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!question.trim()) return
              setChat((old) => [
                ...old.slice(-10),
                { from: 'you', text: question },
                { from: 'coach', text: practiceReply(question, tab, state) },
              ])
              setQuestion('')
            }}
          >
            <label htmlFor="training-question">Ask the training guide</label>
            <input
              id="training-question"
              value={question}
              maxLength={500}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button disabled={!question.trim()}>Ask</button>
          </form>
          <small>Offline walkthrough. No AI/model setup needed.</small>
        </section>
      </div>
    </aside>
  )
}
