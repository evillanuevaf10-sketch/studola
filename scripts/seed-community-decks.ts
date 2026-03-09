/**
 * seed-community-decks.ts
 *
 * Seeds the Marketplace with community-style medical flashcard decks.
 * Covers a broader range of topics than the curated starter set.
 *
 * Two modes:
 *   1. `--from-apkg <dir>` — Reads .apkg files from a directory, parses them,
 *      and inserts them as shared decks in the marketplace.
 *   2. (default) — Uses built-in community deck data to seed decks covering
 *      MCAT, Step 1, Step 2, Step 3, COMLEX, DAT, and Pre-Med topics.
 *
 * Usage:
 *   npx tsx scripts/seed-community-decks.ts
 *   npx tsx scripts/seed-community-decks.ts --from-apkg ./apkg_downloads
 *
 * Requires DATABASE_URL environment variable.
 */
import { drizzle } from "drizzle-orm/mysql2";
import * as mysql from "mysql2";
import { eq, and } from "drizzle-orm";
import {
  users,
  customDecks,
  customDeckCards,
  sharedDecks,
} from "../drizzle/schema";
import * as fs from "fs";
import * as path from "path";

// ─── System User ─────────────────────────────────────────────────────────────
const SYSTEM_USER_OPEN_ID = "system-medola-community";
const SYSTEM_USER_NAME = "Medola Community";

// ─── Types ───────────────────────────────────────────────────────────────────
interface SeedCard {
  front: string;
  back: string;
  type: "basic" | "cloze";
}
interface SeedDeck {
  title: string;
  description: string;
  examTag: "mcat" | "step1" | "step2" | "premed" | "other";
  subjectTag: string;
  cards: SeedCard[];
}

