/**
 * seed-marketplace-decks.ts
 *
 * Seeds the Marketplace with pre-built medical flashcard decks.
 *
 * Two modes:
 *   1. `--from-apkg <dir>` — Reads .apkg files from a directory, parses them,
 *      and inserts them as shared decks in the marketplace.
 *   2. (default) — Uses built-in curated med card data to seed a starter set
 *      of decks covering MCAT, Step 1, and Step 2 topics.
 *
 * Usage:
 *   npx tsx scripts/seed-marketplace-decks.ts
 *   npx tsx scripts/seed-marketplace-decks.ts --from-apkg /path/to/apkg/dir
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
const SYSTEM_USER_OPEN_ID = "system-studola-marketplace";
const SYSTEM_USER_NAME = "Studola";

// ─── Built-in Deck Data ──────────────────────────────────────────────────────
// Each deck has a title, description, exam tag, subject tag, and an array of cards.
// Cards are { front, back, type } where type is "basic" or "cloze".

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

const BUILT_IN_DECKS: SeedDeck[] = [
  // ─── MCAT Decks ──────────────────────────────────────────────────────
  {
    title: "MCAT Biochemistry Essentials",
    description: "Core biochemistry concepts for the MCAT including amino acids, enzymes, metabolism, and molecular biology. Covers high-yield topics from the Biological and Biochemical Foundations section.",
    examTag: "mcat",
    subjectTag: "Biochemistry",
    cards: [
      { front: "What are the 20 standard amino acids grouped by? List the groups.", back: "Grouped by side chain properties: <b>Nonpolar/hydrophobic</b> (Gly, Ala, Val, Leu, Ile, Pro, Phe, Trp, Met), <b>Polar uncharged</b> (Ser, Thr, Cys, Tyr, Asn, Gln), <b>Positively charged</b> (Lys, Arg, His), <b>Negatively charged</b> (Asp, Glu)", type: "basic" },
      { front: "What is the rate-limiting enzyme of glycolysis?", back: "<b>Phosphofructokinase-1 (PFK-1)</b>. It catalyzes the conversion of fructose-6-phosphate to fructose-1,6-bisphosphate. Activated by AMP and fructose-2,6-bisphosphate; inhibited by ATP and citrate.", type: "basic" },
      { front: "{{c1::Michaelis-Menten}} kinetics describes the rate of enzyme reactions by relating reaction rate to {{c2::substrate concentration}}.", back: "Michaelis-Menten kinetics: V = Vmax[S] / (Km + [S])", type: "cloze" },
      { front: "What is the difference between competitive and non-competitive inhibition?", back: "<b>Competitive:</b> Inhibitor binds active site, increases apparent Km, Vmax unchanged. Overcome by increasing [S].<br><b>Non-competitive:</b> Inhibitor binds allosteric site, Km unchanged, decreases Vmax. Cannot be overcome by increasing [S].", type: "basic" },
      { front: "Describe the electron transport chain complexes I-IV.", back: "<b>Complex I (NADH dehydrogenase):</b> NADH → CoQ, pumps 4 H+<br><b>Complex II (Succinate dehydrogenase):</b> FADH2 → CoQ, no H+ pumped<br><b>Complex III (Cytochrome bc1):</b> CoQ → Cyt c, pumps 4 H+<br><b>Complex IV (Cytochrome c oxidase):</b> Cyt c → O2, pumps 2 H+", type: "basic" },
      { front: "How many net ATP are produced per glucose in aerobic respiration?", back: "Approximately <b>30-32 ATP</b> per glucose molecule:<br>• Glycolysis: 2 ATP + 2 NADH<br>• Pyruvate decarboxylation: 2 NADH<br>• TCA cycle: 2 ATP + 6 NADH + 2 FADH2<br>• Each NADH ≈ 2.5 ATP, each FADH2 ≈ 1.5 ATP via ETC", type: "basic" },
      { front: "{{c1::Gluconeogenesis}} is the synthesis of glucose from non-carbohydrate precursors and occurs primarily in the {{c2::liver}}.", back: "Gluconeogenesis occurs in the liver (and to a lesser extent, kidneys). Key precursors: lactate, glycerol, amino acids (especially alanine).", type: "cloze" },
      { front: "What are the key differences between DNA and RNA?", back: "<b>DNA:</b> Deoxyribose sugar, thymine base, double-stranded, stable<br><b>RNA:</b> Ribose sugar (2'-OH), uracil base, single-stranded, less stable<br>Both contain A, G, C and phosphodiester bonds.", type: "basic" },
      { front: "Describe the structure and function of hemoglobin.", back: "<b>Structure:</b> Tetramer (α2β2), each subunit contains a heme group with Fe2+<br><b>Function:</b> O2 transport, cooperative binding (sigmoidal curve)<br><b>Regulators:</b> 2,3-BPG, CO2, H+ (Bohr effect) decrease affinity; fetal Hb (α2γ2) has higher affinity", type: "basic" },
      { front: "What is the Henderson-Hasselbalch equation?", back: "<b>pH = pKa + log([A-]/[HA])</b><br>Used to calculate pH of buffer solutions. At the half-equivalence point, pH = pKa (when [A-] = [HA]).", type: "basic" },
      { front: "{{c1::Beta-oxidation}} is the process by which fatty acids are broken down in the {{c2::mitochondrial matrix}} to generate {{c3::acetyl-CoA}}.", back: "Beta-oxidation: Each cycle removes 2 carbons as acetyl-CoA, producing 1 FADH2 and 1 NADH per cycle. Fatty acids must be activated to acyl-CoA and transported via the carnitine shuttle.", type: "cloze" },
      { front: "What are the key features of the citric acid cycle (TCA/Krebs)?", back: "Per acetyl-CoA: <b>3 NADH, 1 FADH2, 1 GTP, 2 CO2</b><br>Rate-limiting enzyme: <b>Isocitrate dehydrogenase</b><br>Location: Mitochondrial matrix<br>Key intermediates: Citrate, α-ketoglutarate, succinyl-CoA, oxaloacetate", type: "basic" },
      { front: "Explain the lac operon regulation.", back: "<b>Negative regulation:</b> Lac repressor binds operator in absence of lactose, blocking transcription<br><b>Positive regulation:</b> When glucose is low, cAMP-CAP complex binds upstream, enhancing RNA polymerase binding<br><b>Induction:</b> Allolactose (lactose isomer) binds repressor, causing it to release from operator", type: "basic" },
      { front: "What is the role of NAD+ and FAD in metabolism?", back: "<b>NAD+ and FAD</b> are electron carriers (coenzymes).<br>NAD+ → NADH (carries 2e- + H+), yields ~2.5 ATP via ETC<br>FAD → FADH2 (carries 2e- + 2H+), yields ~1.5 ATP via ETC<br>Both are derived from B vitamins (niacin/B3 and riboflavin/B2).", type: "basic" },
      { front: "{{c1::Km}} represents the substrate concentration at which the reaction velocity is {{c2::half of Vmax}}.", back: "Km (Michaelis constant): A measure of enzyme-substrate affinity. Low Km = high affinity. Units: concentration (M or mM).", type: "cloze" },
      { front: "What are the essential amino acids?", back: "Mnemonic: <b>PVT TIM HALL</b><br>Phenylalanine, Valine, Threonine, Tryptophan, Isoleucine, Methionine, Histidine, Arginine (conditionally), Leucine, Lysine<br>These cannot be synthesized by the body and must be obtained from diet.", type: "basic" },
      { front: "Describe the pentose phosphate pathway (PPP).", back: "<b>Oxidative phase:</b> Glucose-6-P → Ribulose-5-P + 2 NADPH + CO2<br>Rate-limiting enzyme: Glucose-6-phosphate dehydrogenase (G6PD)<br><b>Non-oxidative phase:</b> Produces ribose-5-P for nucleotide synthesis<br><b>Key products:</b> NADPH (for reductive biosynthesis, antioxidant defense) and ribose-5-P", type: "basic" },
      { front: "What is the function of ubiquitin?", back: "<b>Ubiquitin</b> is a small protein that tags other proteins for degradation by the <b>proteasome</b> (26S). The process requires E1 (activating), E2 (conjugating), and E3 (ligase) enzymes. Polyubiquitination (≥4 ubiquitins via Lys48) signals proteasomal degradation.", type: "basic" },
      { front: "{{c1::Allosteric}} enzymes display {{c2::sigmoidal}} kinetics rather than hyperbolic Michaelis-Menten kinetics.", back: "Allosteric enzymes have multiple subunits with cooperative binding. Positive effectors shift the curve left (increase affinity); negative effectors shift right (decrease affinity).", type: "cloze" },
      { front: "What is the Cori cycle?", back: "The <b>Cori cycle</b> shuttles lactate from muscles to the liver:<br>1. Muscle performs anaerobic glycolysis → lactate<br>2. Lactate travels via blood to liver<br>3. Liver converts lactate → pyruvate → glucose (gluconeogenesis)<br>4. Glucose returns to muscle<br>Net cost: 4 ATP (liver) per glucose recycled", type: "basic" },
    ],
  },
  {
    title: "MCAT Psychology & Sociology",
    description: "High-yield psychology and sociology concepts for the MCAT Psychological, Social, and Biological Foundations of Behavior section. Covers learning, memory, social psychology, and more.",
    examTag: "mcat",
    subjectTag: "Psychology",
    cards: [
      { front: "What is the difference between classical and operant conditioning?", back: "<b>Classical conditioning (Pavlov):</b> Learning through association. Neutral stimulus paired with unconditioned stimulus → conditioned response.<br><b>Operant conditioning (Skinner):</b> Learning through consequences. Behavior is strengthened (reinforcement) or weakened (punishment).", type: "basic" },
      { front: "Describe Erikson's 8 stages of psychosocial development.", back: "1. Trust vs. Mistrust (0-1yr)<br>2. Autonomy vs. Shame/Doubt (1-3yr)<br>3. Initiative vs. Guilt (3-6yr)<br>4. Industry vs. Inferiority (6-12yr)<br>5. Identity vs. Role Confusion (12-18yr)<br>6. Intimacy vs. Isolation (young adult)<br>7. Generativity vs. Stagnation (middle adult)<br>8. Integrity vs. Despair (late adult)", type: "basic" },
      { front: "{{c1::The bystander effect}} states that individuals are {{c2::less likely}} to help when {{c3::others are present}}.", back: "The bystander effect (Darley & Latané): Diffusion of responsibility — each person assumes someone else will help. More bystanders = less likely any individual will act.", type: "cloze" },
      { front: "What are the types of long-term memory?", back: "<b>Explicit (declarative):</b><br>• Episodic — personal experiences/events<br>• Semantic — facts and general knowledge<br><b>Implicit (non-declarative):</b><br>• Procedural — skills and habits<br>• Priming — exposure influences response<br>• Conditioning — learned associations", type: "basic" },
      { front: "What is the James-Lange theory of emotion?", back: "<b>James-Lange:</b> Stimulus → physiological arousal → conscious emotion<br>(We feel sad BECAUSE we cry)<br>Contrast with <b>Cannon-Bard:</b> Stimulus → simultaneous arousal + emotion<br>And <b>Schachter-Singer (Two-Factor):</b> Stimulus → arousal + cognitive label → emotion", type: "basic" },
      { front: "Define the fundamental attribution error.", back: "The <b>fundamental attribution error</b> is the tendency to overestimate dispositional (internal) factors and underestimate situational (external) factors when explaining others' behavior.<br>Example: Assuming someone who cuts you off in traffic is a bad person, rather than considering they might be rushing to the hospital.", type: "basic" },
      { front: "{{c1::Piaget's}} stages of cognitive development are: sensorimotor (0-2), {{c2::preoperational}} (2-7), concrete operational (7-11), and {{c3::formal operational}} (11+).", back: "Piaget's stages:<br>• Sensorimotor: Object permanence<br>• Preoperational: Egocentrism, no conservation<br>• Concrete operational: Conservation, logical thought about concrete events<br>• Formal operational: Abstract reasoning, hypothetical thinking", type: "cloze" },
      { front: "What is the difference between prejudice, discrimination, and stereotyping?", back: "<b>Stereotype:</b> Cognitive — generalized belief about a group<br><b>Prejudice:</b> Affective — negative attitude toward a group<br><b>Discrimination:</b> Behavioral — unjust treatment based on group membership<br>All three can exist independently of each other.", type: "basic" },
      { front: "Describe Maslow's hierarchy of needs.", back: "Bottom to top:<br>1. <b>Physiological</b> — food, water, shelter<br>2. <b>Safety</b> — security, stability<br>3. <b>Love/Belonging</b> — relationships, community<br>4. <b>Esteem</b> — achievement, respect<br>5. <b>Self-actualization</b> — reaching full potential<br>Lower needs must be met before higher needs become motivating.", type: "basic" },
      { front: "What is the difference between positive and negative symptoms of schizophrenia?", back: "<b>Positive symptoms</b> (additions to normal behavior):<br>• Hallucinations, delusions, disorganized speech/behavior<br><b>Negative symptoms</b> (reductions in normal behavior):<br>• Flat affect, alogia (poverty of speech), avolition (lack of motivation), anhedonia<br>Negative symptoms are harder to treat.", type: "basic" },
      { front: "What is the biomedical model vs. biopsychosocial model?", back: "<b>Biomedical:</b> Disease is caused solely by biological factors (pathogens, genetics, biochemistry). Focuses on diagnosis and treatment.<br><b>Biopsychosocial:</b> Health and illness result from the interaction of biological, psychological, and social factors. More holistic approach.", type: "basic" },
      { front: "{{c1::Social facilitation}} is the tendency to perform {{c2::better on simple tasks}} and {{c3::worse on complex tasks}} in the presence of others.", back: "Social facilitation (Zajonc): The presence of others increases arousal, which enhances dominant responses. Simple/well-practiced tasks improve; complex/new tasks suffer.", type: "cloze" },
      { front: "What is the difference between conformity, compliance, and obedience?", back: "<b>Conformity:</b> Adjusting behavior to match group norms (Asch line experiment)<br><b>Compliance:</b> Changing behavior in response to a direct request (foot-in-the-door, door-in-the-face)<br><b>Obedience:</b> Following orders from an authority figure (Milgram experiment)", type: "basic" },
      { front: "Describe the stages of sleep.", back: "<b>NREM:</b><br>• Stage 1: Light sleep, theta waves, hypnic jerks<br>• Stage 2: Sleep spindles, K-complexes<br>• Stage 3: Deep/slow-wave sleep, delta waves, growth hormone release<br><b>REM:</b> Rapid eye movement, dreaming, muscle atonia, memory consolidation<br>Cycle repeats ~90 min; REM increases through the night.", type: "basic" },
      { front: "What is cognitive dissonance?", back: "<b>Cognitive dissonance</b> (Festinger): The discomfort experienced when holding two conflicting beliefs or when behavior contradicts beliefs. People are motivated to reduce dissonance by:<br>1. Changing the belief<br>2. Changing the behavior<br>3. Adding new cognitions to justify the inconsistency", type: "basic" },
    ],
  },
  {
    title: "MCAT General Chemistry",
    description: "Essential general chemistry concepts for the MCAT Chemical and Physical Foundations section. Covers atomic structure, bonding, thermodynamics, kinetics, and equilibrium.",
    examTag: "mcat",
    subjectTag: "General Chemistry",
    cards: [
      { front: "What is Le Chatelier's principle?", back: "When a system at equilibrium is disturbed, it shifts to partially counteract the change:<br>• <b>Add reactant/remove product:</b> Shift right (toward products)<br>• <b>Add product/remove reactant:</b> Shift left<br>• <b>Increase pressure:</b> Shift toward fewer moles of gas<br>• <b>Increase temperature:</b> Shift toward endothermic direction", type: "basic" },
      { front: "{{c1::Gibbs free energy}} equation: ΔG = {{c2::ΔH - TΔS}}. A reaction is spontaneous when ΔG is {{c3::negative}}.", back: "ΔG < 0: Spontaneous (exergonic)<br>ΔG > 0: Non-spontaneous (endergonic)<br>ΔG = 0: At equilibrium<br>Also: ΔG° = -RT ln(Keq)", type: "cloze" },
      { front: "What are the colligative properties?", back: "Properties that depend on the NUMBER of solute particles, not their identity:<br>1. <b>Boiling point elevation:</b> ΔTb = iKbm<br>2. <b>Freezing point depression:</b> ΔTf = iKfm<br>3. <b>Vapor pressure lowering:</b> Raoult's law<br>4. <b>Osmotic pressure:</b> π = iMRT<br>i = van't Hoff factor (number of particles per formula unit)", type: "basic" },
      { front: "Describe the ideal gas law and when it breaks down.", back: "<b>PV = nRT</b><br>P = pressure, V = volume, n = moles, R = 0.0821 L·atm/mol·K, T = temperature (K)<br><b>Breaks down at:</b> High pressure (molecules have volume) and low temperature (intermolecular forces matter)<br>Use van der Waals equation for real gases.", type: "basic" },
      { front: "What is the difference between SN1 and SN2 reactions?", back: "<b>SN1:</b> Unimolecular, 2 steps (carbocation intermediate), rate = k[substrate], racemization, favored by 3° substrates, polar protic solvents<br><b>SN2:</b> Bimolecular, 1 step (backside attack), rate = k[substrate][nucleophile], inversion, favored by 1° substrates, polar aprotic solvents", type: "basic" },
      { front: "{{c1::Electronegativity}} increases going {{c2::up and to the right}} on the periodic table. The most electronegative element is {{c3::fluorine}}.", back: "Electronegativity: The ability of an atom to attract electrons in a bond. Pauling scale: F (4.0) > O (3.5) > N/Cl (3.0) > Br (2.8) > C (2.5) > H (2.1)", type: "cloze" },
      { front: "What is the Nernst equation?", back: "<b>E = E° - (RT/nF)ln(Q)</b><br>At 25°C: E = E° - (0.0592/n)log(Q)<br>E = cell potential, E° = standard cell potential, n = moles of electrons transferred, F = Faraday's constant (96,485 C/mol), Q = reaction quotient", type: "basic" },
      { front: "Describe the different types of radioactive decay.", back: "<b>Alpha (α):</b> Emits He-4 nucleus, Z-2, A-4<br><b>Beta minus (β-):</b> Neutron → proton + electron + antineutrino, Z+1<br><b>Beta plus (β+):</b> Proton → neutron + positron + neutrino, Z-1<br><b>Gamma (γ):</b> High-energy photon, no change in Z or A<br><b>Electron capture:</b> Proton + electron → neutron, Z-1", type: "basic" },
      { front: "What determines the rate of a chemical reaction?", back: "<b>Rate = k[A]^m[B]^n</b><br>Factors affecting rate:<br>1. <b>Concentration</b> of reactants<br>2. <b>Temperature</b> (Arrhenius: k = Ae^(-Ea/RT))<br>3. <b>Catalysts</b> (lower activation energy)<br>4. <b>Surface area</b> (for heterogeneous reactions)<br>Rate order determined experimentally, NOT from stoichiometry.", type: "basic" },
      { front: "What is a buffer and how does it work?", back: "A <b>buffer</b> is a solution that resists pH changes. It consists of a weak acid and its conjugate base (or weak base + conjugate acid).<br><b>Henderson-Hasselbalch:</b> pH = pKa + log([A-]/[HA])<br>Effective buffering range: pKa ± 1<br>Maximum buffering capacity when [A-] = [HA] (pH = pKa)", type: "basic" },
      { front: "{{c1::Hess's law}} states that the enthalpy change of a reaction is {{c2::independent of the pathway}} and depends only on the initial and final states.", back: "Hess's Law allows calculation of ΔH by summing the ΔH values of individual steps. This is because enthalpy is a state function.", type: "cloze" },
      { front: "What is the difference between galvanic and electrolytic cells?", back: "<b>Galvanic (voltaic):</b> Spontaneous (ΔG < 0), produces electricity, E° > 0. Anode is negative, cathode is positive.<br><b>Electrolytic:</b> Non-spontaneous (ΔG > 0), requires external power, E° < 0. Anode is positive, cathode is negative.<br>Both: Oxidation at anode, reduction at cathode (An Ox, Red Cat).", type: "basic" },
      { front: "Describe the Beer-Lambert Law.", back: "<b>A = εbc</b><br>A = absorbance (no units)<br>ε = molar absorptivity (L/mol·cm)<br>b = path length (cm)<br>c = concentration (mol/L)<br>Also: A = -log(T) where T = transmittance (I/I₀)<br>Used in spectrophotometry to determine concentration of a solution.", type: "basic" },
      { front: "What are the rules for assigning oxidation states?", back: "1. Free elements: 0<br>2. Monatomic ions: charge = oxidation state<br>3. H: +1 (except metal hydrides: -1)<br>4. O: -2 (except peroxides: -1, OF₂: +2)<br>5. F: always -1<br>6. Sum of oxidation states = charge of species<br>7. Group 1: +1, Group 2: +2 in compounds", type: "basic" },
      { front: "What is the relationship between Kp and Kc?", back: "<b>Kp = Kc(RT)^Δn</b><br>Where Δn = moles of gaseous products - moles of gaseous reactants<br>R = 0.0821 L·atm/mol·K<br>T = temperature in Kelvin<br>When Δn = 0, Kp = Kc", type: "basic" },
    ],
  },
  {
    title: "MCAT Biology: Organ Systems",
    description: "Comprehensive review of human organ systems for the MCAT. Covers cardiovascular, respiratory, renal, nervous, endocrine, digestive, and immune systems.",
    examTag: "mcat",
    subjectTag: "Biology",
    cards: [
      { front: "Trace the path of blood through the heart.", back: "Deoxygenated blood: <b>Vena cavae → Right atrium → Tricuspid valve → Right ventricle → Pulmonary valve → Pulmonary arteries → Lungs</b><br>Oxygenated blood: <b>Pulmonary veins → Left atrium → Mitral (bicuspid) valve → Left ventricle → Aortic valve → Aorta → Body</b>", type: "basic" },
      { front: "{{c1::The nephron}} is the functional unit of the kidney. Filtration occurs at the {{c2::glomerulus}}, and most reabsorption occurs in the {{c3::proximal convoluted tubule}}.", back: "Nephron segments: Bowman's capsule → PCT (65% reabsorption) → Loop of Henle (countercurrent multiplier) → DCT (fine-tuning) → Collecting duct (ADH-regulated water reabsorption).", type: "cloze" },
      { front: "Describe the action potential in a neuron.", back: "1. <b>Resting potential:</b> -70mV (K+ leak channels, Na+/K+ ATPase)<br>2. <b>Depolarization:</b> Na+ channels open, Na+ rushes in → +30mV<br>3. <b>Repolarization:</b> Na+ channels inactivate, K+ channels open, K+ flows out<br>4. <b>Hyperpolarization:</b> K+ channels slow to close, briefly below -70mV<br>5. <b>Refractory period:</b> Absolute (no new AP) and relative (stronger stimulus needed)", type: "basic" },
      { front: "What hormones does the anterior pituitary produce?", back: "Mnemonic: <b>FLAT PEG</b><br>• <b>F</b>SH — follicle stimulating hormone<br>• <b>L</b>H — luteinizing hormone<br>• <b>A</b>CTH — adrenocorticotropic hormone<br>• <b>T</b>SH — thyroid stimulating hormone<br>• <b>P</b>rolactin<br>• <b>E</b>ndorphins<br>• <b>G</b>H — growth hormone<br>All regulated by hypothalamic releasing/inhibiting hormones.", type: "basic" },
      { front: "What is the difference between the sympathetic and parasympathetic nervous systems?", back: "<b>Sympathetic (fight or flight):</b> Thoracolumbar origin, short preganglionic/long postganglionic fibers, norepinephrine, dilates pupils, increases HR, bronchodilation, inhibits digestion<br><b>Parasympathetic (rest and digest):</b> Craniosacral origin, long preganglionic/short postganglionic, acetylcholine, constricts pupils, decreases HR, bronchoconstriction, stimulates digestion", type: "basic" },
      { front: "Describe the immune system's innate vs. adaptive responses.", back: "<b>Innate (non-specific):</b> Physical barriers (skin, mucus), phagocytes (macrophages, neutrophils), NK cells, complement, inflammation, fever. Fast, no memory.<br><b>Adaptive (specific):</b> B cells (humoral/antibodies) and T cells (cell-mediated). Slower initial response, has memory. MHC presentation required.", type: "basic" },
      { front: "{{c1::ADH (antidiuretic hormone)}} is released from the {{c2::posterior pituitary}} and acts on the {{c3::collecting duct}} to increase water reabsorption.", back: "ADH (vasopressin): Released in response to high blood osmolarity or low blood volume. Inserts aquaporin-2 channels in collecting duct. Deficiency → diabetes insipidus (dilute urine, excessive thirst).", type: "cloze" },
      { front: "What are the major digestive enzymes and where do they act?", back: "<b>Mouth:</b> Salivary amylase (starch), lingual lipase<br><b>Stomach:</b> Pepsin (protein, activated from pepsinogen by HCl)<br><b>Pancreas → Small intestine:</b> Trypsin, chymotrypsin (protein), pancreatic lipase (fat), pancreatic amylase (starch)<br><b>Small intestine brush border:</b> Maltase, sucrase, lactase, peptidases", type: "basic" },
      { front: "Describe the oxygen-hemoglobin dissociation curve and the Bohr effect.", back: "<b>Sigmoidal curve</b> due to cooperative binding of O2 to hemoglobin.<br><b>Right shift</b> (decreased affinity, more O2 unloading): ↑CO2, ↑H+ (↓pH), ↑temperature, ↑2,3-BPG<br><b>Left shift</b> (increased affinity): Opposite conditions, fetal hemoglobin, CO poisoning<br><b>Bohr effect:</b> CO2/H+ promote O2 release in metabolically active tissues.", type: "basic" },
      { front: "What is the role of the liver in metabolism?", back: "The liver performs:<br>• <b>Gluconeogenesis</b> and glycogen storage<br>• <b>Bile production</b> (emulsifies fats)<br>• <b>Urea cycle</b> (converts NH3 → urea)<br>• <b>Detoxification</b> (cytochrome P450)<br>• <b>Protein synthesis</b> (albumin, clotting factors)<br>• <b>Cholesterol/lipoprotein</b> metabolism<br>• <b>Storage</b> of vitamins A, D, B12, iron", type: "basic" },
      { front: "What are the types of T cells and their functions?", back: "<b>Helper T cells (CD4+):</b> Recognize MHC II, secrete cytokines to activate B cells, cytotoxic T cells, and macrophages<br><b>Cytotoxic T cells (CD8+):</b> Recognize MHC I, kill virus-infected and tumor cells via perforin/granzymes<br><b>Regulatory T cells:</b> Suppress immune response, prevent autoimmunity<br><b>Memory T cells:</b> Long-lived, rapid response on re-exposure", type: "basic" },
      { front: "Describe the structure and function of the sarcomere.", back: "<b>Sarcomere:</b> Z-line to Z-line, the contractile unit of muscle.<br>• <b>A band:</b> Thick filaments (myosin), stays constant during contraction<br>• <b>I band:</b> Thin filaments only (actin), shortens during contraction<br>• <b>H zone:</b> Thick filaments only, shortens during contraction<br>• <b>M line:</b> Center of sarcomere<br><b>Sliding filament model:</b> Actin slides over myosin; sarcomere shortens.", type: "basic" },
      { front: "{{c1::The renin-angiotensin-aldosterone system (RAAS)}} is activated by {{c2::low blood pressure}} and results in {{c3::increased sodium and water reabsorption}}.", back: "RAAS pathway: Low BP → Juxtaglomerular cells release renin → Angiotensinogen → Angiotensin I → (ACE in lungs) → Angiotensin II → Vasoconstriction + Aldosterone release from adrenal cortex → Na+/H2O reabsorption in DCT/collecting duct → ↑BP", type: "cloze" },
      { front: "What are the layers of the GI tract wall?", back: "From innermost to outermost:<br>1. <b>Mucosa:</b> Epithelium + lamina propria + muscularis mucosae<br>2. <b>Submucosa:</b> Connective tissue, blood vessels, Meissner's (submucosal) plexus<br>3. <b>Muscularis externa:</b> Inner circular + outer longitudinal smooth muscle, Auerbach's (myenteric) plexus<br>4. <b>Serosa/Adventitia:</b> Outer connective tissue layer", type: "basic" },
      { front: "What is the difference between MHC I and MHC II?", back: "<b>MHC I:</b> Found on ALL nucleated cells. Presents intracellular (endogenous) antigens to CD8+ cytotoxic T cells. Important for viral infections and cancer.<br><b>MHC II:</b> Found on antigen-presenting cells (APCs: dendritic cells, macrophages, B cells). Presents extracellular (exogenous) antigens to CD4+ helper T cells.", type: "basic" },
    ],
  },

  // ─── USMLE Step 1 Decks ──────────────────────────────────────────────
  {
    title: "Step 1: Pharmacology Essentials",
    description: "High-yield pharmacology for USMLE Step 1. Covers drug mechanisms, side effects, and clinical correlations for the most commonly tested drug classes.",
    examTag: "step1",
    subjectTag: "Pharmacology",
    cards: [
      { front: "What is the mechanism of action of ACE inhibitors?", back: "<b>ACE inhibitors</b> (e.g., lisinopril, enalapril) block angiotensin-converting enzyme, preventing conversion of angiotensin I → angiotensin II.<br><b>Effects:</b> ↓Vasoconstriction, ↓aldosterone, ↓BP<br><b>Side effects:</b> Dry cough (↑bradykinin), hyperkalemia, angioedema<br><b>Contraindicated:</b> Pregnancy (teratogenic), bilateral renal artery stenosis", type: "basic" },
      { front: "{{c1::Statins}} inhibit {{c2::HMG-CoA reductase}}, the rate-limiting enzyme in {{c3::cholesterol synthesis}}.", back: "Statins (atorvastatin, rosuvastatin): Most effective LDL-lowering drugs. Also ↑HDL, ↓triglycerides. Side effects: Hepatotoxicity (monitor LFTs), myopathy/rhabdomyolysis (especially with fibrates).", type: "cloze" },
      { front: "What are the side effects of aminoglycosides?", back: "<b>Aminoglycosides</b> (gentamicin, tobramycin, amikacin):<br>• <b>Nephrotoxicity</b> (acute tubular necrosis)<br>• <b>Ototoxicity</b> (vestibular and cochlear damage, irreversible)<br>• <b>Neuromuscular blockade</b> (rare)<br>Mechanism: Bind 30S ribosomal subunit, bactericidal. Require O2 for uptake (ineffective against anaerobes).", type: "basic" },
      { front: "Describe the mechanism and uses of beta-blockers.", back: "<b>Beta-blockers</b> (-olol): Block β-adrenergic receptors<br>• <b>β1-selective</b> (metoprolol, atenolol): ↓HR, ↓contractility, ↓renin. Used for HTN, angina, HF, post-MI, arrhythmias<br>• <b>Non-selective</b> (propranolol): Also blocks β2 → bronchoconstriction risk<br><b>Side effects:</b> Bradycardia, hypotension, fatigue, sexual dysfunction, masks hypoglycemia in diabetics", type: "basic" },
      { front: "What is the mechanism of action of warfarin vs. heparin?", back: "<b>Warfarin:</b> Inhibits vitamin K epoxide reductase → ↓synthesis of factors II, VII, IX, X, protein C & S. Oral, monitored by PT/INR. Teratogenic.<br><b>Heparin:</b> Activates antithrombin III → inhibits thrombin (IIa) and Xa. IV/SC, monitored by PTT. Can cause HIT (heparin-induced thrombocytopenia).<br><b>LMWH</b> (enoxaparin): Primarily anti-Xa, more predictable, less HIT risk.", type: "basic" },
      { front: "{{c1::Metformin}} is the first-line drug for type 2 diabetes. It works by {{c2::decreasing hepatic glucose production}} and {{c3::increasing insulin sensitivity}}.", back: "Metformin: Does NOT cause hypoglycemia or weight gain. Side effects: GI upset, lactic acidosis (rare, avoid in renal failure). Contraindicated before contrast dye procedures.", type: "cloze" },
      { front: "What are the classes of diuretics and their sites of action?", back: "<b>Carbonic anhydrase inhibitors</b> (acetazolamide): PCT<br><b>Osmotic diuretics</b> (mannitol): PCT, descending loop<br><b>Loop diuretics</b> (furosemide): Thick ascending loop (Na/K/2Cl cotransporter)<br><b>Thiazides</b> (HCTZ): Early DCT (Na/Cl cotransporter)<br><b>K+-sparing</b> (spironolactone, amiloride): Collecting duct", type: "basic" },
      { front: "What drugs are used to treat tuberculosis?", back: "<b>RIPE therapy</b> (first-line, 2 months):<br>• <b>R</b>ifampin — RNA polymerase inhibitor (red/orange body fluids, CYP450 inducer)<br>• <b>I</b>soniazid (INH) — mycolic acid synthesis inhibitor (hepatotoxic, peripheral neuropathy → give B6/pyridoxine)<br>• <b>P</b>yrazinamide — unknown mechanism (hepatotoxic, hyperuricemia)<br>• <b>E</b>thambutol — arabinosyltransferase inhibitor (optic neuritis → red-green color blindness)", type: "basic" },
      { front: "What is serotonin syndrome and which drugs cause it?", back: "<b>Serotonin syndrome:</b> Excess serotonergic activity<br><b>Triad:</b> Mental status changes (agitation, confusion), autonomic instability (hyperthermia, tachycardia, diaphoresis), neuromuscular hyperactivity (clonus, hyperreflexia, tremor)<br><b>Caused by:</b> SSRIs + MAOIs, SSRIs + triptans, SSRIs + linezolid, meperidine + MAOIs<br><b>Treatment:</b> Cyproheptadine (5-HT2A antagonist)", type: "basic" },
      { front: "Describe the mechanism and side effects of corticosteroids.", back: "<b>Mechanism:</b> Bind intracellular glucocorticoid receptors → ↑anti-inflammatory gene transcription, ↓NF-κB<br><b>Effects:</b> Anti-inflammatory, immunosuppressive, ↑gluconeogenesis<br><b>Side effects (chronic):</b> Cushing syndrome, osteoporosis, hyperglycemia, immunosuppression, adrenal suppression, cataracts, avascular necrosis, peptic ulcers, thin skin, weight gain<br><b>Must taper</b> to avoid adrenal crisis.", type: "basic" },
      { front: "{{c1::Penicillins}} work by inhibiting {{c2::transpeptidase (PBP)}}, which is needed for {{c3::bacterial cell wall cross-linking}}.", back: "Penicillins are β-lactam antibiotics. Bactericidal. Resistance via β-lactamase production (overcome with clavulanate, sulbactam, tazobactam). Hypersensitivity reactions common (cross-reactivity with cephalosporins ~2%).", type: "cloze" },
      { front: "What are the antidotes for common poisonings?", back: "• <b>Acetaminophen:</b> N-acetylcysteine (NAC)<br>• <b>Opioids:</b> Naloxone<br>• <b>Benzodiazepines:</b> Flumazenil<br>• <b>Warfarin:</b> Vitamin K, FFP<br>• <b>Heparin:</b> Protamine sulfate<br>• <b>Iron:</b> Deferoxamine<br>• <b>Lead:</b> EDTA, dimercaprol, succimer<br>• <b>Organophosphates:</b> Atropine + pralidoxime<br>• <b>Methanol/ethylene glycol:</b> Fomepizole, ethanol<br>• <b>Carbon monoxide:</b> 100% O2", type: "basic" },
    ],
  },
  {
    title: "Step 1: Pathology — Cardiovascular",
    description: "High-yield cardiovascular pathology for USMLE Step 1. Covers atherosclerosis, heart failure, valvular disease, congenital defects, and vascular pathology.",
    examTag: "step1",
    subjectTag: "Pathology",
    cards: [
      { front: "Describe the pathogenesis of atherosclerosis.", back: "1. <b>Endothelial injury</b> (HTN, smoking, hyperlipidemia, diabetes)<br>2. <b>Lipid accumulation</b> — LDL enters intima, oxidized<br>3. <b>Macrophage recruitment</b> — monocytes → macrophages → foam cells (fatty streak)<br>4. <b>Smooth muscle migration</b> — from media to intima, fibrous cap formation<br>5. <b>Plaque progression</b> — necrotic core + fibrous cap = atheroma<br>6. <b>Complications:</b> Rupture → thrombosis → MI/stroke", type: "basic" },
      { front: "What are the differences between right and left heart failure?", back: "<b>Left heart failure:</b> Pulmonary congestion → dyspnea, orthopnea, PND, pulmonary edema, S3 gallop. Causes: HTN, aortic/mitral valve disease, MI<br><b>Right heart failure:</b> Systemic congestion → JVD, hepatomegaly, peripheral edema, ascites. Causes: Left HF (most common), cor pulmonale, pulmonic stenosis<br>Most common cause of RHF is LHF.", type: "basic" },
      { front: "{{c1::Troponin I}} is the most {{c2::specific}} marker for myocardial infarction, rising at {{c3::4-6 hours}} and peaking at 24 hours.", back: "Cardiac biomarkers timeline:<br>• Troponin I: Rises 4-6h, peaks 24h, elevated 7-10 days (most specific)<br>• CK-MB: Rises 4-6h, peaks 24h, normalizes 72h (useful for reinfarction)<br>• Myoglobin: Rises 1-3h (earliest but nonspecific)", type: "cloze" },
      { front: "Describe the murmurs of aortic stenosis and mitral regurgitation.", back: "<b>Aortic stenosis:</b> Crescendo-decrescendo systolic ejection murmur, best heard at right 2nd intercostal space, radiates to carotids. Pulsus parvus et tardus.<br><b>Mitral regurgitation:</b> Holosystolic (pansystolic) blowing murmur, best at apex, radiates to axilla. Causes: MVP, rheumatic heart disease, papillary muscle rupture post-MI.", type: "basic" },
      { front: "What are the cyanotic congenital heart defects?", back: "Mnemonic: <b>5 T's</b> (right-to-left shunts → early cyanosis):<br>1. <b>T</b>etralogy of Fallot (most common cyanotic CHD)<br>2. <b>T</b>ransposition of great arteries<br>3. <b>T</b>runcus arteriosus<br>4. <b>T</b>otal anomalous pulmonary venous return (TAPVR)<br>5. <b>T</b>ricuspid atresia<br>Tetralogy of Fallot: VSD + RV outflow obstruction + overriding aorta + RV hypertrophy", type: "basic" },
      { front: "What is the pathophysiology of aortic dissection?", back: "<b>Aortic dissection:</b> Tear in the tunica intima → blood enters media, creating a false lumen.<br><b>Risk factors:</b> HTN (most common), Marfan syndrome, Ehlers-Danlos, bicuspid aortic valve, pregnancy<br><b>Presentation:</b> Sudden tearing chest pain radiating to back<br><b>Stanford A:</b> Involves ascending aorta (surgical emergency)<br><b>Stanford B:</b> Descending aorta only (medical management)", type: "basic" },
      { front: "What are the Jones criteria for rheumatic fever?", back: "Mnemonic: <b>♥ JONES</b><br>• <b>J</b>oints — migratory polyarthritis (most common)<br>• <b>♥</b> — Carditis/pancarditis (most serious)<br>• <b>N</b>odules — subcutaneous<br>• <b>E</b>rythema marginatum<br>• <b>S</b>ydenham chorea<br>Diagnosis: Evidence of prior Group A Strep infection + 2 major OR 1 major + 2 minor criteria (fever, arthralgia, ↑ESR/CRP, prolonged PR interval)", type: "basic" },
      { front: "{{c1::Deep vein thrombosis (DVT)}} most commonly occurs in the {{c2::deep veins of the lower extremities}} and can lead to {{c3::pulmonary embolism}}.", back: "DVT risk factors (Virchow's triad): Stasis, endothelial injury, hypercoagulability. Diagnosis: D-dimer (sensitive), compression ultrasound (specific). Treatment: Anticoagulation (heparin → warfarin/DOAC). Complications: PE (saddle embolus → sudden death), post-thrombotic syndrome.", type: "cloze" },
      { front: "What is the difference between stable and unstable angina?", back: "<b>Stable angina:</b> Chest pain with exertion, relieved by rest/nitroglycerin. Fixed atherosclerotic plaque. ST depression on stress test. No troponin elevation.<br><b>Unstable angina:</b> Chest pain at rest or with minimal exertion. Plaque rupture with partial thrombus. ST depression/T-wave inversion. No troponin elevation.<br><b>NSTEMI:</b> Like unstable angina but WITH troponin elevation.<br><b>STEMI:</b> Complete occlusion, ST elevation, troponin elevated.", type: "basic" },
      { front: "Describe the types of cardiomyopathy.", back: "<b>Dilated:</b> Most common. Systolic dysfunction, eccentric hypertrophy, all 4 chambers dilated. Causes: Alcohol, viral (Coxsackie B), peripartum, doxorubicin.<br><b>Hypertrophic (HCM):</b> Asymmetric septal hypertrophy, diastolic dysfunction. Autosomal dominant (β-myosin heavy chain). Sudden death in young athletes.<br><b>Restrictive:</b> Stiff ventricles, diastolic dysfunction. Causes: Amyloidosis, sarcoidosis, hemochromatosis.", type: "basic" },
    ],
  },

  // ─── USMLE Step 2 Deck ───────────────────────────────────────────────
  {
    title: "Step 2 CK: Internal Medicine Rapid Review",
    description: "High-yield internal medicine concepts for USMLE Step 2 CK. Covers diagnosis and management of common conditions across all organ systems.",
    examTag: "step2",
    subjectTag: "Internal Medicine",
    cards: [
      { front: "What is the initial management of acute STEMI?", back: "<b>MONA-B:</b><br>• <b>M</b>orphine (if pain persists)<br>• <b>O</b>xygen (if SpO2 < 94%)<br>• <b>N</b>itroglycerin (sublingual, avoid if RV infarct/hypotension)<br>• <b>A</b>spirin (162-325mg, chewed)<br>• <b>B</b>eta-blocker (within 24h if no contraindications)<br><b>Definitive:</b> PCI (preferred if door-to-balloon < 90min) or fibrinolytics (if PCI unavailable, door-to-needle < 30min). Also: Heparin + P2Y12 inhibitor (clopidogrel/ticagrelor).", type: "basic" },
      { front: "How do you diagnose and manage pulmonary embolism?", back: "<b>Diagnosis:</b><br>• Wells criteria → if low probability: D-dimer (if negative, PE ruled out)<br>• If high probability or positive D-dimer: CT pulmonary angiography (gold standard)<br><b>Management:</b><br>• Hemodynamically stable: Anticoagulation (heparin → DOAC or warfarin for 3-6 months)<br>• Massive PE (hemodynamic instability): Systemic thrombolytics (tPA) or surgical embolectomy<br>• IVC filter if anticoagulation contraindicated", type: "basic" },
      { front: "{{c1::Community-acquired pneumonia (CAP)}} in an outpatient with no comorbidities is best treated with {{c2::a macrolide (azithromycin)}} or {{c3::doxycycline}}.", back: "CAP treatment:<br>• Outpatient, no comorbidities: Azithromycin or doxycycline<br>• Outpatient, with comorbidities: Respiratory fluoroquinolone (levofloxacin) OR β-lactam + macrolide<br>• Inpatient (non-ICU): Respiratory FQ OR β-lactam + macrolide<br>• ICU: β-lactam + azithromycin (or FQ); add vancomycin/linezolid if MRSA risk", type: "cloze" },
      { front: "What is the workup for a thyroid nodule?", back: "1. <b>TSH</b> first<br>• If low TSH → Radioactive iodine uptake scan (hot nodule = likely benign)<br>• If normal/high TSH → Ultrasound<br>2. <b>Ultrasound features:</b> Suspicious = solid, hypoechoic, microcalcifications, irregular margins, taller-than-wide<br>3. <b>FNA biopsy</b> for suspicious nodules ≥1cm (or ≥1.5-2cm if low suspicion)<br>4. Bethesda classification guides management (I-VI)", type: "basic" },
      { front: "How do you manage diabetic ketoacidosis (DKA)?", back: "<b>DKA triad:</b> Hyperglycemia (>250), anion gap metabolic acidosis, ketonemia/ketonuria<br><b>Management:</b><br>1. <b>Fluids:</b> NS bolus then 250-500mL/hr<br>2. <b>Insulin:</b> IV regular insulin drip (0.1 U/kg/hr). Do NOT start until K+ ≥ 3.3<br>3. <b>Potassium:</b> Replace aggressively (insulin drives K+ intracellularly)<br>4. <b>Dextrose:</b> Add D5 when glucose < 200 (continue insulin until anion gap closes)<br>5. <b>Bicarbonate:</b> Only if pH < 6.9", type: "basic" },
      { front: "What are the indications for dialysis?", back: "Mnemonic: <b>AEIOU</b><br>• <b>A</b>cidosis — severe metabolic acidosis refractory to treatment<br>• <b>E</b>lectrolytes — refractory hyperkalemia<br>• <b>I</b>ngestion — toxic alcohols (methanol, ethylene glycol), lithium, salicylates<br>• <b>O</b>verload — fluid overload refractory to diuretics<br>• <b>U</b>remia — uremic pericarditis, encephalopathy, bleeding<br>Also: GFR < 10-15 mL/min (or < 15-20 in diabetics)", type: "basic" },
      { front: "What is the management of acute pancreatitis?", back: "<b>Diagnosis:</b> 2 of 3: Epigastric pain radiating to back, lipase > 3x ULN, imaging findings<br><b>Management:</b><br>1. <b>NPO</b> initially, then early oral feeding as tolerated<br>2. <b>Aggressive IV fluids</b> (Lactated Ringer's preferred)<br>3. <b>Pain control</b> (IV opioids)<br>4. <b>Monitor for complications:</b> Necrotizing pancreatitis, pseudocyst, abscess, ARDS, organ failure<br>5. <b>Cholecystectomy</b> before discharge if gallstone pancreatitis", type: "basic" },
      { front: "{{c1::Hepatitis B}} serology: HBsAg positive, anti-HBc IgM positive, HBeAg positive indicates {{c2::acute infection}}.", back: "HBV serology interpretation:<br>• Acute infection: HBsAg+, anti-HBc IgM+, HBeAg+<br>• Chronic infection: HBsAg+ (>6mo), anti-HBc IgG+, HBeAg±<br>• Recovered: HBsAg-, anti-HBs+, anti-HBc IgG+<br>• Vaccinated: anti-HBs+ only<br>• Window period: HBsAg-, anti-HBs-, anti-HBc IgM+", type: "cloze" },
      { front: "How do you manage an acute asthma exacerbation?", back: "<b>Mild-moderate:</b><br>• Inhaled SABA (albuterol) q20min x3<br>• Systemic corticosteroids (prednisone PO or methylprednisolone IV)<br>• Ipratropium bromide<br><b>Severe/life-threatening:</b><br>• Continuous nebulized albuterol<br>• IV magnesium sulfate<br>• Consider IV terbutaline or epinephrine<br>• Intubation if respiratory failure<br><b>Discharge:</b> Continue oral steroids x5 days, step up controller therapy", type: "basic" },
      { front: "What is the approach to a patient with new-onset ascites?", back: "<b>Diagnostic paracentesis</b> for all new-onset ascites:<br>• <b>SAAG ≥ 1.1:</b> Portal hypertension (cirrhosis, HF, Budd-Chiari)<br>• <b>SAAG < 1.1:</b> Non-portal HTN (malignancy, TB, nephrotic syndrome, pancreatitis)<br><b>SBP diagnosis:</b> PMN > 250/mm³ (treat with ceftriaxone + albumin)<br><b>Ascites management:</b> Na restriction, spironolactone ± furosemide, large-volume paracentesis if tense, TIPS if refractory", type: "basic" },
    ],
  },

  // ─── Pre-Med Deck ────────────────────────────────────────────────────
  {
    title: "Pre-Med: Anatomy Foundations",
    description: "Essential human anatomy for pre-medical students. Covers musculoskeletal, neuroanatomy, and clinical anatomy correlations.",
    examTag: "premed",
    subjectTag: "Anatomy",
    cards: [
      { front: "What are the rotator cuff muscles?", back: "Mnemonic: <b>SITS</b><br>• <b>S</b>upraspinatus — abduction (first 15°), most commonly injured<br>• <b>I</b>nfraspinatus — external rotation<br>• <b>T</b>eres minor — external rotation<br>• <b>S</b>ubscapularis — internal rotation<br>All insert on the greater tubercle of humerus except subscapularis (lesser tubercle).", type: "basic" },
      { front: "{{c1::The brachial plexus}} is formed by the ventral rami of {{c2::C5-T1}} and supplies motor and sensory innervation to the {{c3::upper limb}}.", back: "Brachial plexus: Roots → Trunks → Divisions → Cords → Branches. Mnemonic: Robert Taylor Drinks Cold Beer. Key injuries: Erb-Duchenne (C5-C6, waiter's tip), Klumpke (C8-T1, claw hand).", type: "cloze" },
      { front: "Describe the blood supply to the brain.", back: "<b>Anterior circulation (internal carotid):</b><br>• ACA — medial cortex (leg motor/sensory)<br>• MCA — lateral cortex (face/arm motor/sensory, Broca's, Wernicke's)<br><b>Posterior circulation (vertebral → basilar):</b><br>• PCA — occipital lobe (vision), medial temporal<br>• PICA — lateral medulla (Wallenberg syndrome)<br><b>Circle of Willis:</b> ACA-AComm-ACA + ICA-PComm-PCA (connects anterior and posterior)", type: "basic" },
      { front: "What are the layers of the abdominal wall?", back: "Superficial to deep:<br>1. <b>Skin</b><br>2. <b>Camper's fascia</b> (superficial fatty layer)<br>3. <b>Scarpa's fascia</b> (deep membranous layer)<br>4. <b>External oblique</b><br>5. <b>Internal oblique</b><br>6. <b>Transversus abdominis</b><br>7. <b>Transversalis fascia</b><br>8. <b>Extraperitoneal fat</b><br>9. <b>Parietal peritoneum</b>", type: "basic" },
      { front: "What nerve is damaged in a midshaft humerus fracture?", back: "<b>Radial nerve</b> — runs in the spiral groove of the humerus.<br><b>Presentation:</b> Wrist drop (loss of wrist/finger extension), loss of sensation on posterior forearm and dorsal hand (anatomical snuffbox area).<br><b>Also at risk:</b> Deep brachial artery (profunda brachii).", type: "basic" },
      { front: "Describe the dermatome landmarks.", back: "Key dermatome landmarks:<br>• <b>C5:</b> Lateral arm (deltoid area)<br>• <b>C6:</b> Thumb and lateral forearm<br>• <b>C7:</b> Middle finger<br>• <b>C8:</b> Ring and little finger, medial forearm<br>• <b>T4:</b> Nipple line<br>• <b>T10:</b> Umbilicus<br>• <b>L1:</b> Inguinal region<br>• <b>L4:</b> Medial leg (knee)<br>• <b>S1:</b> Lateral foot, sole<br>• <b>S2-S4:</b> Perineum", type: "basic" },
      { front: "What passes through the foramen magnum?", back: "<b>Foramen magnum contents:</b><br>• Medulla oblongata / brainstem-spinal cord junction<br>• Vertebral arteries<br>• Anterior and posterior spinal arteries<br>• Spinal accessory nerve (CN XI, ascending portion)<br>• Meninges (dura, arachnoid, pia)<br>• Tectorial membrane and alar ligaments", type: "basic" },
      { front: "{{c1::The femoral triangle}} is bounded by the {{c2::inguinal ligament}} superiorly, {{c3::sartorius}} laterally, and adductor longus medially.", back: "Femoral triangle contents (lateral to medial): Nerve, Artery, Vein, Empty space, Lymphatics (NAVEL). The femoral sheath contains the artery, vein, and lymphatics (not the nerve).", type: "cloze" },
      { front: "What are the branches of the external carotid artery?", back: "Mnemonic: <b>Some Anatomists Like Freaking Out Poor Medical Students</b><br>• <b>S</b>uperior thyroid<br>• <b>A</b>scending pharyngeal<br>• <b>L</b>ingual<br>• <b>F</b>acial<br>• <b>O</b>ccipital<br>• <b>P</b>osterior auricular<br>• <b>M</b>axillary<br>• <b>S</b>uperficial temporal", type: "basic" },
      { front: "Describe the knee ligaments and their injury mechanisms.", back: "<b>ACL:</b> Prevents anterior tibial translation. Injury: Pivot/deceleration. Positive anterior drawer test.<br><b>PCL:</b> Prevents posterior tibial translation. Injury: Dashboard injury. Positive posterior drawer test.<br><b>MCL:</b> Resists valgus stress. Injury: Lateral blow to knee.<br><b>LCL:</b> Resists varus stress. Injury: Medial blow to knee.<br><b>Unhappy triad:</b> ACL + MCL + medial meniscus (lateral blow)", type: "basic" },
    ],
  },
];

// ─── Main Seed Function ──────────────────────────────────────────────────────

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("ERROR: DATABASE_URL environment variable is required.");
    process.exit(1);
  }

  const pool = mysql.createPool({
    uri: dbUrl,
    waitForConnections: true,
    connectionLimit: 5,
  });
  const db = drizzle(pool);

  const args = process.argv.slice(2);
  const fromApkgIndex = args.indexOf("--from-apkg");

  try {
    // Ensure system user exists
    let [systemUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.openId, SYSTEM_USER_OPEN_ID))
      .limit(1);

    if (!systemUser) {
      console.log("Creating system user 'Studola'...");
      const [inserted] = await db
        .insert(users)
        .values({
          openId: SYSTEM_USER_OPEN_ID,
          name: SYSTEM_USER_NAME,
          email: "system@studola.app",
        })
        .$returningId();
      systemUser = { id: inserted.id };
    }
    const systemUserId = systemUser.id;
    console.log(`System user ID: ${systemUserId}`);

    let decksToSeed: SeedDeck[];

    if (fromApkgIndex !== -1) {
      // ─── Mode: Import from .apkg files ───────────────────────────────
      const apkgDir = args[fromApkgIndex + 1];
      if (!apkgDir) {
        console.error("ERROR: --from-apkg requires a directory path.");
        process.exit(1);
      }
      console.log(`\nReading .apkg files from: ${apkgDir}`);
      const { parseApkg } = await import("../server/ankiParser");

      const files = fs.readdirSync(apkgDir).filter(f => f.endsWith(".apkg"));
      if (files.length === 0) {
        console.log("No .apkg files found in the directory.");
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
            // Determine exam tag from filename or deck name
            const nameLower = (deck.name + " " + file).toLowerCase();
            let examTag: SeedDeck["examTag"] = "other";
            if (nameLower.includes("mcat") || nameLower.includes("miledown")) examTag = "mcat";
            else if (nameLower.includes("step 1") || nameLower.includes("step1") || nameLower.includes("anking")) examTag = "step1";
            else if (nameLower.includes("step 2") || nameLower.includes("step2")) examTag = "step2";
            else if (nameLower.includes("premed") || nameLower.includes("pre-med")) examTag = "premed";

            decksToSeed.push({
              title: deck.name,
              description: `Imported from Anki deck: ${file}. Contains ${deck.cards.length} cards.`,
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
      // ─── Mode: Built-in curated decks ────────────────────────────────
      console.log("\nUsing built-in curated medical flashcard decks.");
      decksToSeed = BUILT_IN_DECKS;
    }

    console.log(`\nSeeding ${decksToSeed.length} decks into the marketplace...\n`);

    let totalCards = 0;
    for (const deck of decksToSeed) {
      // Check if a shared deck with this title already exists for the system user
      const [existing] = await db
        .select({ id: sharedDecks.id })
        .from(sharedDecks)
        .where(and(eq(sharedDecks.title, deck.title), eq(sharedDecks.creatorId, systemUserId)))
        .limit(1);

      if (existing) {
        console.log(`  SKIP (already exists): "${deck.title}"`);
        continue;
      }

      // 1. Create the custom deck (source for cards)
      const [newDeck] = await db
        .insert(customDecks)
        .values({
          userId: systemUserId,
          title: deck.title,
          description: deck.description,
        })
        .$returningId();

      // 2. Insert all cards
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

      // 3. Create the shared deck entry (public, in marketplace)
      const shareToken = `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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
      console.log(`  SEEDED: "${deck.title}" — ${deck.cards.length} cards (${deck.examTag}/${deck.subjectTag})`);
    }

    console.log(`\nDone! Seeded ${decksToSeed.length} decks with ${totalCards} total cards.`);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  } finally {
    pool.end();
  }
}

main();
