import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { AlignmentType, Document, Footer, HeadingLevel, ImageRun, Packer, PageNumber, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = process.argv[2] ?? 'TradeCraft_DBMS_Project_Report.docx'
const [schema, workflows] = await Promise.all(['001-schema.sql','002-workflows.sql'].map((file) => readFile(new URL(`../db/${file}`, import.meta.url), 'utf8')))
const evidence = execFileSync(process.execPath, ['--env-file-if-exists=.env', '--test', '--test-reporter=spec', 'tests/db.test.mjs'], { cwd: root, encoding: 'utf8' })
const navy = '17365D'
const p = (text) => new Paragraph({ text, spacing: { after: 100 } })
const h = (text, pageBreakBefore = false) => new Paragraph({ text, heading: HeadingLevel.HEADING_1, pageBreakBefore })
const sub = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 })
const caption = (text) => new Paragraph({ children: [new TextRun({ text, italics: true, color: navy })], alignment: AlignmentType.CENTER, spacing: { after: 180 } })
const code = (text) => text.trim().split('\n').map((line) => new Paragraph({
  children: [new TextRun({ text: line, font: 'Consolas', size: 16 })],
  shading: { fill: 'F0F4FA' }, spacing: { after: 0, line: 240 },
}))
const col = (text, head) => new TableCell({ shading: { fill: head ? navy : 'F1F5FA' }, children: [new Paragraph({
  children: [new TextRun({ text, color: head ? 'FFFFFF' : '202932', bold: head, size: 21 })], spacing: { before: 65, after: 65 },
})] })
const table = (header, rows) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [header, ...rows].map((cells, i) =>
  new TableRow({ tableHeader: i === 0, cantSplit: true, children: cells.map((text) => col(text, i === 0)) })) })
