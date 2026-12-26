import { trainingScenarios, type TrainingState, type TrainingTab } from './training'

export const trainingLessons: Record<TrainingTab, { title: string; text: string; tryIt: string }> =
  {
    overview: {
      title: 'Your shift at a glance',
      text: 'Overview summarizes active visits, rentals, memberships and sales. Sample records include an active rental, an expired member and a Do not admit member.',
      tryIt: 'Find Jordan’s active room rental. The figures update after your practice orders.',
    },
    members: {
      title: 'Find the right member',
      text: 'Search by name or member number. Check expiration, Do not admit and member notes before starting an order. New membership details stay a draft until checkout succeeds. Live new-member creation currently requires the owner in Dev System; this exercise uses simulated practice access.',
      tryIt:
        'Search for Alex Morgan and review the note. Use Create membership for Morgan Reed in the first checkout exercise.',
    },
    activity: {
      title: 'Admissions & rentals',
      text: 'Review assigned rooms or lockers, remaining time, in/out and waitlist status. A rental starts after successful checkout. In/out does not finish a visit; Check out ends it.',
      tryIt:
        'Toggle Jordan’s in/out or waitlist status. After the rental exercise, look for Alex at L-7.',
    },
    sales: {
      title: 'Build and finish an order',
      text: 'Select a member, add products, and enter Assigned Room/Number for a rental. Record cash received and/or an external card payment. CERMS calculates change; it does not process cards. Membership, stock, rental and drawer updates happen together.',
      tryIt:
        'Open a register before checkout. Review the practice receipt after saving. No receipt is printed or emailed in training.',
    },
    registers: {
      title: 'Open, count and close',
      text: 'Open your drawer before selling. Opening cash plus net cash payments is expected closing cash; recorded card payments do not add cash. A closeout preserves its original counts.',
      tryIt:
        'Open with $100.00. After both practice orders, count the expected cash and close with no difference.',
    },
    products: {
      title: 'Know the catalog',
      text: 'Memberships have an expiry duration, rentals have a purchased duration, and retail products may have stock. Only active products can be sold. Practice manager access allows sample catalog changes.',
      tryIt:
        'Review Monthly membership, Locker rental and Bottled water. Switch the practice role in Users & permissions to try editing a price or stock count.',
    },
    history: {
      title: 'Check the saved outcome',
      text: 'History has Sales & payments and Activity & rentals sections. Receipts show saved purchases. Activity lists members and their rental assignments, including ended visits. Look here to confirm an outcome before starting another order.',
      tryIt:
        'After a practice purchase, find its receipt. In Activity & rentals, search for the rental product and exact assignment, such as Locker rental and L-7.',
    },
    reports: {
      title: 'Read the numbers',
      text: 'Reports summarize sales, memberships, rentals, inventory and drawer reconciliation. New practice orders update these totals. Seeded historical data is included and labeled.',
      tryIt:
        'Compare cash and recorded card totals with History. Training reports only describe this practice database.',
    },
    messages: {
      title: 'Communicate with staff',
      text: 'Live Messages supports staff conversations and history. Here a local training manager gives a simulated reply. Nobody outside this practice workspace receives your message.',
      tryIt:
        'Send a sample handover message such as “Locker L-7 assigned; please review the member note.”',
    },
    events: {
      title: 'Know what is available',
      text: 'Events is currently a placeholder in live CERMS. It has no supported event creation or scheduling workflow. Training does not claim to book or save events.',
      tryIt:
        'Continue to Users & permissions. Ask your manager how the club currently coordinates events.',
    },
    staff: {
      title: 'Permissions match responsibilities',
      text: 'Real staff permissions belong to the signed-in account and saved business. Independent rights control selling, register access, catalog changes and other actions. The fixed owner retains owner access.',
      tryIt:
        'Try the cashier and manager practice roles. These only change the sample workspace; they never grant any live permission or create an Auth account.',
    },
    settings: {
      title: 'Finish with the right settings',
      text: 'Live Settings contains account preferences and permission-controlled business configuration. Training uses its own sample tax rate. Tax is zero initially so the exercises are easy to count.',
      tryIt:
        'With the practice manager role, try a sample tax change. Reset practice data if you want to repeat the original exercises.',
    },
  }

/** Deterministic, bundled coach: no model installation, prompts, credentials or network. */
export function trainingReply(question: string, tab: TrainingTab, state: TrainingState): string {
  const q = question.toLowerCase()
  if (/reset|restart|start over/.test(q))
    return 'Use Reset practice in the training banner, then confirm Reset practice data. This replaces only this session’s sample records and progress.'
  if (/live|real|database|safe|permission/.test(q))
    return 'This workspace uses a separate local practice database and simulated roles. It cannot contact Firebase, process payments, send emails, print, or change live permissions. Close training or select Return to live to resume your original signed-in workspace.'
  if (/refund|discount|waiver|attachment|upload|multi.recipient/.test(q))
    return 'This practice workspace covers the core shift workflows. That detailed live option is not simulated here. Return to live and ask CERMS Assistant for its dedicated guide, and confirm the required live permissions with your manager.'
  if (/done|progress|scenario|next|hint|stuck/.test(q) || /^help[?!.\s]*$/.test(q)) {
    const next = trainingScenarios(state).find((scenario) => !scenario.complete)
    return next
      ? `Next exercise: ${next.title}. ${next.instruction}${!state.registers.some((r) => r.owner === 'Trainee' && r.closed === undefined) && next.id !== 'register' ? ' If you already closed your drawer, open another practice register first.' : ''}`
      : 'All four exercises are complete. You can keep practicing, restart the tour, or return to live. This completion is local practice, not a manager’s certification.'
  }
  const topics: [RegExp, TrainingTab][] = [
    [/register|drawer|closeout|count|shift/, 'registers'],
    [/report|analytic|reconcil/, 'reports'],
    [/receipt|history|past sale/, 'history'],
    [/message|conversation|handover/, 'messages'],
    [/product|catalog|stock|price/, 'products'],
    [/tax|setting|appearance/, 'settings'],
    [/staff|role|manager/, 'staff'],
    [/event|calendar|schedule/, 'events'],
    [/check.?in|room|locker|rental|waitlist/, 'activity'],
    [/pay|cash|card|checkout|sell|sale|order/, 'sales'],
    [/member|expir|note|dna/, 'members'],
  ]
  const topic =
    (Object.keys(trainingLessons) as TrainingTab[]).find(
      (id) => q.includes(id) || q.includes(trainingLessons[id].title.toLowerCase()),
    ) ??
    topics.find(([pattern]) => pattern.test(q))?.[1] ??
    tab
  const lesson = trainingLessons[topic]
  return `${lesson.text}\n\nTry this: ${lesson.tryIt}`
}