// ─── Community Deck Data ─────────────────────────────────────────────────────
const COMMUNITY_DECKS: SeedDeck[] = [
  // ── MCAT: Physics & Math ────────────────────────────────────────────────────
  {
    title: "MCAT Physics: Mechanics & Waves",
    description: "Community deck covering kinematics, Newton's laws, energy, momentum, waves, and sound — all high-yield MCAT physics topics.",
    examTag: "mcat",
    subjectTag: "Physics",
    cards: [
      { front: "What is Newton's Second Law?", back: "<b>F = ma</b><br>Net force equals mass times acceleration. Direction of acceleration is the same as the direction of net force.", type: "basic" },
      { front: "{{c1::Kinetic energy}} is defined as <b>KE = ½mv²</b>, where m is mass and v is {{c2::velocity}}.", back: "Kinetic energy is the energy of motion. It is always positive (scalar quantity).", type: "cloze" },
      { front: "What is the work-energy theorem?", back: "<b>W_net = ΔKE</b><br>The net work done on an object equals its change in kinetic energy. W = Fd·cosθ for constant force.", type: "basic" },
      { front: "Define the period of a simple pendulum.", back: "<b>T = 2π√(L/g)</b><br>Period depends only on length (L) and gravitational acceleration (g), NOT on mass or amplitude (for small angles).", type: "basic" },
      { front: "{{c1::Constructive interference}} occurs when two waves are {{c2::in phase}} (phase difference = 0 or 2π), resulting in {{c3::increased amplitude}}.", back: "Constructive interference: amplitudes add. Destructive interference: amplitudes cancel (waves 180° out of phase).", type: "cloze" },
      { front: "What is the Doppler effect?", back: "The <b>Doppler effect</b> is the change in observed frequency when the source or observer is moving.<br>f_obs = f_source × (v ± v_obs)/(v ∓ v_source)<br>Moving toward each other → higher frequency; moving apart → lower frequency.", type: "basic" },
      { front: "State the law of conservation of momentum.", back: "In a closed system with no external forces, <b>total momentum is conserved</b>:<br>p_initial = p_final<br>p = mv (vector quantity)<br>Applies to both elastic and inelastic collisions.", type: "basic" },
      { front: "{{c1::Hooke's Law}} states that the restoring force of a spring is F = {{c2::-kx}}, where k is the spring constant and x is the displacement.", back: "Negative sign indicates the force opposes displacement. Elastic potential energy: PE = ½kx².", type: "cloze" },
      { front: "What is the relationship between frequency, wavelength, and wave speed?", back: "<b>v = fλ</b><br>Wave speed = frequency × wavelength<br>For light in vacuum: v = c = 3×10⁸ m/s<br>Frequency does NOT change when a wave enters a new medium; wavelength and speed do.", type: "basic" },
      { front: "Define torque and give its formula.", back: "<b>τ = r × F = rF·sinθ</b><br>Torque is the rotational equivalent of force. r = moment arm (perpendicular distance from pivot to line of action of force). Units: N·m.", type: "basic" },
    ],
  },
  // ── MCAT: Organic Chemistry ─────────────────────────────────────────────────
  {
    title: "MCAT Organic Chemistry: Reactions & Mechanisms",
    description: "High-yield orgo reactions, mechanisms, and functional group transformations tested on the MCAT.",
    examTag: "mcat",
    subjectTag: "Organic Chemistry",
    cards: [
      { front: "What is an SN2 reaction and what are its key features?", back: "<b>SN2 (bimolecular nucleophilic substitution):</b><br>• One-step mechanism (concerted)<br>• Rate = k[substrate][nucleophile]<br>• Inversion of stereochemistry (Walden inversion)<br>• Favored by: primary substrates, strong nucleophiles, polar aprotic solvents", type: "basic" },
      { front: "{{c1::SN1 reactions}} proceed via a {{c2::carbocation}} intermediate and show {{c3::racemization}} at the chiral center.", back: "SN1: two-step, rate depends only on substrate concentration. Favored by tertiary substrates, weak nucleophiles, polar protic solvents.", type: "cloze" },
      { front: "What is Markovnikov's rule?", back: "In addition reactions to alkenes, the <b>hydrogen adds to the carbon with more hydrogens</b> (the less substituted carbon), and the electrophile adds to the more substituted carbon.<br>Rationale: more stable carbocation intermediate forms at more substituted carbon.", type: "basic" },
      { front: "Describe the mechanism of aldol condensation.", back: "<b>Aldol condensation:</b><br>1. Base removes α-hydrogen → enolate forms<br>2. Enolate attacks carbonyl of another molecule → β-hydroxy carbonyl (aldol product)<br>3. Dehydration (with heat) → α,β-unsaturated carbonyl (condensation product)<br>Requires α-hydrogen on at least one carbonyl compound.", type: "basic" },
      { front: "{{c1::Fischer esterification}} is the acid-catalyzed reaction between a {{c2::carboxylic acid}} and an {{c3::alcohol}} to form an ester and water.", back: "Mechanism: protonation of carbonyl → nucleophilic attack by alcohol → proton transfers → loss of water → ester. Reversible; use excess alcohol or remove water to drive forward.", type: "cloze" },
      { front: "What is the difference between E1 and E2 elimination?", back: "<b>E1:</b> Two-step, carbocation intermediate, rate = k[substrate], gives Zaitsev product, favored by tertiary substrates + weak base<br><b>E2:</b> One-step (concerted), rate = k[substrate][base], requires anti-periplanar geometry, strong bulky base favors Hofmann product", type: "basic" },
      { front: "What reagents are used to oxidize a primary alcohol to a carboxylic acid?", back: "<b>Strong oxidizing agents:</b> KMnO₄ (acidic), K₂Cr₂O₇/H₂SO₄, Jones reagent (CrO₃/H₂SO₄)<br>To stop at aldehyde: PCC (pyridinium chlorochromate) in CH₂Cl₂ — mild, anhydrous<br>Secondary alcohols → ketones with any of the above.", type: "basic" },
      { front: "{{c1::Diels-Alder}} is a [{{c2::4+2}}] cycloaddition between a {{c3::diene}} (4π) and a {{c4::dienophile}} (2π).", back: "Requires s-cis diene conformation. Electron-withdrawing groups on dienophile accelerate reaction. Stereospecific: syn addition, endo rule applies.", type: "cloze" },
    ],
  },
  // ── Step 1: Microbiology ─────────────────────────────────────────────────────
  {
    title: "Step 1: Microbiology High-Yield",
    description: "Community-curated microbiology deck for USMLE Step 1: bacteria, viruses, fungi, and parasites with clinical correlations.",
    examTag: "step1",
    subjectTag: "Microbiology",
    cards: [
      { front: "What is the Gram stain result and key virulence factor of Streptococcus pneumoniae?", back: "<b>Gram-positive diplococci</b><br>Key virulence factor: <b>polysaccharide capsule</b> (antiphagocytic)<br>Causes: pneumonia, meningitis, otitis media, sinusitis<br>IgA protease helps colonize respiratory tract. Optochin-sensitive, bile-soluble.", type: "basic" },
      { front: "{{c1::Staphylococcus aureus}} produces {{c2::protein A}}, which binds the Fc region of IgG and inhibits {{c3::opsonization}} and complement activation.", back: "S. aureus is coagulase-positive, catalase-positive, Gram-positive coccus in clusters. Also produces: TSST-1, exfoliatin, Panton-Valentine leukocidin.", type: "cloze" },
      { front: "What is the mechanism of action of penicillin?", back: "Penicillin inhibits <b>transpeptidase (PBP — penicillin-binding protein)</b>, preventing cross-linking of peptidoglycan in bacterial cell walls.<br>Bactericidal. Works only on actively dividing bacteria.<br>Resistance: β-lactamase cleaves the β-lactam ring.", type: "basic" },
      { front: "Name the TORCH infections and their key neonatal findings.", back: "<b>T</b>oxoplasma: chorioretinitis, hydrocephalus, intracranial calcifications<br><b>O</b>ther (syphilis, HIV, VZV, parvovirus B19)<br><b>R</b>ubella: cataracts, heart defects (PDA), deafness<br><b>C</b>MV: periventricular calcifications, sensorineural hearing loss (most common congenital infection)<br><b>H</b>erpes (HSV-2): encephalitis, skin vesicles", type: "basic" },
      { front: "{{c1::HIV}} uses {{c2::reverse transcriptase}} to convert its {{c3::RNA genome}} into {{c4::double-stranded DNA}}, which integrates into the host genome.", back: "HIV is an enveloped ssRNA retrovirus. Targets CD4+ T cells, macrophages, dendritic cells. gp120 binds CD4; gp41 mediates fusion.", type: "cloze" },
      { front: "What is the mechanism of Clostridium botulinum toxin?", back: "<b>Botulinum toxin</b> cleaves <b>SNARE proteins</b> (specifically SNAP-25 and synaptobrevin), preventing ACh release at the neuromuscular junction.<br>Results in: flaccid paralysis, descending weakness, diplopia, dysarthria, dysphagia<br>Spores found in honey (infant botulism) and improperly canned foods.", type: "basic" },
      { front: "Describe the life cycle of Plasmodium falciparum.", back: "<b>Mosquito phase:</b> Sporozoites in Anopheles saliva → injected into human<br><b>Liver phase:</b> Sporozoites → hepatocytes → merozoites (exoerythrocytic)<br><b>RBC phase:</b> Merozoites invade RBCs → trophozoites → schizonts → rupture → fever<br>P. falciparum: no dormant hypnozoites, infects all RBC ages, causes cerebral malaria", type: "basic" },
      { front: "{{c1::Candida albicans}} forms {{c2::pseudohyphae}} and {{c3::germ tubes}} at 37°C, distinguishing it from other Candida species.", back: "Candida: dimorphic, part of normal flora. Causes thrush, vaginitis, esophagitis (AIDS-defining), disseminated candidiasis in immunocompromised. Treat with fluconazole (azole) or amphotericin B for severe cases.", type: "cloze" },
      { front: "What is the mechanism of fluoroquinolone antibiotics?", back: "Fluoroquinolones (e.g., ciprofloxacin, levofloxacin) inhibit <b>DNA gyrase (topoisomerase II)</b> in Gram-negatives and <b>topoisomerase IV</b> in Gram-positives, preventing DNA supercoiling relief.<br>Bactericidal. Broad spectrum. Avoid in children (cartilage damage) and pregnancy.", type: "basic" },
      { front: "What are the key features of Mycobacterium tuberculosis?", back: "<b>Acid-fast bacillus</b> (mycolic acid-rich cell wall)<br>Obligate aerobe → upper lobes of lung<br>Slow-growing (3-8 weeks on Löwenstein-Jensen agar)<br>Ghon complex: primary infection (lower lobe + hilar lymph nodes)<br>Reactivation: upper lobe cavitation, hemoptysis<br>PPD/IGRA for screening; treat with RIPE (rifampin, INH, pyrazinamide, ethambutol)", type: "basic" },
    ],
  },
  // ── Step 1: Immunology ──────────────────────────────────────────────────────
  {
    title: "Step 1: Immunology & Hypersensitivity",
    description: "Immunology essentials for USMLE Step 1: innate/adaptive immunity, hypersensitivity reactions, immunodeficiencies, and transplant immunology.",
    examTag: "step1",
    subjectTag: "Immunology",
    cards: [
      { front: "Classify the four types of hypersensitivity reactions (Gell-Coombs).", back: "<b>Type I (Anaphylactic):</b> IgE-mediated, mast cells/basophils, immediate (minutes)<br><b>Type II (Cytotoxic):</b> IgG/IgM against cell surface antigens, complement activation<br><b>Type III (Immune complex):</b> IgG complexes deposit in tissues, complement activation<br><b>Type IV (Delayed/Cell-mediated):</b> T-cell mediated, 48-72h, no antibody", type: "basic" },
      { front: "{{c1::DiGeorge syndrome}} results from failure of development of the {{c2::3rd and 4th pharyngeal pouches}}, leading to absence of the {{c3::thymus}} and parathyroid glands.", back: "DiGeorge: 22q11 deletion. Features: T-cell deficiency, hypocalcemia (tetany), conotruncal heart defects, cleft palate. Low T cells, normal B cells.", type: "cloze" },
      { front: "What is the mechanism of action of cyclosporine?", back: "Cyclosporine binds <b>cyclophilin</b> → inhibits <b>calcineurin</b> → prevents dephosphorylation of NFAT → blocks IL-2 transcription → suppresses T-cell activation.<br>Used in: transplant rejection, autoimmune diseases.<br>Toxicity: nephrotoxicity, hypertension, hirsutism, gingival hyperplasia.", type: "basic" },
      { front: "What are the features of Bruton's agammaglobulinemia?", back: "<b>X-linked</b> (BTK gene mutation) → failure of B-cell maturation at pre-B stage<br>No mature B cells, no immunoglobulins<br>Recurrent bacterial infections after 6 months (maternal IgG wanes)<br>Normal T-cell function<br>Treatment: IVIG replacement", type: "basic" },
      { front: "{{c1::NK cells}} kill target cells by releasing {{c2::perforin}} and {{c3::granzymes}}, and by expressing {{c4::FasL}} which binds Fas on target cells.", back: "NK cells are innate lymphocytes (CD16+, CD56+). They kill cells that lack MHC I (missing self) or are coated with IgG (ADCC via CD16/FcγRIII).", type: "cloze" },
      { front: "Describe the complement pathways and their activation triggers.", back: "<b>Classical:</b> Ag-Ab complexes (IgG/IgM) → C1q binding<br><b>Lectin:</b> Mannose-binding lectin binds microbial mannose<br><b>Alternative:</b> Spontaneous C3 hydrolysis, stabilized by microbial surfaces<br>All converge at C3 → C3a (anaphylatoxin) + C3b (opsonin) → MAC (C5b-9) → cell lysis", type: "basic" },
      { front: "What is the difference between MHC class I and class II?", back: "<b>MHC I (HLA-A, B, C):</b> On all nucleated cells. Presents endogenous peptides (8-10 aa) to CD8+ cytotoxic T cells. β2-microglobulin.<br><b>MHC II (HLA-DR, DP, DQ):</b> On APCs (dendritic cells, macrophages, B cells). Presents exogenous peptides (13-25 aa) to CD4+ helper T cells.", type: "basic" },
    ],
  },
  // ── Step 2: Cardiology ──────────────────────────────────────────────────────
  {
    title: "Step 2 CK: Cardiology Rapid Review",
    description: "High-yield cardiology for USMLE Step 2 CK: ACS, heart failure, arrhythmias, valvular disease, and hypertension management.",
    examTag: "step2",
    subjectTag: "Cardiology",
    cards: [
      { front: "What is the initial management of STEMI?", back: "<b>MONA + reperfusion:</b><br>• Morphine (pain), Oxygen (if SpO2 <90%), Nitrates, Aspirin 325mg<br>• <b>Primary PCI</b> if available within 90 min (door-to-balloon)<br>• Fibrinolysis if PCI not available within 120 min<br>• Add: heparin, P2Y12 inhibitor (clopidogrel/ticagrelor), statin<br>• Avoid: NSAIDs, β-blockers if acute HF/cardiogenic shock", type: "basic" },
      { front: "{{c1::Heart failure with reduced ejection fraction (HFrEF)}} is defined as EF {{c2::< 40%}} and is treated with {{c3::ACE inhibitors}}, {{c4::β-blockers}}, and {{c5::spironolactone}}.", back: "HFrEF mortality-reducing drugs: ACEi/ARB, β-blocker (carvedilol, metoprolol succinate, bisoprolol), spironolactone, ARNI (sacubitril/valsartan), SGLT2i. Diuretics for symptom relief.", type: "cloze" },
      { front: "What ECG findings are seen in hyperkalemia?", back: "<b>Progressive ECG changes with rising K+:</b><br>5.5-6.5: Peaked (tall, narrow, symmetric) T waves<br>6.5-7.5: Prolonged PR, widened QRS<br>>7.5: Sine wave pattern, VF, asystole<br>Treatment: Calcium gluconate (membrane stabilization), insulin+glucose, sodium bicarbonate, kayexalate, dialysis", type: "basic" },
      { front: "What are the indications for anticoagulation in atrial fibrillation?", back: "<b>CHA₂DS₂-VASc score ≥ 2</b> (men) or ≥ 3 (women) → anticoagulate<br>C: CHF (1), H: HTN (1), A₂: Age ≥75 (2), D: DM (1), S₂: Stroke/TIA (2), V: Vascular disease (1), A: Age 65-74 (1), Sc: Sex category female (1)<br>Preferred: DOACs (apixaban, rivaroxaban) over warfarin unless valvular AF", type: "basic" },
      { front: "{{c1::Aortic stenosis}} classically presents with the triad of {{c2::angina}}, {{c3::syncope}}, and {{c4::heart failure}}, with a {{c5::crescendo-decrescendo}} systolic murmur at the right upper sternal border.", back: "AS: harsh systolic ejection murmur, radiates to carotids, pulsus parvus et tardus. Severe AS: AVA <1 cm², mean gradient >40 mmHg. Treatment: TAVR or surgical AVR.", type: "cloze" },
      { front: "What is the first-line treatment for hypertensive emergency?", back: "<b>Hypertensive emergency:</b> BP >180/120 with end-organ damage (encephalopathy, AKI, MI, aortic dissection)<br>Goal: Reduce MAP by 25% in first hour (NOT to normal)<br>IV agents: nicardipine, labetalol, clevidipine<br>Exception: Aortic dissection → target SBP <120 with esmolol + nitroprusside", type: "basic" },
      { front: "Describe the management of stable angina.", back: "<b>Lifestyle:</b> Exercise, smoking cessation, diet<br><b>Medical:</b><br>• Aspirin 81mg daily<br>• β-blocker (first-line anti-anginal)<br>• Nitrates (sublingual PRN, long-acting for prevention)<br>• Statin (high-intensity)<br>• ACEi if DM or LV dysfunction<br><b>Revascularization:</b> PCI or CABG if refractory or high-risk anatomy", type: "basic" },
    ],
  },
  // ── Step 2: Psychiatry ──────────────────────────────────────────────────────
  {
    title: "Step 2 CK: Psychiatry Essentials",
    description: "Psychiatry for USMLE Step 2 CK: DSM-5 diagnoses, pharmacotherapy, and clinical management of common psychiatric conditions.",
    examTag: "step2",
    subjectTag: "Psychiatry",
    cards: [
      { front: "What are the DSM-5 criteria for Major Depressive Disorder (MDD)?", back: "<b>≥5 symptoms for ≥2 weeks</b>, must include depressed mood or anhedonia:<br>SIG E CAPS: Sleep (↑ or ↓), Interest ↓ (anhedonia), Guilt/worthlessness, Energy ↓, Concentration ↓, Appetite/weight change, Psychomotor agitation/retardation, Suicidal ideation<br>Causes significant impairment; not due to substances or medical condition.", type: "basic" },
      { front: "{{c1::Lithium}} is used for {{c2::bipolar disorder}} and has a narrow therapeutic index ({{c3::0.6–1.2 mEq/L}}). Toxicity signs include {{c4::tremor, polyuria, and confusion}}.", back: "Lithium monitoring: serum levels, TSH (hypothyroidism), BMP (nephrogenic DI). Teratogenic (Ebstein anomaly). NSAIDs and thiazides increase lithium levels.", type: "cloze" },
      { front: "What is the first-line treatment for PTSD?", back: "<b>First-line:</b> Trauma-focused CBT (prolonged exposure, EMDR)<br><b>Pharmacotherapy:</b> SSRIs (sertraline, paroxetine — FDA approved), SNRIs<br>Prazosin for nightmares<br>Avoid benzodiazepines (worsen outcomes, risk of dependence)<br>Diagnosis: >1 month after trauma, intrusion + avoidance + negative cognitions + hyperarousal", type: "basic" },
      { front: "What distinguishes schizophrenia from schizoaffective disorder?", back: "<b>Schizophrenia:</b> ≥6 months of symptoms, ≥1 month active phase (positive/negative symptoms), NO prominent mood episodes<br><b>Schizoaffective disorder:</b> Meets criteria for schizophrenia PLUS prominent mood episode (MDD or mania) for majority of illness duration; psychosis present for ≥2 weeks WITHOUT mood symptoms", type: "basic" },
      { front: "{{c1::Clozapine}} is used for {{c2::treatment-resistant schizophrenia}} and requires monitoring for {{c3::agranulocytosis}} (ANC monitoring weekly for 6 months, then biweekly).", back: "Clozapine: most effective antipsychotic, also reduces suicidality. Other side effects: metabolic syndrome, myocarditis, seizures, hypersalivation. Requires REMS program.", type: "cloze" },
      { front: "What are the features of serotonin syndrome vs. neuroleptic malignant syndrome?", back: "<b>Serotonin syndrome:</b> Excess serotonin (SSRIs, MAOIs, triptans, tramadol)<br>Triad: altered mental status, autonomic instability, neuromuscular abnormalities (hyperreflexia, clonus, myoclonus)<br>Onset: hours<br><b>NMS:</b> Antipsychotic use<br>Triad: altered mental status, autonomic instability, lead-pipe rigidity<br>Onset: days to weeks; elevated CK", type: "basic" },
    ],
  },
  // ── Pre-Med: Cell Biology ───────────────────────────────────────────────────
  {
    title: "Pre-Med: Cell Biology & Genetics",
    description: "Foundational cell biology and genetics for pre-med students: cell cycle, DNA replication, transcription, translation, and inheritance.",
    examTag: "premed",
    subjectTag: "Cell Biology",
    cards: [
      { front: "What are the phases of the cell cycle and their key events?", back: "<b>Interphase:</b><br>• G1: Cell growth, protein synthesis<br>• S: DNA replication (each chromosome duplicated)<br>• G2: Preparation for division, organelle duplication<br><b>Mitosis (PMAT):</b> Prophase, Metaphase, Anaphase, Telophase<br>• Cytokinesis: cytoplasm divides<br>G0: quiescent phase (neurons, muscle cells)", type: "basic" },
      { front: "{{c1::Tumor suppressor genes}} normally {{c2::inhibit cell proliferation}}. Loss of function requires mutation of {{c3::both alleles}} (two-hit hypothesis, Knudson).", back: "Examples: p53 (guardian of genome), Rb (retinoblastoma), BRCA1/2, APC. Proto-oncogenes: one mutated allele sufficient (gain of function).", type: "cloze" },
      { front: "What is the difference between mitosis and meiosis?", back: "<b>Mitosis:</b> 1 division, 2 diploid (2n) daughter cells, somatic cells, no crossing over<br><b>Meiosis:</b> 2 divisions, 4 haploid (n) daughter cells, germ cells<br>Meiosis I: homologous chromosomes separate (crossing over in prophase I)<br>Meiosis II: sister chromatids separate (like mitosis)", type: "basic" },
      { front: "Describe the central dogma of molecular biology.", back: "<b>DNA → RNA → Protein</b><br>Transcription: DNA → mRNA (RNA polymerase, nucleus)<br>Translation: mRNA → protein (ribosomes, cytoplasm)<br>Reverse transcription: RNA → DNA (retroviruses, telomerase)<br>Replication: DNA → DNA (DNA polymerase, requires primer)", type: "basic" },
      { front: "{{c1::Autosomal dominant}} inheritance: affected individuals have a {{c2::50%}} chance of passing the trait to each offspring. Examples include {{c3::Huntington disease}} and {{c4::Marfan syndrome}}.", back: "AD: vertical transmission, male = female affected, no skipped generations. Variable expressivity and incomplete penetrance can complicate pedigree analysis.", type: "cloze" },
      { front: "What is the role of p53 in the cell cycle?", back: "<b>p53 (TP53)</b> is activated by DNA damage → arrests cell cycle at G1/S checkpoint → allows DNA repair<br>If damage is irreparable → apoptosis<br>Most commonly mutated gene in human cancers (>50%)<br>Li-Fraumeni syndrome: germline TP53 mutation → multiple cancers at young age", type: "basic" },
      { front: "Explain X-linked recessive inheritance with an example.", back: "<b>X-linked recessive:</b><br>• Males (XY) affected more often (hemizygous)<br>• Carrier females (X^A X^a) usually unaffected<br>• Affected father cannot pass to sons (sons get Y from father)<br>• All daughters of affected father are carriers<br>Examples: hemophilia A/B, Duchenne MD, G6PD deficiency, color blindness", type: "basic" },
    ],
  },
  // ── MCAT: Behavioral Science ────────────────────────────────────────────────
  {
    title: "MCAT Behavioral Science: Social Determinants & Health",
    description: "MCAT Psych/Soc deck covering social determinants of health, health disparities, healthcare systems, and sociological theories.",
    examTag: "mcat",
    subjectTag: "Behavioral Science",
    cards: [
      { front: "What are the social determinants of health (SDOH)?", back: "<b>Social determinants of health</b> are conditions in which people are born, grow, live, work, and age:<br>• Economic stability (income, employment)<br>• Education access and quality<br>• Social and community context (discrimination, social support)<br>• Health care access and quality<br>• Neighborhood and built environment (housing, food access, safety)", type: "basic" },
      { front: "{{c1::Health disparities}} are differences in health outcomes that are {{c2::closely linked with social, economic, and environmental disadvantage}}. They are considered {{c3::avoidable}} and {{c4::unjust}}.", back: "Health equity: everyone has a fair opportunity to attain their highest level of health. Disparities affect racial/ethnic minorities, low-income groups, rural populations, LGBTQ+ individuals.", type: "cloze" },
      { front: "What is Goffman's concept of stigma?", back: "<b>Stigma (Goffman):</b> A deeply discrediting attribute that reduces someone from a whole person to a tainted, discounted one.<br>Types:<br>• <b>Social stigma:</b> Negative stereotypes by society<br>• <b>Self-stigma:</b> Internalization of negative stereotypes<br>• <b>Structural stigma:</b> Institutional policies that restrict opportunities<br>Relevant to mental illness, HIV, obesity, substance use", type: "basic" },
      { front: "Describe Maslow's hierarchy of needs.", back: "<b>Maslow's hierarchy (bottom to top):</b><br>1. Physiological: food, water, shelter, sleep<br>2. Safety: security, employment, health<br>3. Love/Belonging: friendship, intimacy, family<br>4. Esteem: achievement, respect, recognition<br>5. Self-actualization: realizing full potential<br>Lower needs must generally be met before higher needs are pursued.", type: "basic" },
      { front: "{{c1::Relative poverty}} is defined as having less than {{c2::a certain percentage of median income}} in a society, while {{c3::absolute poverty}} is defined by lacking resources to meet {{c4::basic survival needs}}.", back: "In the US, the federal poverty level (FPL) is an absolute measure. Relative poverty varies by country and is more useful for comparing inequality.", type: "cloze" },
      { front: "What is the difference between incidence and prevalence?", back: "<b>Incidence:</b> Number of <i>new</i> cases in a population over a time period<br>Formula: (new cases / population at risk) × time<br><b>Prevalence:</b> Total number of <i>existing</i> cases at a point in time<br>Formula: (all cases / total population)<br>Relationship: Prevalence ≈ Incidence × Duration of disease", type: "basic" },
    ],
  },
];

