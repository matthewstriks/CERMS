import { courseTabs, practiceTasks, type PracticeState } from './practice-training'
export const practiceLessons: Record<string, { title: string; text: string; tryIt: string }> = {
  overview: {
    title: 'Your shift at a glance',
    text: 'This is the same Overview screen used in live work, showing sample active visits and rental alerts. Practice orders immediately update the shared practice records.',
    tryIt:
      'Find Jordan Ellis’s Room 12 visit. Review the rental’s remaining time and member information.',
  },
  members: {
    title: 'Members and the full member record',
    text: 'Use the live search, member details, notes and history dialogs. Check membership expiration and Do not admit before ordering. New membership creation uses the full live form and saves only after checkout; its owner/Dev restriction is the same as live.',
    tryIt:
      'Find Alex Morgan, open the member record and read the note. Then use Check in to begin a member-linked order.',
  },
  activity: {
    title: 'Manage admissions and rentals',
    text: 'The live Admissions & rentals controls work on sample visits: assigned room/number, notes, in/out, waitlist, paid renewal and check-out. In/out is different from ending a visit.',
    tryIt:
      'Review Jordan’s rental. After admitting Alex at L-7, check out that visit and confirm the completed rental and returned items.',
  },
  sales: {
    title: 'Use the real point of sale',
    text: 'This is the live POS component: favorites/categories, search/barcode entry, linked members, membership/rental assignments, quantity, split payments, cash received/change and receipts. Checkout uses the actual validation and fulfillment logic.',
    tryIt:
      'Add Locker rental and Bottled water for Alex. Set Assigned Room/Number to L-7, confirm required notes and record payment. No actual money or card processing occurs.',
  },
  registers: {
    title: 'Open, count and close a drawer',
    text: 'Use the same denomination-count dialogs, register ledger and cash-drop controls as live. Expected cash follows recorded cash payments and drops; cards do not add drawer cash. Closed counts stay immutable.',
    tryIt:
      'Open with five $20 bills. After all exercises, close using denomination counts equal to the expected cash shown by the ledger.',
  },
  history: {
    title: 'Check saved outcomes',
    text: 'History uses the live Sales & payments and Activity & rentals sections. Saved receipts, members, rental products and assignments come from the same practice transactions, including completed visits.',
    tryIt: 'Find the receipt for Alex, then search rental activity for Locker rental and L-7.',
  },
  reports: {
    title: 'Review reports',
    text: 'The live report screens summarize sample receipts, membership dates, visits and register closeouts. Date filters and complete report totals work on the isolated practice database.',
    tryIt:
      'Choose Today and compare cash/card totals with your saved receipts and register ledger.',
  },
  messages: {
    title: 'Practice staff communication',
    text: 'The live message screen uses only sample staff contacts and local conversations. Starting a conversation, sending, searching and read receipts never contact real staff.',
    tryIt:
      'Start a conversation with Sample Colleague and send an invented shift-handover message.',
  },
  products: {
    title: 'Create products, memberships and rentals',
    text: 'Use the live Products editor, categories and options. A membership needs its duration and Membership option; a rental needs its duration and Rental option. Prices, inventory, active status, favorites and restrictions control checkout behavior.',
    tryIt:
      'Create Practice water (retail), Practice monthly (Membership), and Practice locker (Rental), each active with a positive price. Set the corresponding option and duration.',
  },
  staff: {
    title: 'Add staff and assign permissions',
    text: 'The live Users & permissions form validates name, email, initial password and independent permission flags. Here the same account-creation logic creates local practice profiles only. Live login creation and permission assignment remain owner-only.',
    tryIt:
      'Create Taylor Trainer with taylor.training@example.test and a made-up password of at least 12 characters. Enable Use point of sale and Open a register.',
  },
  settings: {
    title: 'Settings and business configuration',
    text: 'Review the live account/application settings layout. Practice changes stay local; updates, model installation, external account actions and announcement publication cannot run here. Business tax and receipt settings use Point of sale → Tax & receipts.',
    tryIt:
      'Open Point of sale → Tax & receipts to inspect tax and receipt details. Use invented example.test addresses only.',
  },
  events: {
    title: 'Recognize unavailable features',
    text: 'Events shows the same unavailable-feature screen as live. This course does not invent an event editor or mark an unavailable workflow as supported.',
    tryIt: 'Read the availability message, then continue with the saved-outcome exercises.',
  },
}
export function practiceReply(question: string, tab: string, state: PracticeState) {
  const q = question.toLowerCase()
  if (/live|real|safe|permission/.test(q))
    return 'This window has a separate local practice database and no live connection. Practice roles never grant live permissions or create real logins. Use invented information only.'
  if (/reset|start over/.test(q))
    return 'Use Reset practice in the gold banner and confirm. This clears practice records, draft orders, lessons and exercises. A previously completed course stays completed on this computer.'
  if (/hint|next|stuck/.test(q)) {
    const task = practiceTasks(state).find((t) => !t.complete)
    return task
      ? `${task.title}: ${task.instruction}`
      : 'Every exercise is complete. Finish the remaining lessons, then return to live.'
  }
  const target = /setting|tax|configuration/.test(q)
    ? 'settings'
    : /product|catalog/.test(q)
      ? 'products'
      : /staff|employee|account/.test(q)
        ? 'staff'
        : /membership|member|form/.test(q)
          ? 'members'
          : /rental|admi|room|locker/.test(q)
            ? 'activity'
            : /register|drawer|count/.test(q)
              ? 'registers'
              : /pos|pay|sale|order/.test(q)
                ? 'sales'
                : tab
  if (!courseTabs(state.track).includes(target))
    return 'Catalog configuration, staff administration and business settings belong to the manager/owner course. Employee training focuses on daily work. Ask your manager for the appropriate live permission.'
  const lesson = practiceLessons[target] ?? practiceLessons.overview!
  return `${lesson.text}\n\nTry it: ${lesson.tryIt}`
}