const escape = (text) => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const label = (x, y, text, attrs = '') => `<text x="${x}" y="${y}" ${attrs}>${escape(text)}</text>`
function image(content, height) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="${height}"><rect width="700" height="${height}" fill="#f1f5fa"/><g font-family="Arial, sans-serif" font-size="14" fill="#17365d">${content}</g></svg>`
  const png = new Resvg(svg, { fitTo: { mode: 'zoom', value: 2 } }).render().asPng()
  return new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: png, transformation: { width: 630, height: Math.round(height * .9) } })] })
}
const center = 'text-anchor="middle" font-weight="bold"'
function entity(x, y, name, key) {
  return `<rect x="${x-65}" y="${y-20}" width="130" height="40" rx="2" fill="white" stroke="#17365d"/>` + label(x,y+5,name,center) +
    `<path d="M${x},${y+20} v13" stroke="#17365d"/><ellipse cx="${x}" cy="${y+47}" rx="58" ry="14" fill="#fff6cc" stroke="#17365d"/>` + label(x,y+51,key,`${center} text-decoration="underline" font-size="12"`)
}
function rel(x, y, name, sides, x1, x2) {
  return `<path d="M${x1},${y} H${x2}" stroke="#17365d"/><path d="M${x},${y-22} l64,22 -64,22 -64,-22 Z" fill="#cfe4f8" stroke="#17365d"/>` +
    label(x,y+4,name,`${center} font-size="11"`) + label(x-83,y-6,sides[0],center) + label(x+83,y-6,sides[1],center)
}
const er = image([
  rel(200,48,'BELONGS TO','1N',85,325), rel(500,48,'OFFERS / SEEKS','MN',325,615),
  entity(68,48,'CAMPUSES','id'), entity(350,48,'STUDENTS','id'), entity(630,48,'SKILLS','id'),
  rel(200,177,'REQUESTS','1N',85,325), rel(500,177,'HAS REVIEW','11',325,615),
  entity(68,177,'LEARNER','student id'), entity(350,177,'BOOKINGS','uuid'), entity(630,177,'REVIEWS','booking id'),
  rel(200,306,'TEACHES','1N',85,325), rel(500,306,'GENERATES','1N',325,615),
  entity(68,306,'TEACHER','student id'), entity(350,306,'BOOKINGS','uuid'), entity(630,306,'BOOKING_AUDIT','id'),
], 372)
const schemaFigure = image([
  'Lookup:    campuses + departments → students',
  'Identity:  students → accounts → login_sessions',
  'Matching:  students → student_skills ← skills',
  'Modes:     students → teaching_modes → bookings',
  'Sessions:  students (learner / teacher) + skills → bookings',
  'Evidence:  bookings → reviews (max 1) + booking_audit (many)',
  'Support:   students → availability_labels + inactivity_flags',
].map((line,i) => label(20,27 + i*24,line,'font-family="Consolas, monospace"')).join(''), 188)
const titles = [
  'Introduction & Case Study Analysis', 'Entity-Relationship (E-R) Diagram',
  'ER to Relational Model Mapping & Normalization (1NF to BCNF)', 'Database Schema & DDL Implementation',
  'Use Cases (Problem Statements) & Procedural SQL Mapping', 'SQL Queries & Procedural Code for Each Use Case',
  'Captured Test Output & Verification',
]
const uses = [
  ['UC-1','Student onboarding','Register a student, credentials and offered skills together. Reject invalid email and duplicate roll/email without leaving partial rows.','register_student; BEFORE trigger, IF, WHILE, EXIT HANDLER, SIGNAL SQLSTATE'],
  ['UC-2','Skill listing','Add and remove teach/learn links without creating duplicate case variants.','save_skill; junction PK; IF/ELSE, ON DUPLICATE KEY UPDATE'],
  ['UC-3','Booking and scheduling','Validate offered skill and future time; guard slots, ownership, and state on confirm, reschedule, complete or cancel.','request_booking / change_booking; IN/OUT, CASE, SELECT FOR UPDATE, generated columns with UNIQUE indexes'],
  ['UC-4','Review and consistency','Permit one review for a completed session, by its learner. Invalid writes do not affect analytics.','submit_review, CHECK, row lock, BEFORE trigger, exception handler'],
  ['UC-5','Booking audit','Record the status and start time before and after every committed booking mutation.','AFTER INSERT and AFTER UPDATE triggers, OLD/NEW, atomic trigger writes'],
  ['UC-6','Batch expiry','Expire overdue pending sessions and count changes. A second run must not change processed rows.','expire_pending; explicit cursor, FETCH, CONTINUE HANDLER, LOOP/LEAVE, OUT'],
  ['UC-7','Mentor portfolio','Report completed teaching sessions, ratings, review counts and experience tier.','teacher_portfolio + mentor_tier; INNER/LEFT JOIN, GROUP BY, AVG, CASE'],
  ['UC-8','Inactive account scan','Flag accounts with no recent booking activity, at most once per account/date.','scan_inactive; cursor, WHILE, DATEDIFF, IF, OUT, ROW_COUNT'],
]
const dictionary = [
  ['campuses','id (PK), name (UQ)','Campus lookup; student participation required.'],
  ['departments','name (PK)','Department lookup.'],
  ['students','id (PK), campus (FK), department (FK), name, bio, study_year, created_at','Public directory identity.'],
  ['accounts','roll_no (PK), student_id (FK/UQ), email (UQ), password_hash','One account per student; emails normalized.'],
  ['login_sessions','token_hash (PK), roll_no (FK), expires_at','Expiring sessions; tokens are not stored raw.'],
  ['skills','id (PK; lowercase name), name','Canonical skills, shared across users.'],
  ['student_skills','(student_id FK, skill_id FK, kind) (PK)','Student ↔ skill with teaching or learning role.'],
  ['teaching_modes','(student_id FK, mode) (PK)','Advertised delivery modes; referenced by bookings.'],
  ['availability_labels','(student_id FK, label) (PK)','Individual availability labels (not calendar locks).'],
  ['bookings','id (PK), learner_id & teacher_id (FK), skill_id (FK), mode, starts_at, status, created_at','Composite FK for offered mode. Virtual slot columns and unique indexes prevent active learner and confirmed teacher slot duplication.'],
  ['reviews','booking_id (PK/FK), rating, comment, created_at','Exactly one review per reviewed booking; completion trigger.'],
  ['booking_audit','id (PK), booking_id (FK), old/new status & start, changed_at','Status/time history with separate prior and new images.'],
  ['inactivity_flags','(student_id FK, scan_date) (PK), inactive_days','One finding per student and scan date.'],
  ['schema_migrations','version (PK)','Applied schema version.'],
]
function routine(name) {
  const start = workflows.search(new RegExp(`CREATE (?:PROCEDURE|FUNCTION|VIEW|TRIGGER) ${name}\\b`))
  if (start < 0) throw new Error(`Missing routine ${name}`)
  return workflows.slice(start).split('$$')[0].trimEnd() + '$$'
}
const examples = [
  ['register_student', "CALL register_student('4987654321','Jane Doe','jane@example.com',\n  @derived_hash,'Punjab','Computer Science','',JSON_ARRAY('React'));"],
  ['save_skill', "CALL save_skill(@student_id,'MySQL','teaches',TRUE);"],
  ['change_booking', "SET @booking_id = UUID();\nCALL request_booking(@booking_id,@learner_id,'rishabh','React','Google Meet','2099-12-15 14:00:00');\nCALL change_booking(@learner_id,@booking_id,'confirm',NULL,@status);\nSELECT @status AS new_status;"],
  ['submit_review', "CALL submit_review(@learner_id,@booking_id,5,'Great session.');"],
  ['audit_booking_change', 'SELECT old_status,new_status,old_start,new_start\nFROM booking_audit WHERE booking_id=@booking_id ORDER BY id;'],
  ['expire_pending', 'CALL expire_pending(@expired);\nSELECT @expired AS expired_count;'],
  ['teacher_portfolio', "SELECT name, completed_sessions, average_rating, tier\nFROM teacher_portfolio WHERE id='rishabh';"],
  ['scan_inactive', 'CALL scan_inactive(30,@flagged);\nSELECT @flagged AS newly_flagged;\nSELECT student_id, scan_date, inactive_days FROM inactivity_flags;'],
]
const evidenceLines = evidence.trim().split(/\r?\n/).filter((line) => /UC-[1-8]|reopening the MySQL|Server: MySQL|tests \d|pass \d|fail \d/.test(line))
const consoleFigure = image(evidenceLines.map((line,i) => label(14,22 + i*19,
  line.replace(/^\s*(?:✔|ℹ)\s*/, '').replace(/ \([^)]*ms\)$/, ''), 'font-family="Consolas, monospace" font-size="11"')).join(''), evidenceLines.length * 19 + 15)
const diagnostics = evidence.trim().split(/\r?\n/).filter((line) => line.startsWith('ℹ ') && ['[','{'].includes(line[2])).flatMap((line) => {
  const obj = JSON.parse(line.slice(2))
  return Array.isArray(obj) ? obj : [obj]
})
const summary = new Map(uses.map(([id]) => [id, evidenceLines.some((line) => line.includes(`✔ ${id}:`)) ? 'PASS' : 'See output']))
const doc = new Document({
  creator: 'TradeCraft Project', title: 'TradeCraft: Campus Skill Exchange & Session Management System',
  styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
  sections: [{ properties: { page: { margin: { top: 1030, bottom: 1030, left: 800, right: 800 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun('TradeCraft | DBMS Project Report · '), new TextRun({ children: [PageNumber.CURRENT] })] })] }) },
    children: [
      new Paragraph({ text: 'Database Management System (24CSE0209)', alignment: AlignmentType.CENTER, heading: HeadingLevel.HEADING_1, spacing: { before: 800, after: 240 } }),
      new Paragraph({ text: 'Semester III · DBMS Project Report', alignment: AlignmentType.CENTER }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 650, after: 650 }, children: [new TextRun({ text: 'TradeCraft: Campus Skill Exchange & Session Management System', color: navy, size: 52, bold: true })] }),
      table(['Supervised by','Submitted by'], [['Supervisor: ____________________','TradeCraft project team: ____________________'], ['Department of Computer Science and Engineering','Roll numbers / Group / Team ID: ____________________']]),
      new Paragraph({ text: 'Chitkara University Institute of Engineering & Technology', alignment: AlignmentType.CENTER, spacing: { before: 560 } }),
      h('Table of Contents', true), table(['Section','Title'], titles.map((s,i) => [String(i+1),s])), caption('Table 1: Document Table of Contents'),
      h(`1. ${titles[0]}`, true), sub('1.1 Overview & case study'),
      p('TradeCraft lets students exchange skills through a campus directory. In the original browser-only prototype, accounts, skills, bookings and reviews could not be shared across browsers or reliably checked against other students’ records. The DBMS version stores these records in MySQL 8.0 (InnoDB), behind a Node HTTP API using mysql2 and a React front end.'),
      sub('1.2 Business rules'), p('Students have a unique personal account and may offer or seek multiple skills. A booking connects two distinct students for an offered skill and delivery mode. A learner cannot hold two active bookings at the same start time; a teacher cannot hold two confirmed bookings at the same start time. Only completed bookings can receive one learner-authored review. Validation, auditing and analytics live in the database. In this classroom demo the learner simulates confirmation and completion; no notification is sent.'),
      h(`2. ${titles[1]}`, true), er, caption('Figure 1: Chen-style ER diagram (core relationships; teacher and learner are roles of Students)'),
      table(['Relationship','Cardinality & participation'],[
        ['Campus / department → Students','1:N; every student has one campus and department.'],['Students ↔ Skills','M:N through student_skills; kind records teaching or learning.'],['Students → Accounts → Sessions','Student 0..1 account; account 0..N login sessions.'],['Students → Bookings','1:N in each role; every booking has one distinct learner and teacher.'],['Bookings → Reviews','1:0..1; every review belongs to a completed booking.'],['Bookings → Audit','1:N; each logged row belongs to one booking.'],['Students → Modes / Labels / Flags','1:N; each row belongs to one student.'],
      ]), caption('Table 2: Cardinalities and participation'),
      h(`3. ${titles[2]}`, true), sub('3.1 Mapping rules'), p('Strong entities receive independent tables. Foreign keys sit on the N side. The student–skill relationship becomes a junction. Reviews reuse the booking key because each booking can have at most one review; learner, teacher and skill are resolved from that booking.'),
      table(['ER construct','Relational mapping'],[['Student teaches or learns skill','student_skills(student_id, skill_id, kind)'],['Student requests/teaches booking','bookings.learner_id and .teacher_id reference students.id'],['Student advertises a delivery mode','teaching_modes(student_id, mode); bookings references both columns'],['Student submits feedback','reviews.booking_id references bookings.id; ownership comes from the booking'],['Booking changes status or time','booking_audit references the booking and retains historical snapshots']]),
      caption('Table 3: ER-to-relational mapping'), sub('3.2 Normalization'),
      p('1NF: replace lists of skill names, modes and availability with rows. Each stored fact is atomic for its modeled purpose. Array-shaped API fields are query results, not table columns.'),
      p('2NF: all non-key attributes depend on whole candidate keys. Example: in inactivity_flags, inactive_days depends on both student_id and scan_date; the student_skills junction contains only key columns.'),
      p('3NF: move campus names to campuses; do not duplicate teacher names in bookings or reviewer names in reviews. Derive review aggregates and mentor tier instead of materializing copies.'),
      p('BCNF: under the modeled dependencies, every nontrivial determinant of the business tables is a superkey. In accounts, roll_no, student_id and email each identify the full account. Skills use a canonical ID derived from the name, with the canonical form identifying one row. Audit rows intentionally preserve event-time snapshots under a distinct event ID; they do not copy current profile metadata. The MySQL virtual slot columns are derived expressions for indexing only, not independent facts. The BCNF analysis applies to the logical relations without those implementation columns.'),
      h(`4. ${titles[3]}`, true), schemaFigure, caption('Figure 2: Relational schema linkage map'),
      table(['Relation','Columns and keys','Purpose'], dictionary), caption('Table 4: Complete schema overview (14 tables)'),
      sub('4.1 Core DDL · db/001-schema.sql'), ...code(schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS bookings'), schema.indexOf('CREATE TABLE IF NOT EXISTS booking_audit'))),
      h(`5. ${titles[4]}`, true), table(['ID','Title','Problem statement','SQL techniques'], uses), caption('Table 5: Use cases and procedural SQL techniques'),
      sub('Concurrency and atomicity'), p('The Node data layer starts an InnoDB transaction before each mutation, commits on success, and rolls back on exceptions reported by MySQL. Stored procedures use EXIT and CONTINUE handlers; rule violations signal SQLSTATE. Booking transitions lock the target row with FOR UPDATE, while unique indexes on nullable virtual columns arbitrate conflicting start times. Audit triggers participate in the transaction. The test sends competing HTTP requests using the MySQL pool. MySQL DDL auto-commits, so schema installation is separate from the transactional seed.'),
      h(`6. ${titles[5]}`, true), p('The snippets are extracted from db/002-workflows.sql (DELIMITER $$). Set the example session variables to values from your test fixtures before calling a procedure. The API binds parameters with mysql2 and derives password hashes. For direct SQL calls, wrap multi-statement writes in START TRANSACTION and COMMIT or ROLLBACK after checking the result.'),
      ...examples.flatMap(([name, call], i) => [sub(`6.${i+1} ${uses[i][0]} — ${uses[i][1]}`), ...code(routine(name)), p('Example invocation:'), ...code(call), p('')]),
      h(`7. ${titles[6]}`, true), p('The report generator ran the SQL/HTTP verification suite in a temporary schema on a live MySQL 8.0 server. It captured the actual test output below. The persistence check closes and reopens the MySQL connection pool. Test data is synthetic; no production database or browser screenshots are represented.'),
      consoleFigure, caption('Figure 3: Captured SQL/HTTP test-run output'),
      table(['ID','Observed behavior','Result'], uses.map(([id,title,statement]) => [id, `${title}: ${statement}`,summary.get(id)])), caption('Table 6: Verified use cases'),
      sub('7.1 Selected actual SQL outputs'),
      ...(diagnostics.length >= 7 ? [table(['Old status','New status','Old time','New time'],diagnostics.slice(0,4).map((r) => [r.old_status || 'NULL',r.new_status,r.old_time || 'NULL',r.new_time])), caption('Table 7: Trigger audit rows (UC-5)'), ...code(JSON.stringify({ expired: diagnostics[4], portfolio: diagnostics[5], inactive: diagnostics[6] }, null, 2))] : []),
      sub('7.2 Reproduce the demo'), p('Configure a local MySQL schema and credentials in .env as described in README.md. Live tests need temporary-schema privileges.'),
      ...code('cd tradecraft\nnpm ci\nnpm run dev\nnpm run test:db'),
      p('Use npm run db:maintenance to expire overdue pending requests and flag accounts inactive for at least 30 days. Test fixtures use threshold zero to exercise the scanner deterministically.'),
      p('Format reference: Vertex Banking DBMS Project Report (provided Word document). All schema, use cases and verification in this report are specific to TradeCraft.'),
    ] }],
})
await writeFile(output, await Packer.toBuffer(doc))
console.log(`Wrote ${output}`)