// ─── Anki Parser (reuse from ankiParser.ts) ──────────────────────────────────
async function parseApkg(buffer: Buffer): Promise<{ decks: Array<{ name: string; cards: Array<{ front: string; back: string; cardType: string }> }> }> {
  const { parseApkgBuffer } = await import("../server/ankiParser");
  return parseApkgBuffer(buffer);
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("ERROR: DATABASE_URL environment variable is required.");
    process.exit(1);
  }

  const pool = mysql.createPool(dbUrl);
  const db = drizzle(pool as any);

  try {
    // ── Ensure system user exists ─────────────────────────────────────────────
    console.log(`Creating system user '${SYSTEM_USER_NAME}'...`);
    let [systemUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.openId, SYSTEM_USER_OPEN_ID))
      .limit(1);

    if (!systemUser) {
      const [newUser] = await db
        .insert(users)
        .values({
          openId: SYSTEM_USER_OPEN_ID,
          name: SYSTEM_USER_NAME,
          email: "community@medola.app",
          role: "user",
        })
        .$returningId();
      systemUser = newUser;
    }
    const systemUserId = systemUser.id;
    console.log(`System user ID: ${systemUserId}`);

    // ── Determine mode ────────────────────────────────────────────────────────
    const args = process.argv.slice(2);
    const apkgFlagIdx = args.indexOf("--from-apkg");
    let decksToSeed: SeedDeck[] = [];

    if (apkgFlagIdx !== -1) {
      // ─── Mode: Parse .apkg files ──────────────────────────────────────────
      const apkgDir = args[apkgFlagIdx + 1];
      if (!apkgDir) {
        console.error("ERROR: --from-apkg requires a directory path argument.");
        process.exit(1);
      }
      if (!fs.existsSync(apkgDir)) {
        console.error(`ERROR: Directory not found: ${apkgDir}`);
        process.exit(1);
      }
      const files = fs.readdirSync(apkgDir).filter(f => f.toLowerCase().endsWith(".apkg"));
      console.log(`\nFound ${files.length} .apkg file(s) in ${apkgDir}`);
      if (files.length === 0) {
        console.log("No .apkg files found. Exiting.");
        process.exit(0);
      }
      decksToSeed = [];
      for (const file of files) {
        const filePath = path.join(apkgDir, file);
        console.log(`  Parsing: ${file}`);
        try {
          const buffer = fs.readFileSync(filePath);
          const result = await parseApkg(buffer);
          for (const deck of result.decks) {
            if (deck.cards.length === 0) {
              console.log(`    Skipping empty deck: ${deck.name}`);
              continue;
            }
            const nameLower = (deck.name + " " + file).toLowerCase();
            let examTag: SeedDeck["examTag"] = "other";
            if (nameLower.includes("mcat") || nameLower.includes("miledown")) examTag = "mcat";
            else if (nameLower.includes("step 1") || nameLower.includes("step1") || nameLower.includes("anking")) examTag = "step1";
            else if (nameLower.includes("step 2") || nameLower.includes("step2")) examTag = "step2";
            else if (nameLower.includes("premed") || nameLower.includes("pre-med")) examTag = "premed";
            decksToSeed.push({
              title: deck.name,
              description: `Community deck imported from Anki: ${file}. Contains ${deck.cards.length} cards.`,
              examTag,
              subjectTag: deck.name.split("::").pop() || "General",
              cards: deck.cards.map(c => ({
                front: c.front,
                back: c.back,
                type: c.cardType === "cloze" ? "cloze" as const : "basic" as const,
              })),
            });
            console.log(`    Deck "${deck.name}": ${deck.cards.length} cards (${examTag})`);
          }
        } catch (err) {
          console.error(`    ERROR parsing ${file}:`, err);
        }
      }
    } else {
      // ─── Mode: Built-in community decks ──────────────────────────────────
      console.log("\nUsing built-in community medical flashcard decks.");
      decksToSeed = COMMUNITY_DECKS;
    }

    console.log(`\nSeeding ${decksToSeed.length} decks into the marketplace...\n`);
    let totalCards = 0;
    let seeded = 0;
    let skipped = 0;

    for (const deck of decksToSeed) {
      // Check if already exists for this system user
      const [existing] = await db
        .select({ id: sharedDecks.id })
        .from(sharedDecks)
        .where(and(eq(sharedDecks.title, deck.title), eq(sharedDecks.creatorId, systemUserId)))
        .limit(1);

      if (existing) {
        console.log(`  SKIP (already exists): "${deck.title}"`);
        skipped++;
        continue;
      }

      // 1. Create the custom deck
      const [newDeck] = await db
        .insert(customDecks)
        .values({
          userId: systemUserId,
          title: deck.title,
          description: deck.description,
        })
        .$returningId();

      // 2. Insert cards in batches
      if (deck.cards.length > 0) {
        const BATCH_SIZE = 500;
        for (let i = 0; i < deck.cards.length; i += BATCH_SIZE) {
          const batch = deck.cards.slice(i, i + BATCH_SIZE);
          await db.insert(customDeckCards).values(
            batch.map((card, idx) => ({
              deckId: newDeck.id,
              front: card.front,
              back: card.back,
              cardType: card.type === "cloze" ? "cloze" as const : "basic" as const,
              sortOrder: i + idx,
            }))
          );
        }
      }

      // 3. Create the shared deck entry (public marketplace)
      const shareToken = `com-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      await db.insert(sharedDecks).values({
        customDeckId: newDeck.id,
        creatorId: systemUserId,
        shareToken,
        title: deck.title,
        description: deck.description,
        cardCount: deck.cards.length,
        isPublic: true,
        cloneCount: 0,
        avgRating: null,
        ratingCount: 0,
        subjectTag: deck.subjectTag,
        examTag: deck.examTag,
      });

      totalCards += deck.cards.length;
      seeded++;
      console.log(`  SEEDED: "${deck.title}" — ${deck.cards.length} cards (${deck.examTag}/${deck.subjectTag})`);
    }

    console.log(`\nDone! Seeded ${seeded} decks (${skipped} skipped) with ${totalCards} total cards.`);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  } finally {
    pool.end();
  }
}

main();
