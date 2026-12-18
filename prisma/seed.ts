/* Demo data: 2-3 records for each part. Titles and categories come from the current site;
 * people, speakers, practice, quiz questions and dates are sample data.
 * Run: npm run db:reset   (wipes the demo database and loads this again)
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { hashPassword, phpassHash } from '../src/lib/password';
import { recompute, checkBadges } from '../src/lib/learning';
import { recordAttendance } from '../src/lib/webinars';
import { addExternal } from '../src/lib/external';

const db = new PrismaClient();
const VIDEO = '/assets/media/demo-lecture.mp4';
const PW = 'demo123';

// ------------------------------------------------------------------ helpers
function tinyPdf(title: string, lines: string[]) {
  const text = [title, '', ...lines].map((l, i) => `BT /F1 ${i ? 12 : 18} Tf 60 ${760 - i * 22} Td (${l.replace(/[()\\]/g, '')}) Tj ET`).join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

const speakers = [
  { key: 's1', name: 'Dr Hannah Lee', credentials: 'BVSc (Hons) MANZCVS (ECC)', role: 'Emergency and Critical Care' },
  { key: 's2', name: 'Kate Robinson', credentials: 'Cert IV VN, VTS (ECC)', role: 'Senior ECC Nurse' },
  { key: 's3', name: 'Dr James Carter', credentials: 'BVSc FANZCVS', role: 'Small Animal Medicine Specialist' },
  { key: 's4', name: 'Dr Philip Judge', credentials: 'BVSc MVS PG Cert Vet Stud MACVSc (VECC)', role: 'Emergency and Critical Care' },
  { key: 's5', name: 'Dr Olivia Grant', credentials: 'BVSc MANZCVS (Surgery)', role: 'Small Animal Surgeon' },
  { key: 's6', name: 'Dr Ben Walsh', credentials: 'BVSc DACVIM (Neurology)', role: 'Veterinary Neurologist' },
  { key: 's7', name: 'Dr Mei Chen', credentials: 'BVSc FANZCVS (Cardiology)', role: 'Veterinary Cardiologist' },
  { key: 's8', name: 'Dr Sonja Olson', credentials: 'DVM', role: 'Podcast host' },
];

const SECTIONS = ['Connect26 Highlights', 'Lecture Library', 'Procedural Videos', 'Learning Pathways', 'Journal Library', 'Insights'];
const INSIGHTS = ['Watched For You', 'Blogs', 'Podcast', 'Vet Purrspectives'];
const JOURNAL = ['Emergency', 'Cardiology', 'Oncology'];

type Q = { q: string; type?: 'single' | 'multiple'; a: string[]; c: number[]; e?: string };
type Lesson = { title: string; min: number; quiz?: Q[] };
type C = {
  key: string; type: string; slug: string; title: string; img: string; series?: string; categories: string[]; idealFor: string; topic?: string; year: number;
  tags: string[]; speakers: string[]; summary: string; lessons?: Lesson[]; quiz?: Q[]; notes?: string[]; audio?: boolean;
};

const courses: C[] = [
  { key: 'c1', type: 'lecture', slug: 'sepsis', title: 'Sepsis', img: 'connect26.webp', series: 'Connect26 Highlights', categories: ['Connect26 Highlights', 'Emergency and Critical Care', 'Small Animal'],
    idealFor: 'Vet Nurses/Technicians', topic: 'Emergency and Critical Care', year: 2026, tags: ['Greencross Conference', 'sepsis', 'critical care'], speakers: ['s2'],
    summary: 'Recognising sepsis early, nursing priorities in the first hour, and monitoring the septic patient in practice.',
    lessons: [{ title: 'Sepsis', min: 48 }], notes: ['Sepsis - lecture notes'],
    quiz: [
      { q: 'Sepsis is best described as:', a: ['Any bacterial infection', 'Life-threatening organ dysfunction caused by a dysregulated response to infection', 'A fever above 40 °C', 'A positive blood culture'], c: [1] },
      { q: 'Which value is a useful marker of poor tissue perfusion?', a: ['Blood lactate', 'Blood urea', 'Total protein', 'Packed cell volume'], c: [0] },
      { q: 'Which of these are early priorities in the septic patient? (select all that apply)', type: 'multiple', a: ['Appropriate antimicrobials', 'Fluid resuscitation', 'Delaying treatment until culture results', 'Close monitoring of perfusion'], c: [0, 1, 3] }] },
  { key: 'c2', type: 'lecture', slug: 'capnography', title: 'Capnography', img: 'connect26.webp', series: 'Connect26 Highlights', categories: ['Connect26 Highlights', 'Anaesthesia', 'Small Animal'],
    idealFor: 'Vet Nurses/Technicians', topic: 'Anaesthesia', year: 2026, tags: ['Greencross Conference', 'anaesthesia', 'monitoring'], speakers: ['s2'],
    summary: 'Reading the capnograph: normal waveforms, common abnormal patterns and what to do about them during anaesthesia.',
    lessons: [{ title: 'Capnography', min: 35 }], notes: ['Capnography - waveform guide'],
    quiz: [
      { q: 'Capnography measures:', a: ['Oxygen saturation', 'Exhaled carbon dioxide', 'Blood pressure', 'Heart rate'], c: [1] },
      { q: 'A sudden fall of ETCO2 to near zero most likely means:', a: ['The patient is too deep', 'Circuit disconnection, airway obstruction or cardiac arrest', 'Hyperthermia', 'Normal recovery'], c: [1] },
      { q: 'A typical ETCO2 range in an anaesthetised dog is:', a: ['5–15 mmHg', '35–45 mmHg', '70–90 mmHg', '100–120 mmHg'], c: [1] }] },
  { key: 'c3', type: 'lecture', slug: 'approach-to-polytrauma', title: 'Approach to Polytrauma', img: 'connect26.webp', series: 'Connect26 Highlights', categories: ['Connect26 Highlights', 'Emergency and Critical Care', 'Small Animal'],
    idealFor: 'Veterinarians', topic: 'Emergency and Critical Care', year: 2026, tags: ['Greencross Conference', 'trauma', 'emergency'], speakers: ['s1'],
    summary: 'A structured primary and secondary survey for the polytrauma patient, with triage, imaging and stabilisation priorities.',
    lessons: [{ title: 'Approach to Polytrauma', min: 62 }], notes: ['Polytrauma - triage checklist'],
    quiz: [
      { q: 'In the primary survey, what is assessed first?', a: ['Airway', 'Neurological status', 'Fractures', 'Skin wounds'], c: [0] },
      { q: 'Which findings suggest hypovolaemic shock? (select all that apply)', type: 'multiple', a: ['Tachycardia', 'Pale mucous membranes', 'Prolonged capillary refill time', 'Bounding pulses'], c: [0, 1, 2] },
      { q: 'What does FAST stand for?', a: ['Fast Abdominal Surgery Technique', 'Focused Assessment with Sonography for Trauma', 'Fluid And Shock Therapy', 'First Aid Stabilisation Triage'], c: [1] }] },
  { key: 'l1', type: 'lecture', slug: 'updates-in-the-management-of-respiratory-emergencies', title: 'Updates in the Management of Respiratory Emergencies', img: 'lec-resp.webp',
    categories: ['Lecture Library', 'Emergency and Critical Care', 'Small Animal', 'Race-Approved'], idealFor: 'Veterinarians', topic: 'Emergency and Critical Care', year: 2026,
    tags: ['respiratory', 'emergency', 'oxygen'], speakers: ['s1'], summary: 'Localising respiratory distress, oxygen therapy options and when to escalate to ventilation.',
    lessons: [{ title: 'Part 1: Localising Respiratory Distress', min: 46 }, { title: 'Part 2: Oxygen Therapy and Ventilation', min: 46 }],
    notes: ['Respiratory emergencies - lecture notes', 'Oxygen therapy quick reference'],
    quiz: [
      { q: 'Stridor and noise on inspiration most often point to disease of the:', a: ['Upper airway', 'Pleural space', 'Lung tissue', 'Heart'], c: [0] },
      { q: 'Short, shallow breaths with reduced lung sounds ventrally suggest:', a: ['Pleural space disease', 'Laryngeal paralysis', 'Normal breathing', 'Tracheal collapse'], c: [0] },
      { q: 'Which are ways to give oxygen? (select all that apply)', type: 'multiple', a: ['Flow-by', 'Nasal prongs', 'Oxygen cage', 'Oral fluids'], c: [0, 1, 2] }] },
  { key: 'l2', type: 'lecture', slug: 'feline-hyperthyroidism', title: 'Feline Hyperthyroidism', img: 'lec-thyroid.webp', categories: ['Lecture Library', 'Small Animal', 'Race-Approved'],
    idealFor: 'Both', topic: 'Medicine', year: 2026, tags: ['cats', 'endocrinology', 'thyroid'], speakers: ['s3'],
    summary: 'Diagnosis, treatment choices and long-term monitoring of the hyperthyroid cat, including kidney function.',
    lessons: [{ title: 'Part 1: Diagnosis', min: 28 }, { title: 'Part 2: Treatment and Monitoring', min: 27 }], notes: ['Feline hyperthyroidism - lecture notes'],
    quiz: [
      { q: 'The most common cause of hyperthyroidism in cats is:', a: ['Thyroid carcinoma', 'Benign adenomatous hyperplasia', 'Iodine deficiency', 'Pituitary tumour'], c: [1] },
      { q: 'A classic sign is:', a: ['Weight gain', 'Weight loss despite a good appetite', 'Hair regrowth', 'Slow heart rate'], c: [1] },
      { q: 'Which test is usually the first screening test?', a: ['Total T4', 'Urine culture', 'Bile acids', 'ACTH stimulation'], c: [0] }] },
  { key: 'l3', type: 'lecture', slug: 'infectious-diseases-in-small-animal-practice', title: 'Infectious Diseases in Small Animal Practice', img: 'lec-infectious.webp',
    categories: ['Lecture Library', 'Small Animal'], idealFor: 'Veterinarians', topic: 'Medicine', year: 2025, tags: ['infectious disease', 'parvovirus', 'vaccination'], speakers: ['s3'],
    summary: 'A practical update on the infectious diseases seen most often in Australian small animal practice.', lessons: [{ title: 'Infectious Diseases in Small Animal Practice', min: 40 }] },
  { key: 'pr1', type: 'procedure', slug: 'focus-on-procedures-chest-drain-placement', title: 'Focus on Procedures – Chest Drain Placement', img: 'proc-chest.jpg',
    categories: ['Procedural Videos', 'Emergency and Critical Care', 'Small Animal'], idealFor: 'Veterinarians', topic: 'Surgery', year: 2026, tags: ['thoracic', 'chest drain', 'procedure'], speakers: ['s4'],
    summary: 'Step-by-step placement of a thoracostomy tube, with tips on positioning, securing and aftercare.', lessons: [{ title: 'Chest Drain Placement', min: 32 }],
    notes: ['Chest drain - procedure checklist'],
    quiz: [
      { q: 'A chest drain is usually placed to treat:', a: ['Recurrent pneumothorax or pleural effusion', 'Gastric dilatation', 'Urinary obstruction', 'Otitis'], c: [0] },
      { q: 'Which is important after placement?', a: ['Securing the tube and regular aspiration', 'Removing it after 5 minutes', 'Leaving it open to air', 'No monitoring is needed'], c: [0] }] },
  { key: 'pr2', type: 'procedure', slug: 'focus-on-procedures-gastrostomy-tube-placement', title: 'Focus on Procedures – Gastrostomy Tube Placement', img: 'proc-gastrostomy.jpg',
    categories: ['Procedural Videos', 'Small Animal'], idealFor: 'Veterinarians', topic: 'Surgery', year: 2026, tags: ['feeding tube', 'nutrition', 'procedure'], speakers: ['s4'],
    summary: 'Surgical gastrostomy tube placement and how to manage the tube after surgery.', lessons: [{ title: 'Gastrostomy Tube Placement', min: 31 }] },
  { key: 'pr3', type: 'procedure', slug: 'focus-on-procedures-incisional-gastropexy', title: 'Focus on Procedures – Incisional Gastropexy', img: 'proc-gastropexy.jpg',
    categories: ['Procedural Videos', 'Small Animal'], idealFor: 'Veterinarians', topic: 'Surgery', year: 2025, tags: ['GDV', 'gastropexy', 'procedure'], speakers: ['s5'],
    summary: 'A short video showing a right-sided incisional gastropexy.', lessons: [{ title: 'Incisional Gastropexy', min: 20 }],
    quiz: [
      { q: 'An incisional gastropexy is done mainly to:', a: ['Prevent GDV from happening again', 'Treat pancreatitis', 'Remove a foreign body', 'Place a feeding tube'], c: [0] },
      { q: 'The gastropexy is usually on the:', a: ['Right body wall', 'Left body wall', 'Diaphragm', 'Spleen'], c: [0] }] },
  { key: 'pw1', type: 'pathway', slug: 'feline-neurology-the-essentials', title: 'Feline Neurology: The Essentials', img: 'path-neuro.webp', categories: ['Learning Pathways', 'Small Animal'],
    idealFor: 'Veterinarians', topic: 'Neurology', year: 2026, tags: ['cats', 'neurology', 'seizures'], speakers: ['s6'],
    summary: 'A step-by-step course covering the feline neurological examination, seizures and spinal disease. Each topic has a short quiz and earns 1 structured CPD point.',
    notes: ['Feline neurology - exam sheet'],
    lessons: [
      { title: 'Topic 1: Feline Gait Abnormalities and the Neurological Examination', min: 34, quiz: [
        { q: 'The main aim of the neurological examination is to:', a: ['Localise the lesion', 'Choose a drug', 'Measure blood pressure', 'Book surgery'], c: [0] },
        { q: 'Which test checks proprioception?', a: ['Paw placement (knuckling) test', 'Menace response', 'Gag reflex', 'Tear test'], c: [0] }] },
      { title: 'Topic 2: Seizures in Cats', min: 31, quiz: [
        { q: 'First-line treatment for a cat in status epilepticus is usually a:', a: ['Benzodiazepine such as midazolam', 'Antibiotic', 'Steroid', 'Diuretic'], c: [0] },
        { q: 'A common drug for long-term seizure control in cats is:', a: ['Phenobarbital', 'Meloxicam', 'Furosemide', 'Amoxicillin'], c: [0] }] },
      { title: 'Topic 3: Spinal Diseases in the Cat', min: 36, quiz: [
        { q: 'Normal front legs with upper motor neuron signs in the back legs suggest a lesion at:', a: ['T3–L3', 'C1–C5', 'L4–S3', 'The brain stem'], c: [0] },
        { q: 'Which imaging is best for the spinal cord itself?', a: ['MRI', 'Plain radiographs only', 'Ultrasound of the abdomen', 'Echocardiography'], c: [0] }] }] },
  { key: 'pw2', type: 'pathway', slug: 'introduction-to-small-animal-cardiology', title: 'Introduction to Small Animal Cardiology', img: 'path-cardio.jpg', categories: ['Learning Pathways', 'Small Animal'],
    idealFor: 'Both', topic: 'Cardiology', year: 2026, tags: ['cardiology', 'heart failure', 'cats', 'dogs'], speakers: ['s7'],
    summary: 'Feline cardiomyopathy, emergency cardiac diagnostics and acute congestive heart failure. Each topic has a short quiz and earns 1 structured CPD point.',
    lessons: [
      { title: 'Topic 1: Feline Cardiomyopathy: Prevalence, Clinical Assessment and Prognosis', min: 38, quiz: [
        { q: 'The most common cardiomyopathy in cats is:', a: ['Hypertrophic cardiomyopathy', 'Dilated cardiomyopathy', 'Arrhythmogenic cardiomyopathy', 'Restrictive cardiomyopathy'], c: [0] },
        { q: 'The best test to diagnose cardiomyopathy is:', a: ['Echocardiography', 'Urinalysis', 'Abdominal radiograph', 'Skin scrape'], c: [0] }] },
      { title: 'Topic 2: Updates in Emergency Cardiac Diagnostics', min: 33, quiz: [
        { q: 'Which blood test helps show whether breathing difficulty in a cat is from heart disease?', a: ['NT-proBNP', 'ALT', 'Glucose', 'Calcium'], c: [0] },
        { q: 'Many B-lines on lung ultrasound suggest:', a: ['Fluid in the lung tissue, such as oedema', 'Normal lungs', 'A rib fracture', 'Gas in the stomach'], c: [0] }] },
      { title: 'Topic 3: Management of Acute Congestive Heart Failure in the Dog', min: 35, quiz: [
        { q: 'A first-line drug for acute congestive heart failure in dogs is:', a: ['Furosemide', 'Prednisolone', 'Metronidazole', 'Ketamine'], c: [0] },
        { q: 'What else is a priority?', a: ['Oxygen and keeping stress low', 'A long walk', 'Large fluid boluses', 'Withholding all treatment'], c: [0] }] }] },
  { key: 'j1', type: 'journal', slug: 'updates-in-sepsis-2025', title: 'Updates in Sepsis – 2025', img: 'jr-sepsis.webp', categories: ['Journal Library', 'Emergency'], idealFor: 'Veterinarians', year: 2025,
    tags: ['sepsis', 'journal'], speakers: [], summary: 'A summary of recent papers on the early recognition and treatment of sepsis in dogs and cats.' },
  { key: 'j2', type: 'journal', slug: 'hcm-imaging-2023', title: 'HCM Imaging – 2023', img: 'jr-hcm.webp', categories: ['Journal Library', 'Cardiology'], idealFor: 'Veterinarians', year: 2023,
    tags: ['HCM', 'echocardiography', 'journal'], speakers: [], summary: 'What recent imaging studies tell us about diagnosing and staging hypertrophic cardiomyopathy in cats.' },
  { key: 'j3', type: 'journal', slug: 'biopsy-of-brain-lesions-2024', title: 'Biopsy of Brain Lesions – 2024', img: 'jr-brain.webp', categories: ['Journal Library', 'Oncology'], idealFor: 'Veterinarians', year: 2024,
    tags: ['oncology', 'neurology', 'journal'], speakers: [], summary: 'Techniques, diagnostic yield and complication rates of brain biopsy in small animals.' },
  { key: 'w1', type: 'wfy', slug: 'resting-cortisol-concentration', title: 'Resting Cortisol Concentration as a Screening Test', img: 'wfy-cortisol.webp', categories: ['Insights', 'Watched For You'],
    idealFor: 'Veterinarians', year: 2026, tags: ['endocrinology', "Addison's"], speakers: ['s3'], summary: "We watched the latest talk on using resting cortisol to rule out hypoadrenocorticism, so you don't have to." },
  { key: 'w2', type: 'wfy', slug: 'spinal-fractures', title: 'Spinal Fractures: What We Learned', img: 'wfy-spinal.webp', categories: ['Insights', 'Watched For You'], idealFor: 'Both', year: 2026,
    tags: ['spinal', 'trauma'], speakers: ['s6'], summary: 'Key points on assessing and stabilising the patient with a suspected spinal fracture.' },
  { key: 'b1', type: 'blog', slug: 'helping-fluffy-fight-the-battle-of-the-bulge', title: 'Helping Fluffy Fight the Battle of the Bulge', img: 'blog-bulge.webp', categories: ['Insights', 'Blogs'],
    idealFor: 'Both', year: 2026, tags: ['obesity', 'nutrition'], speakers: [], summary: 'Practical ways to start the weight conversation with owners and keep pets on track.' },
  { key: 'b2', type: 'blog', slug: 'ease-those-creaky-joints', title: 'Ease Those Creaky Joints and Get Those Summer Bodies Ready', img: 'blog-joints.webp', categories: ['Insights', 'Blogs'],
    idealFor: 'Both', year: 2026, tags: ['osteoarthritis', 'pain'], speakers: [], summary: 'A quick guide to multimodal management of osteoarthritis in dogs and cats.' },
  { key: 'pc1', type: 'podcast', slug: 'a-call-to-life-with-dr-sonja-olson-chapter-4', title: 'A Call To Life with Dr Sonja Olson – Chapter 4', img: 'pod-1.jpg', categories: ['Insights', 'Podcast'],
    idealFor: 'Both', year: 2024, tags: ['wellbeing', 'podcast'], speakers: ['s8'], summary: 'Chapter 4 of the series on wellbeing, purpose and a long career in veterinary practice.', audio: true },
  { key: 'pc2', type: 'podcast', slug: 'oxygen-therapy', title: 'Vet Synapse 2024 – Oxygen Therapy – How Much is Toxic?', img: 'pod-2.jpg', categories: ['Insights', 'Podcast'],
    idealFor: 'Both', year: 2024, tags: ['oxygen', 'emergency', 'podcast'], speakers: ['s1'], summary: 'How much oxygen is too much? A practical discussion of oxygen toxicity in emergency patients.', audio: true },
  { key: 'vp1', type: 'purrspective', slug: 'vet-purrspectives-life-in-practice', title: 'Vet Purrspectives: Life in Practice', img: 'vp-1.jpg', categories: ['Insights', 'Vet Purrspectives'],
    idealFor: 'Both', year: 2026, tags: ['practice life'], speakers: [], summary: 'Real stories from vets and nurses about the highs and lows of practice life.' },
  { key: 'vp2', type: 'purrspective', slug: 'mindful-mocktails', title: 'Mindful Mocktails', img: 'vp-2.webp', categories: ['Insights', 'Vet Purrspectives'],
    idealFor: 'Both', year: 2026, tags: ['wellbeing', 'practice life'], speakers: [], summary: 'Unwinding after a long shift: a light-hearted look at looking after yourself.' },
];

function bodyFor(c: C) {
  const reading = ['journal', 'blog', 'wfy', 'purrspective', 'podcast'].includes(c.type);
  if (!reading) {
    return `<p>${c.summary}</p><h3>Learning outcomes</h3><ul><li>Describe the key steps covered in this ${c.type === 'pathway' ? 'course' : c.type}.</li><li>Apply the approach to cases in your own practice.</li><li>Know when to refer or escalate care.</li></ul>`;
  }
  return `<p><strong>${c.summary}</strong></p>
<p>This is sample text for the demo. In the real site this page holds the full ${c.type === 'podcast' ? 'episode notes' : 'article'}, written in the content editor by GreenCross staff.</p>
<h3>Key points</h3><ul><li>Summary of the main findings and what they mean in practice.</li><li>How this changes the work-up or treatment plan.</li><li>Practical tips for the clinic team.</li></ul>
<h3>Take-home message</h3><p>Use these points to guide your next case, and discuss them with your team at the next clinical meeting.</p>`;
}

async function main() {
  console.log('Seeding demo data…');
  // Clear the demo database first (children before parents), so the seed can be run again.
  const tables = ['downloadLog', 'auditLog', 'jobRun', 'setting', 'emailLog', 'formEntry', 'redirect', 'popup', 'menuItem', 'page', 'partnerRequest',
    'userBadge', 'badge', 'certificate', 'unmatchedAttendee', 'webinarAttendance', 'webinar', 'liveCourse', 'externalCe', 'ceAward', 'ceRule',
    'activityEvent', 'courseProgress', 'itemProgress', 'quizAttempt', 'answer', 'question', 'quiz', 'courseFile', 'courseSpeaker', 'speaker',
    'courseItem', 'courseCategory', 'category', 'practiceCourse', 'invoice', 'practiceMember', 'practice', 'loginAttempt', 'authToken', 'session', 'user', 'course'];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const t of tables) await (db as any)[t].deleteMany();
  const storage = path.join(process.cwd(), 'storage');
  fs.mkdirSync(path.join(storage, 'files'), { recursive: true });
  fs.mkdirSync(path.join(storage, 'uploads'), { recursive: true });

  // ---------------------------------------------------------- practices
  const p1 = await db.practice.create({ data: { id: 101, name: 'Greencross Vets Paddington (Demo)', brand: 'GreenCross', state: 'QLD', ltvId: 'LTV-P-5531', seats: 6 } });
  const p2 = await db.practice.create({ data: { id: 102, name: 'Greencross Vets Toowong (Demo)', brand: 'GreenCross', state: 'QLD', ltvId: 'LTV-P-5532', seats: 4 } });
  const p3 = await db.practice.create({ data: { id: 103, name: 'Riverside Animal Clinic (Demo, partner brand)', brand: 'Partner', state: 'NSW', ltvId: 'LTV-P-7710', seats: 3 } });

  // ---------------------------------------------------------- users
  const h = hashPassword(PW);
  const mk = (id: number, first: string, last: string, display: string, email: string, role: string, job: string, prof: string, city: string, extra: object = {}) =>
    db.user.create({ data: { id, firstName: first, lastName: last, displayName: display, email, passwordHash: h, role, jobTitle: job, profession: prof, city, phone: '04' + String(10000000 + id * 1234567).slice(0, 8), ltvId: 'LTV-U-' + (9000 + id), ...extra } });
  const sarah = await mk(1, 'Sarah', 'Mitchell', 'Dr Sarah Mitchell', 'sarah.mitchell@demo-vet.com.au', 'subscriber', 'Veterinarian', 'vet', 'Brisbane, QLD');
  const jess = await mk(2, 'Jess', 'Taylor', 'Jess Taylor', 'jess.taylor@demo-vet.com.au', 'subscriber', 'Vet Nurse', 'nurse', 'Brisbane, QLD');
  const tom = await mk(3, 'Tom', 'Nguyen', 'Dr Tom Nguyen', 'tom.nguyen@demo-vet.com.au', 'subscriber', 'Practice Manager / Veterinarian', 'vet', 'Brisbane, QLD');
  const priya = await mk(4, 'Priya', 'Shah', 'Priya Shah', 'priya.shah@demo-greencross.com.au', 'gx_admin', 'Learning & Development Lead', 'other', 'Sydney, NSW');
  // Liam keeps an old WordPress (phpass) password hash, to show old passwords still work and are upgraded on first login.
  const liam = await mk(5, 'Liam', 'Brooks', 'Liam Brooks', 'liam.brooks@demo-vet.com.au', 'subscriber', 'Vet Nurse', 'nurse', 'Brisbane, QLD', { passwordHash: phpassHash(PW, 'aB3dE5gH') });
  const alex = await mk(6, 'Alex', 'Morgan', 'Alex Morgan', 'alex.morgan@demo-vetadmin.com.au', 'vet_admin', 'Education Manager', 'other', 'Melbourne, VIC');
  const weq = await mk(7, 'WEQ', 'Support', 'WEQ Support', 'support@demo-weq.com', 'weq_admin', 'Platform Support', 'other', 'Mumbai', { country: 'India' });
  const emma = await mk(8, 'Emma', 'Wilson', 'Dr Emma Wilson', 'emma.wilson@demo-vet.com.au', 'subscriber', 'Veterinarian', 'vet', 'Brisbane, QLD', { subscriptionStatus: 'expiring', subscriptionEndsAt: new Date('2027-01-15T00:00:00+10:00') });
  const noah = await mk(9, 'Noah', 'Patel', 'Noah Patel', 'noah.patel@demo-clinic.com.au', 'subscriber', 'Vet Nurse', 'nurse', 'Sydney, NSW');
  await mk(10, 'Mia', 'Clarke', 'Mia Clarke', 'mia.clarke@demo-vet.com.au', 'subscriber', 'Veterinary Student', 'student', 'Gatton, QLD', { status: 'pending' });
  await db.formEntry.create({ data: { form: 'register', data: JSON.stringify({ name: 'Mia Clarke', email: 'mia.clarke@demo-vet.com.au', practice: 'University of Queensland (student)', jobTitle: 'Veterinary Student' }) } });

  await db.practiceMember.createMany({ data: [
    { practiceId: p1.id, userId: sarah.id }, { practiceId: p1.id, userId: jess.id }, { practiceId: p1.id, userId: tom.id, isLeader: true },
    { practiceId: p1.id, userId: liam.id }, { practiceId: p2.id, userId: emma.id, isLeader: true }, { practiceId: p3.id, userId: noah.id, isLeader: true },
  ] });
  await db.invoice.createMany({ data: [
    { id: 'INV-20187', practiceId: p1.id, issuedOn: new Date('2026-10-01T00:00:00+10:00'), period: 'October 2026', seats: 4, amount: 396, status: 'Paid' },
    { id: 'INV-20412', practiceId: p1.id, issuedOn: new Date('2026-11-01T00:00:00+11:00'), period: 'November 2026', seats: 4, amount: 396, status: 'Paid' },
    { id: 'INV-20655', practiceId: p1.id, issuedOn: new Date('2026-12-01T00:00:00+11:00'), period: 'December 2026', seats: 4, amount: 396, status: 'Due 31 Dec 2026' },
  ] });

  // ---------------------------------------------------------- catalogue
  const sp: Record<string, number> = {};
  for (const s of speakers) {
    const r = await db.speaker.create({ data: { name: s.name, credentials: s.credentials, role: s.role, bio: `${s.name} (${s.credentials}) works in ${s.role.toLowerCase()}. Sample speaker profile for the demo.` } });
    sp[s.key] = r.id;
  }
  const cat: Record<string, number> = {};
  const allCats = new Set<string>(courses.flatMap(c => c.categories));
  for (const name of allCats) {
    const kind = SECTIONS.includes(name) ? 'section' : INSIGHTS.includes(name) ? 'insight' : JOURNAL.includes(name) ? 'journal' : 'topic';
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    cat[name] = (await db.category.create({ data: { name, slug, kind } })).id;
  }

  const ids: Record<string, number> = {};
  const quizIds: Record<string, number> = {};
  const itemIds: Record<string, number[]> = {};
  let order = 0;
  const mkQuiz = async (slug: string, title: string, courseId: number, itemId: number | null, qs: Q[]) => {
    const quiz = await db.quiz.create({ data: { slug, title, courseId, itemId, passMark: 80 } });
    for (let i = 0; i < qs.length; i++) {
      const q = qs[i];
      await db.question.create({ data: { quizId: quiz.id, text: q.q, kind: q.type || 'single', sortOrder: i, explanation: q.e || '',
        answers: { create: q.a.map((a, j) => ({ text: a, correct: q.c.includes(j), sortOrder: j })) } } });
    }
    return quiz.id;
  };
  for (const c of courses) {
    const course = await db.course.create({ data: {
      slug: c.slug, title: c.title, type: c.type, series: c.series || '', summary: c.summary, body: bodyFor(c), image: '/assets/img/' + c.img,
      idealFor: c.idealFor, topic: c.topic || '', year: c.year, tags: c.tags.join(', '), sortOrder: order++, featured: ['c1', 'pr1', 'pw1'].includes(c.key),
      audioUrl: c.audio ? VIDEO : '', publishedAt: new Date(Date.now() - order * 86400000),
      categories: { create: c.categories.map(n => ({ categoryId: cat[n] })) },
      speakers: { create: c.speakers.map((k, i) => ({ speakerId: sp[k], sortOrder: i })) },
    } });
    ids[c.key] = course.id;
    itemIds[c.key] = [];
    for (let i = 0; i < (c.lessons || []).length; i++) {
      const l = c.lessons![i];
      const kind = c.type === 'pathway' ? 'topic' : 'lesson';
      const slug = c.lessons!.length === 1 ? `${c.slug}-lesson` : `${c.slug}-${kind}-${i + 1}`;
      const it = await db.courseItem.create({ data: { courseId: course.id, kind, slug, title: l.title, videoProvider: 'file', videoUrl: VIDEO, durationSeconds: l.min * 60, sortOrder: i,
        body: `<p>Watch the video to the end. Your progress is saved as you go, and you can come back to it at any time.</p>` } });
      itemIds[c.key].push(it.id);
      if (l.quiz) quizIds[`${c.key}t${i + 1}`] = await mkQuiz(`${slug}-quiz`, `Topic ${i + 1} quiz`, course.id, it.id, l.quiz);
    }
    if (c.quiz) quizIds[c.key] = await mkQuiz(`${c.slug}-quiz`, `${c.title} quiz`, course.id, null, c.quiz);
    for (let i = 0; i < (c.notes || []).length; i++) {
      const fname = `${c.slug}-notes-${i + 1}.pdf`;
      fs.writeFileSync(path.join(storage, 'files', fname), tinyPdf(c.notes![i], ['GreenCross CPD Library - sample lecture notes.', `Lecture: ${c.title}`, 'This file is a placeholder for the demo.']));
      await db.courseFile.create({ data: { courseId: course.id, title: c.notes![i], path: fname, sortOrder: i } });
    }
  }
  await db.practiceCourse.createMany({ data: [
    { practiceId: p1.id, courseId: ids.c1, dueOn: new Date('2027-02-28T00:00:00+11:00') },
    { practiceId: p1.id, courseId: ids.pw2, dueOn: new Date('2027-03-31T00:00:00+11:00') },
  ] });

  // ---------------------------------------------------------- live courses and webinars
  const lc1 = await db.liveCourse.create({ data: { slug: 'focus-on-procedures-2026', title: 'Focus on Procedures 2026', image: '/assets/img/hero-procedures.webp', provider: 'VetEducation', idealFor: 'Veterinarians',
    startsAt: new Date('2026-12-15T19:30:00+11:00'), endsAt: new Date('2027-01-20T20:30:00+11:00'), points: 3,
    summary: 'A three-part live webinar series on core surgical procedures in general practice. Each live lecture earns 1 structured CPD point.' } });
  await db.liveCourse.create({ data: { slug: 'vncon-2026', title: 'VNCON 2026 – Vet Nurse Conference', image: '/assets/img/course-vncon.webp', provider: 'VetEducation', idealFor: 'Vet Nurses/Technicians',
    startsAt: new Date('2027-03-14T09:00:00+11:00'), endsAt: new Date('2027-03-15T17:00:00+11:00'), points: 8,
    summary: 'Two days of practical sessions for veterinary nurses and technicians across emergency, anaesthesia, dentistry and wellbeing.' } });
  const web = [
    { slug: 'the-abdomen-focusing-on-procedures-of-the-liver-spleen-and-stomach', title: 'The Abdomen: Focusing on procedures of the liver, spleen and stomach', start: '2026-12-15T19:30:00+11:00', img: 'web-cat1.jpg', n: 1,
      about: 'The first lecture will focus on a range of core abdominal procedures, including liver biopsy, splenectomy and partial gastrectomy in the GDV patient.' },
    { slug: 'the-mixed-bag-focusing-on-feeding-tubes-gastropexy-and-sub-total-pericardectomy', title: 'The Mixed Bag: Focusing on feeding tubes, gastropexy and sub-total pericardectomy', start: '2026-12-16T19:30:00+11:00', img: 'web-cat2.jpg', n: 2,
      about: 'The second lecture covers feeding tube placement, incisional gastropexy and sub-total pericardectomy, with tips for each step.' },
    { slug: 'the-thorax-focusing-on-chest-drains-and-thoracotomy', title: 'The Thorax: Focusing on chest drains, thoracocentesis and thoracotomy', start: '2027-01-20T19:30:00+11:00', img: 'web-dog.jpg', n: 3,
      about: 'The third lecture covers thoracocentesis, chest drain placement and the approach to thoracotomy in general practice.' },
  ];
  const wid: number[] = [];
  for (const w of web) {
    const r = await db.webinar.create({ data: { slug: w.slug, title: w.title, summary: w.about, image: '/assets/img/' + w.img, startsAt: new Date(w.start), durationMin: 60, points: 1, lectureNo: w.n,
      liveCourseId: lc1.id, speakerId: sp.s4, idealFor: 'Veterinarians', bigmarkerId: 'demo-bm-' + (4400 + w.n), joinUrl: 'https://www.bigmarker.com/ (demo link)' } });
    wid.push(r.id);
  }

  // ---------------------------------------------------------- badges, rules, content
  await db.badge.createMany({ data: [
    { slug: 'first-lecture', name: 'First Lecture', description: 'Completed your first lecture', icon: '🎓', rule: 'first_course', threshold: 1 },
    { slug: 'quiz-master', name: 'Quiz Master', description: 'Passed 3 quizzes', icon: '🏅', rule: 'quizzes_passed', threshold: 3 },
    { slug: 'live-learner', name: 'Live Learner', description: 'Attended a live webinar', icon: '📡', rule: 'webinar', threshold: 1 },
    { slug: 'five-points', name: '5 CPD Points', description: 'Earned 5 structured points this CE year', icon: '⭐', rule: 'structured_year', threshold: 5 },
  ] });
  const from = new Date('2026-07-01T00:00:00+10:00');
  await db.ceRule.createMany({ data: [
    { version: 'gx-2026.1', contentType: 'lecture', lengthUsed: 'Total Vimeo length; 1 hour if none is found', points: 'By length', pointsKind: 'Structured with a quiz, unstructured without', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'procedure', lengthUsed: 'Total Vimeo length; 0 if none is found', points: 'By length', pointsKind: 'Structured with a quiz, unstructured without', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'pathway', lengthUsed: 'Not used for points', points: '1 per topic', pointsKind: 'Structured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'podcast', lengthUsed: 'Always 30 minutes', points: '0.5', pointsKind: 'Unstructured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'journal', lengthUsed: 'Always 15 minutes', points: '0', pointsKind: 'Unstructured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'blog', lengthUsed: 'Always 10 minutes', points: '0', pointsKind: 'Unstructured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'wfy', lengthUsed: 'Always 5 minutes', points: '0', pointsKind: 'Unstructured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'purrspective', lengthUsed: 'Always 10 minutes', points: '0', pointsKind: 'Unstructured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'webinar', lengthUsed: 'Counted as 1 hour', points: '1', pointsKind: 'Structured', effectiveFrom: from },
    { version: 'gx-2026.1', contentType: 'external', lengthUsed: 'Entered by admin or upload', points: 'As approved', pointsKind: 'Structured', effectiveFrom: from },
  ] });

  const faq = [['How do I earn CPD points?', 'Watch a lecture to the end and pass its quiz to earn structured points. Live webinars give 1 structured point each. Podcasts give 0.5 unstructured points.'],
    ['When does the CE year start?', 'The CE year runs from 1 July to 30 June. Your CE Dashboard shows each year separately.'],
    ['Can I add CPD from other providers?', 'Yes. Use “Track External CE” on your CE Dashboard to upload a certificate. It is added after approval.'],
    ['Where is my certificate?', 'Certificates appear on the lecture page and on your CE Dashboard as soon as you complete a lecture, procedure, course or live webinar.'],
    ['How do I update my card or subscription?', "Choose “My Account” in the user menu. This opens your Let's Talk Vet account."]];
  await db.page.createMany({ data: [
    { slug: 'faq', title: 'FAQ', body: faq.map(x => `<h3>${x[0]}</h3><p>${x[1]}</p>`).join(''), seoTitle: 'FAQ | GX Academy', seoDescription: 'Answers to common questions about CPD points, certificates and your account.' },
    { slug: 'terms', title: 'Terms & Conditions', body: '<p>Sample terms page. The real text will be copied from the current site. Staff can edit it in Admin &gt; Pages.</p>', seoTitle: 'Terms & Conditions | GX Academy' },
    { slug: 'privacy', title: 'Privacy Policy', body: '<p>Sample privacy page. The real text will be copied from the current site. Staff can edit it in Admin &gt; Pages.</p>', seoTitle: 'Privacy Policy | GX Academy' },
    { slug: 'contact', title: 'Contact us', body: '<p>Questions about your account, CPD or an event? Send us a message.</p>', seoTitle: 'Contact | GX Academy' },
  ] });
  const menu = [
    ['main', 'Video Library', '', 0, null], ['main', 'Journal Library', '/journal-library', 1, null], ['main', 'Upcoming Events', '', 2, null],
    ['main', 'Insights', '/scientia', 3, null], ['main', 'On-Demand Courses', '/learning-pathways', 4, null],
  ] as const;
  const mid: Record<string, number> = {};
  for (const m of menu) mid[m[1]] = (await db.menuItem.create({ data: { menu: m[0], label: m[1], url: m[2], sortOrder: m[3] } })).id;
  const sub = [
    ['Video Library', 'Connect26 Highlights', '/connect26-highlights'], ['Video Library', 'Lecture Library', '/lecture-categories'], ['Video Library', 'Procedural Videos', '/procedural-videos'],
    ['Upcoming Events', 'Webinars', '/upcoming-webinars'], ['Upcoming Events', 'Courses', '/live-courses'],
    ['Insights', 'Watched For You', '/scientia?tab=wfy'], ['Insights', 'Blogs', '/scientia?tab=blog'], ['Insights', 'Podcast', '/scientia?tab=podcast'], ['Insights', 'Vet Purrspectives', '/vet-purrspectives'],
  ];
  for (let i = 0; i < sub.length; i++) await db.menuItem.create({ data: { menu: 'main', parentId: mid[sub[i][0]], label: sub[i][1], url: sub[i][2], sortOrder: i } });
  await db.redirect.createMany({ data: [
    { fromPath: '/lecture-search-result', toPath: '/advanced-search', code: 301 },
    { fromPath: '/category-search-results', toPath: '/advanced-search', code: 301 },
    { fromPath: '/procedural-videos-new', toPath: '/procedural-videos', code: 301 },
    { fromPath: '/events', toPath: '/upcoming-webinars', code: 301 },
    { fromPath: '/register', toPath: '/webinar-membership', code: 301 },
    { fromPath: '/old-lecture-library', toPath: '/lecture-categories', code: 301, active: false },
  ] });
  await db.popup.create({ data: { title: 'Connect26 recordings are here', body: 'Watch the Connect26 Highlights on demand and earn CPD points.', showOn: '/', active: false } });

  // ---------------------------------------------------------- learning history (so dashboards are not empty)
  const markItems = async (userId: number, key: string, date: string, which?: number[]) => {
    const list = itemIds[key].filter((_, i) => !which || which.includes(i));
    for (const itemId of list) await db.itemProgress.upsert({ where: { userId_itemId: { userId, itemId } }, create: { userId, itemId, ranges: '[[0,1]]', watched: 1, position: 1, completedAt: new Date(date + 'T11:00:00+11:00') }, update: {} });
  };
  const pass = async (userId: number, quizKey: string, date: string, score = 100) => {
    const quizId = quizIds[quizKey];
    const total = await db.question.count({ where: { quizId } });
    await db.quizAttempt.create({ data: { quizId, userId, startedAt: new Date(date + 'T11:30:00+11:00'), submittedAt: new Date(date + 'T11:40:00+11:00'), total, correct: Math.round((score / 100) * total), score, passed: score >= 80 } });
  };
  const start = (userId: number, key: string, date: string, extra: object = {}) =>
    db.courseProgress.upsert({ where: { userId_courseId: { userId, courseId: ids[key] } }, create: { userId, courseId: ids[key], startedAt: new Date(date + 'T10:00:00+11:00'), ...extra }, update: extra });
  const completeVideo = async (userId: number, key: string, date: string, score = 100) => {
    await start(userId, key, date);
    await markItems(userId, key, date);
    const c = courses.find(x => x.key === key)!;
    for (let i = 0; i < (c.lessons || []).length; i++) if (c.lessons![i].quiz) await pass(userId, `${key}t${i + 1}`, date);
    if (c.quiz) await pass(userId, key, date, score);
    await recompute(userId, ids[key], date);
  };
  const completeReading = async (userId: number, key: string, date: string) => {
    await start(userId, key, date, { readSeconds: 99999 });
    await recompute(userId, ids[key], date);
  };
  await completeVideo(sarah.id, 'c3', '2026-12-05');
  await completeReading(sarah.id, 'pc1', '2026-11-20');
  await completeReading(sarah.id, 'j1', '2026-10-02');
  await completeVideo(sarah.id, 'pr1', '2026-03-10');
  await completeVideo(sarah.id, 'l3', '2026-02-14');
  await completeVideo(jess.id, 'c1', '2026-12-02');
  await completeReading(jess.id, 'b1', '2026-11-11');
  await completeVideo(tom.id, 'pr1', '2026-09-18');
  await completeVideo(tom.id, 'l2', '2026-08-21', 80);
  await completeVideo(emma.id, 'c2', '2026-11-28');
  await completeVideo(noah.id, 'c1', '2026-10-14');
  // In progress
  await start(sarah.id, 'l2', '2026-12-10', { lastItemId: itemIds.l2[1] });
  await markItems(sarah.id, 'l2', '2026-12-10', [0]);
  await db.itemProgress.create({ data: { userId: sarah.id, itemId: itemIds.l2[1], ranges: '[[0,0.35]]', watched: 0.35, position: 0.35 } });
  await recompute(sarah.id, ids.l2);
  await start(sarah.id, 'pw1', '2026-12-08', { lastItemId: itemIds.pw1[1] });
  await markItems(sarah.id, 'pw1', '2026-12-08', [0]);
  await pass(sarah.id, 'pw1t1', '2026-12-08');
  await db.itemProgress.create({ data: { userId: sarah.id, itemId: itemIds.pw1[1], ranges: '[[0,0.2]]', watched: 0.2, position: 0.2 } });
  await recompute(sarah.id, ids.pw1);
  await start(jess.id, 'c2', '2026-12-12', { lastItemId: itemIds.c2[0] });
  await db.itemProgress.create({ data: { userId: jess.id, itemId: itemIds.c2[0], ranges: '[[0,0.6]]', watched: 0.6, position: 0.6 } });
  await recompute(jess.id, ids.c2);
  await start(tom.id, 'pw2', '2026-12-01', { lastItemId: itemIds.pw2[0] });
  await markItems(tom.id, 'pw2', '2026-12-01', [0]);
  await pass(tom.id, 'pw2t1', '2026-12-01');
  await recompute(tom.id, ids.pw2);

  // Webinar attendance (from BigMarker in the real site)
  await recordAttendance(sarah.id, wid[0], 58, 'bigmarker');
  await recordAttendance(tom.id, wid[0], 60, 'bigmarker');
  await recordAttendance(tom.id, wid[1], 55, 'bigmarker');
  await db.unmatchedAttendee.create({ data: { webinarId: wid[0], email: 'drsmith.vet@personal-mail.example', name: 'A Smith', minutes: 47 } });

  // External CE
  const cert = (name: string) => { const f = `seed-${name}.pdf`; fs.writeFileSync(path.join(storage, 'uploads', f), tinyPdf('Certificate of attendance', [name, 'Sample uploaded certificate for the demo.'])); return { filePath: f, fileName: name + '.pdf' }; };
  await addExternal(sarah.id, { title: 'AVA Annual Conference 2026', date: '2026-08-12', venue: 'Brisbane Convention Centre', hours: 6 }, cert('AVA-2026-certificate'), 'admin', alex.id);
  await addExternal(sarah.id, { title: 'Regional CPD Night: Dermatology', date: '2026-11-27', venue: 'Paddington Bowls Club', hours: 2 }, cert('derm-night-certificate'), 'upload');
  await addExternal(jess.id, { title: 'VNCON 2025', date: '2025-09-20', venue: 'Online', hours: 8 }, cert('vncon-2025'), 'admin', alex.id);

  // Logins and old-site history
  const logins: [number, string][] = [[sarah.id, '2026-12-17T08:12:00+11:00'], [jess.id, '2026-12-16T19:02:00+11:00'], [tom.id, '2026-12-17T07:40:00+11:00'],
    [priya.id, '2026-12-15T10:15:00+11:00'], [alex.id, '2026-12-16T09:05:00+11:00'], [emma.id, '2026-11-28T18:30:00+11:00'], [noah.id, '2026-10-14T20:10:00+11:00']];
  for (const [userId, at] of logins) {
    await db.activityEvent.create({ data: { userId, type: 'login', createdAt: new Date(at) } });
    await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date(at) } });
  }
  await db.activityEvent.createMany({ data: [
    { userId: sarah.id, type: 'login', legacy: true, createdAt: new Date('2026-05-02T09:00:00+10:00'), meta: '{"source":"wp_user_activity_log"}' },
    { userId: jess.id, type: 'login', legacy: true, createdAt: new Date('2026-04-18T19:30:00+10:00'), meta: '{"source":"wp_user_activity_log"}' },
  ] });
  for (const u of [sarah, jess, tom, emma, noah, liam]) await checkBadges(u.id);

  // ---------------------------------------------------------- logs (connections, email, partner, audit)
  const ago = (h: number) => new Date(Date.now() - h * 3600000);
  await db.jobRun.createMany({ data: [
    { job: 'bigmarker_sync', status: 'ok', message: 'Webinar 2: 2 attendance records (sample data)', startedAt: ago(30), finishedAt: ago(30) },
    { job: 'session_cleanup', status: 'ok', message: '3 expired sessions closed', startedAt: ago(1), finishedAt: ago(1) },
    { job: 'ce_total_check', status: 'ok', message: 'All saved totals equal the awards', startedAt: ago(10), finishedAt: ago(10) },
    { job: 'subscription_check', status: 'failed', message: "Let's Talk Vet connection is on hold (no API key yet)", startedAt: ago(5), finishedAt: ago(5) },
    { job: 'vimeo_length', status: 'ok', message: 'Lengths checked for 17 videos (demo uses a local sample video)', startedAt: ago(48), finishedAt: ago(48) },
  ] });
  await db.emailLog.createMany({ data: [
    { to: 'sarah.mitchell@demo-vet.com.au', template: 'external_ce_decision', subject: 'Your external CE entry was approved', body: 'Hi Sarah,\n\nYour entry "AVA Annual Conference 2026" was approved.', createdAt: ago(200) },
    { to: 'alex.morgan@demo-vetadmin.com.au', template: 'admin_new_registration', subject: 'New registration waiting for approval', body: 'Mia Clarke (mia.clarke@demo-vet.com.au) has registered. Approve or reject in Admin > Registrations.', createdAt: ago(20) },
  ] });
  await db.partnerRequest.createMany({ data: [
    { direction: 'in', endpoint: 'POST /wp-json/crm/v1/create-user', status: 200, ok: true, request: '{"email":"emma.wilson@demo-vet.com.au"}', response: '{"user_id":8}', createdAt: ago(400) },
    { direction: 'in', endpoint: 'POST /wp-json/crm/v1/assign-group-leader', status: 200, ok: true, request: '{"user_id":8,"group_id":102}', response: '{"ok":true}', createdAt: ago(399) },
    { direction: 'out', endpoint: 'POST auth-service/open/v1/login-codes', status: 200, ok: true, request: '{"email":"tom.nguyen@demo-vet.com.au"}', response: '{"code":"(mock)"}', createdAt: ago(26) },
  ] });
  await db.auditLog.create({ data: { userId: alex.id, userName: alex.displayName, action: 'approve', entity: 'external_ce', entityId: '1', summary: 'Approved external CE "AVA Annual Conference 2026" for Dr Sarah Mitchell', createdAt: ago(200) } });

  // Postgres only: the rows above use fixed ids (users 1-10, practices 101-103), which do not move
  // Postgres' id counters. Move every counter past the highest id so new records don't clash.
  if ((process.env.DATABASE_URL || '').startsWith('postgres')) {
    await db.$executeRawUnsafe(`DO $$ DECLARE r record; BEGIN
      FOR r IN SELECT s.relname AS seq, t.relname AS tbl, a.attname AS col
        FROM pg_class s JOIN pg_depend d ON d.objid = s.oid
        JOIN pg_class t ON d.refobjid = t.oid
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
        WHERE s.relkind = 'S'
      LOOP
        EXECUTE format('SELECT setval(%L, COALESCE((SELECT MAX(%I) FROM %I), 0) + 1, false)', quote_ident(r.seq), r.col, r.tbl);
      END LOOP;
    END $$;`);
  }
  console.log('Done. Users:', await db.user.count(), '| Courses:', await db.course.count(), '| Awards:', await db.ceAward.count(), '| Certificates:', await db.certificate.count());
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
