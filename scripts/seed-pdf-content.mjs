/**
 * Bulk-insert all flashcard and quiz content from the two uploaded PDFs
 * into the correct MCAT topics in the database.
 *
 * Topic ID mapping (from DB query):
 *  30001 - Proteins & Amino Acids (Biology)
 *  30002 - DNA Replication & Transcription (Biology)
 *  30003 - Cell Structure & Organelles (Biology)
 *  30004 - Nervous & Endocrine Systems (Biology)
 *  30005 - Circulatory & Respiratory (Biology)
 *  30006 - Genetics & Heredity (Biology)
 *  30007 - Prokaryotes & Viruses (Biology)
 *  30008 - Cell Division & Differentiation (Biology)
 *  30009 - Amino Acids as Building Blocks (Biochemistry) → merge with 30001 content
 *  30010 - Enzyme Kinetics (Biochemistry)
 *  30011 - Metabolic Pathways (Biochemistry)
 *  30017 - CARS Introduction (CARS)
 */

import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// ─── Clear existing flashcards/quiz questions for these topics ─────────────
const topicIds = [30001, 30002, 30003, 30004, 30005, 30006, 30007, 30008, 30009, 30010, 30017];
const placeholders = topicIds.map(() => '?').join(',');
await conn.execute(`DELETE FROM flashcards WHERE topicId IN (${placeholders})`, topicIds);
await conn.execute(`DELETE FROM quiz_questions WHERE topicId IN (${placeholders})`, topicIds);
console.log('Cleared existing content for target topics.');

// ─── FLASHCARDS ────────────────────────────────────────────────────────────
const flashcards = [
  // ── Topic 30001: Proteins & Amino Acids (Week 1 PDF + all-topics PDF) ──
  { topicId: 30001, front: 'What is the general structure of an amino acid?', back: 'A central alpha-carbon bonded to an amino group (-NH₂), a carboxyl group (-COOH), a hydrogen atom, and a variable R-group (side chain).', tags: ['amino acids', 'structure'] },
  { topicId: 30001, front: 'Which amino acids are nonpolar and aliphatic?', back: 'Glycine (Gly, G), Alanine (Ala, A), Valine (Val, V), Leucine (Leu, L), Isoleucine (Ile, I), Proline (Pro, P).', tags: ['amino acids', 'nonpolar'] },
  { topicId: 30001, front: 'Which amino acids have aromatic side chains?', back: 'Phenylalanine (Phe, F), Tryptophan (Trp, W), Tyrosine (Tyr, Y).', tags: ['amino acids', 'aromatic'] },
  { topicId: 30001, front: 'Which amino acids are polar and uncharged?', back: 'Serine (Ser, S), Threonine (Thr, T), Cysteine (Cys, C), Asparagine (Asn, N), Glutamine (Gln, Q).', tags: ['amino acids', 'polar'] },
  { topicId: 30001, front: 'Which amino acids are acidic (negatively charged)?', back: 'Aspartic Acid (Asp, D), Glutamic Acid (Glu, E).', tags: ['amino acids', 'acidic'] },
  { topicId: 30001, front: 'Which amino acids are basic (positively charged)?', back: 'Lysine (Lys, K), Arginine (Arg, R), Histidine (His, H).', tags: ['amino acids', 'basic'] },
  { topicId: 30001, front: 'What is a zwitterion?', back: 'A molecule with both a positive and a negative charge, but a net charge of zero. Amino acids are zwitterions at their isoelectric point (pI).', tags: ['amino acids', 'zwitterion'] },
  { topicId: 30001, front: 'Which amino acid can form disulfide bonds?', back: 'Cysteine (Cys, C). The oxidation of two cysteine residues forms a cystine disulfide bridge, which is important for stabilizing protein structure.', tags: ['amino acids', 'disulfide'] },
  { topicId: 30001, front: 'What are the four levels of protein structure?', back: 'Primary (1°), Secondary (2°), Tertiary (3°), and Quaternary (4°).', tags: ['protein structure'] },
  { topicId: 30001, front: 'What interactions stabilize tertiary protein structure?', back: 'Interactions between R-groups: hydrophobic interactions, hydrogen bonds, ionic bonds (salt bridges), and disulfide bonds.', tags: ['protein structure', 'tertiary'] },

  // ── Topic 30010: Enzyme Kinetics (Week 1 PDF) ──
  { topicId: 30010, front: 'How do enzymes increase the rate of a reaction?', back: 'By lowering the activation energy (Ea).', tags: ['enzymes', 'kinetics'] },
  { topicId: 30010, front: 'What is Km in enzyme kinetics?', back: 'The Michaelis constant. It is the substrate concentration at which the reaction velocity is half of Vmax. It is an inverse measure of enzyme-substrate affinity.', tags: ['enzymes', 'Km'] },
  { topicId: 30010, front: 'How does a competitive inhibitor affect Km and Vmax?', back: 'It increases Km (lowers affinity) but does not change Vmax.', tags: ['enzymes', 'inhibition', 'competitive'] },
  { topicId: 30010, front: 'How does a noncompetitive inhibitor affect Km and Vmax?', back: 'It lowers Vmax but does not change Km.', tags: ['enzymes', 'inhibition', 'noncompetitive'] },
  { topicId: 30010, front: 'How does an uncompetitive inhibitor affect Km and Vmax?', back: 'It lowers both Vmax and Km. It binds only to the enzyme-substrate (ES) complex.', tags: ['enzymes', 'inhibition', 'uncompetitive'] },
  { topicId: 30010, front: 'What is the Michaelis-Menten equation?', back: 'V = (Vmax × [S]) / (Km + [S]). Vmax is the maximum reaction rate; Km is the substrate concentration at half-Vmax.', tags: ['enzymes', 'Michaelis-Menten'] },

  // ── Topic 30017: CARS Introduction ──
  { topicId: 30017, front: 'What is the primary goal when reading a CARS passage?', back: 'To identify the author\'s main idea (thesis) and understand the overall structure of the argument.', tags: ['CARS', 'strategy'] },
  { topicId: 30017, front: 'What should you AVOID doing when reading a CARS passage?', back: 'Getting bogged down in minor details, trying to memorize everything, and bringing in outside knowledge or assumptions.', tags: ['CARS', 'strategy'] },
  { topicId: 30017, front: 'What is a common trap in CARS answer choices?', back: 'Answers that use extreme language (e.g., "always," "never," "impossible"), are outside the scope of the passage, or misrepresent the author\'s tone.', tags: ['CARS', 'answer traps'] },
  { topicId: 30017, front: 'What are the three core skills tested in CARS?', back: '1. Foundations of Comprehension: Understanding the basic components of the text.\n2. Reasoning Within the Text: Synthesizing information and identifying relationships.\n3. Reasoning Beyond the Text: Applying or extrapolating the author\'s ideas to new contexts.', tags: ['CARS', 'skills'] },

  // ── Topic 30002: DNA Replication & Transcription ──
  { topicId: 30002, front: 'What is the basic structure of DNA?', back: 'A double helix composed of two antiparallel nucleotide strands.', tags: ['DNA', 'structure'] },
  { topicId: 30002, front: 'What are the three components of a DNA nucleotide?', back: 'Deoxyribose sugar, phosphate group, and a nitrogenous base (A, T, C, or G).', tags: ['DNA', 'nucleotide'] },
  { topicId: 30002, front: 'Which bases pair together in DNA and with how many hydrogen bonds?', back: 'A with T (2 hydrogen bonds); G with C (3 hydrogen bonds).', tags: ['DNA', 'base pairing'] },
  { topicId: 30002, front: 'What does it mean for DNA replication to be "semiconservative"?', back: 'Each new DNA molecule consists of one original (parental) strand and one newly synthesized (daughter) strand.', tags: ['DNA replication', 'semiconservative'] },
  { topicId: 30002, front: 'What is the primary function of helicase in DNA replication?', back: 'Unwinds the DNA double helix by breaking hydrogen bonds between base pairs.', tags: ['DNA replication', 'helicase'] },
  { topicId: 30002, front: 'What is the role of primase in DNA replication?', back: 'Synthesizes short RNA primers to provide a free 3\'-hydroxyl group for DNA polymerase.', tags: ['DNA replication', 'primase'] },
  { topicId: 30002, front: 'What is the main function of DNA polymerase in replication?', back: 'Adds deoxyribonucleotides to the 3\' end of the growing DNA strand.', tags: ['DNA replication', 'polymerase'] },
  { topicId: 30002, front: 'Distinguish between the leading and lagging strands during DNA replication.', back: 'Leading strand is synthesized continuously; lagging strand is synthesized discontinuously in Okazaki fragments.', tags: ['DNA replication', 'leading', 'lagging'] },
  { topicId: 30002, front: 'What are Okazaki fragments?', back: 'Short, newly synthesized DNA fragments that are formed on the lagging template strand during DNA replication.', tags: ['DNA replication', 'Okazaki'] },
  { topicId: 30002, front: 'What is the function of DNA ligase?', back: 'Joins Okazaki fragments and other DNA segments by forming phosphodiester bonds.', tags: ['DNA replication', 'ligase'] },
  { topicId: 30002, front: 'What happens during transcription initiation?', back: 'RNA polymerase binds to the promoter region of DNA, unwinding the helix.', tags: ['transcription', 'initiation'] },
  { topicId: 30002, front: 'What are the three main post-transcriptional modifications in eukaryotic mRNA?', back: '5\' capping, 3\' polyadenylation (poly-A tail), and splicing (removal of introns).', tags: ['transcription', 'mRNA processing'] },
  { topicId: 30002, front: 'What is the genetic code?', back: 'The set of rules by which information encoded in mRNA sequences is translated into protein (amino acid) sequences.', tags: ['translation', 'genetic code'] },
  { topicId: 30002, front: 'What is the role of tRNA in translation?', back: 'Carries specific amino acids to the ribosome and recognizes corresponding codons on the mRNA.', tags: ['translation', 'tRNA'] },
  { topicId: 30002, front: 'What are post-translational modifications?', back: 'Chemical changes to a protein after its synthesis that are crucial for its final structure, function, and localization (e.g., glycosylation, phosphorylation).', tags: ['translation', 'PTM'] },

  // ── Topic 30003: Cell Structure & Organelles ──
  { topicId: 30003, front: 'Fluid mosaic model', back: 'Describes the plasma membrane as a dynamic structure of a phospholipid bilayer with embedded and associated proteins.', tags: ['cell structure', 'membrane'] },
  { topicId: 30003, front: 'Nucleolus', back: 'Site of ribosomal RNA (rRNA) synthesis and ribosome assembly within the nucleus.', tags: ['cell structure', 'nucleus'] },
  { topicId: 30003, front: 'Rough Endoplasmic Reticulum (RER)', back: 'Endoplasmic reticulum studded with ribosomes, involved in synthesis, folding, modification, and transport of secreted or membrane proteins.', tags: ['cell structure', 'RER'] },
  { topicId: 30003, front: 'Smooth Endoplasmic Reticulum (SER)', back: 'Endoplasmic reticulum lacking ribosomes, involved in lipid synthesis, detoxification, and calcium storage.', tags: ['cell structure', 'SER'] },
  { topicId: 30003, front: 'Golgi apparatus', back: 'Modifies, sorts, and packages proteins and lipids from the ER for transport to their final destinations.', tags: ['cell structure', 'Golgi'] },
  { topicId: 30003, front: 'Mitochondrial cristae', back: 'Folds of the inner mitochondrial membrane that increase surface area for the electron transport chain.', tags: ['cell structure', 'mitochondria'] },
  { topicId: 30003, front: 'Lysosomes', back: 'Membrane-bound organelles containing hydrolytic enzymes for breaking down waste and cellular debris.', tags: ['cell structure', 'lysosomes'] },
  { topicId: 30003, front: 'Microtubules', back: 'Components of the cytoskeleton involved in cell shape, chromosome separation, and intracellular transport.', tags: ['cell structure', 'cytoskeleton'] },
  { topicId: 30003, front: 'Gap junctions', back: 'Cell junctions that allow direct passage of small molecules and ions between adjacent cells.', tags: ['cell structure', 'junctions'] },
  { topicId: 30003, front: 'Desmosomes', back: 'Cell junctions that provide strong adhesion between cells, resisting mechanical stress.', tags: ['cell structure', 'junctions'] },

  // ── Topic 30004: Nervous & Endocrine Systems ──
  { topicId: 30004, front: 'Function of dendrites', back: 'Receive incoming signals from other neurons.', tags: ['nervous system', 'neuron'] },
  { topicId: 30004, front: 'Function of axon', back: 'Transmits signals away from the cell body.', tags: ['nervous system', 'neuron'] },
  { topicId: 30004, front: 'Role of myelin sheath', back: 'Insulates axons, increasing speed of signal conduction.', tags: ['nervous system', 'myelin'] },
  { topicId: 30004, front: 'What are Nodes of Ranvier?', back: 'Gaps in the myelin sheath that allow for saltatory conduction.', tags: ['nervous system', 'saltatory conduction'] },
  { topicId: 30004, front: 'Approximate resting membrane potential of a neuron', back: '-70 mV', tags: ['nervous system', 'action potential'] },
  { topicId: 30004, front: 'Phases of an action potential', back: 'Depolarization, repolarization, refractory period.', tags: ['nervous system', 'action potential'] },
  { topicId: 30004, front: 'Role of neurotransmitters', back: 'Chemical messengers released into the synaptic cleft to transmit signals between neurons.', tags: ['nervous system', 'synapse'] },
  { topicId: 30004, front: 'Divisions of the nervous system', back: 'Central Nervous System (CNS) and Peripheral Nervous System (PNS).', tags: ['nervous system', 'divisions'] },
  { topicId: 30004, front: 'Function of sympathetic nervous system', back: '"Fight-or-flight" response — increases heart rate, dilates pupils, inhibits digestion.', tags: ['nervous system', 'autonomic'] },
  { topicId: 30004, front: 'Function of parasympathetic nervous system', back: '"Rest-and-digest" response — slows heart rate, promotes digestion.', tags: ['nervous system', 'autonomic'] },
  { topicId: 30004, front: 'Mechanism of action for steroid hormones', back: 'Lipid-soluble; diffuse across cell membrane; bind to intracellular receptors; modulate gene expression. Effects are slow but long-lasting.', tags: ['endocrine', 'steroid hormones'] },
  { topicId: 30004, front: 'Mechanism of action for peptide hormones', back: 'Water-soluble; bind to cell surface receptors; initiate signal transduction cascade via second messengers (e.g., cAMP). Effects are rapid but short-lived.', tags: ['endocrine', 'peptide hormones'] },

  // ── Topic 30005: Circulatory & Respiratory Systems ──
  { topicId: 30005, front: 'What are the four chambers of the heart?', back: 'Right atrium, right ventricle, left atrium, left ventricle.', tags: ['circulatory', 'heart'] },
  { topicId: 30005, front: 'Which valve separates the right atrium and right ventricle?', back: 'Tricuspid valve.', tags: ['circulatory', 'valves'] },
  { topicId: 30005, front: 'Which valve separates the left atrium and left ventricle?', back: 'Mitral (bicuspid) valve.', tags: ['circulatory', 'valves'] },
  { topicId: 30005, front: 'Define cardiac output.', back: 'The volume of blood pumped by the heart per minute (Heart Rate × Stroke Volume).', tags: ['circulatory', 'cardiac output'] },
  { topicId: 30005, front: 'What is the primary function of red blood cells?', back: 'Oxygen transport via hemoglobin.', tags: ['circulatory', 'blood'] },
  { topicId: 30005, front: 'What is the Bohr effect?', back: 'Decreased hemoglobin affinity for oxygen due to increased CO₂, increased temperature, or decreased pH, shifting the oxyhemoglobin dissociation curve to the right.', tags: ['circulatory', 'Bohr effect'] },
  { topicId: 30005, front: 'What are the primary muscles involved in quiet inspiration?', back: 'Diaphragm and external intercostal muscles.', tags: ['respiratory', 'breathing'] },
  { topicId: 30005, front: 'According to Fick\'s Law, what factors increase the rate of gas diffusion?', back: 'Increased surface area and increased partial pressure gradient.', tags: ['respiratory', 'gas exchange'] },
  { topicId: 30005, front: 'How is most carbon dioxide transported in the blood?', back: 'As bicarbonate ions (HCO₃⁻) in the plasma (~73%).', tags: ['respiratory', 'CO2 transport'] },
  { topicId: 30005, front: 'What enzyme catalyzes the conversion of CO₂ and H₂O to H₂CO₃ in red blood cells?', back: 'Carbonic anhydrase.', tags: ['respiratory', 'carbonic anhydrase'] },

  // ── Topic 30006: Genetics & Heredity ──
  { topicId: 30006, front: 'What is Mendel\'s Law of Segregation?', back: 'During gamete formation, the two alleles for a heritable character separate from each other such that each gamete receives only one allele.', tags: ['genetics', 'Mendel'] },
  { topicId: 30006, front: 'What is Mendel\'s Law of Independent Assortment?', back: 'Genes for different traits assort independently of one another during gamete formation.', tags: ['genetics', 'Mendel'] },
  { topicId: 30006, front: 'Define homozygous.', back: 'Having two identical alleles for a particular gene (e.g., AA or aa).', tags: ['genetics', 'alleles'] },
  { topicId: 30006, front: 'Define heterozygous.', back: 'Having two different alleles for a particular gene (e.g., Aa).', tags: ['genetics', 'alleles'] },
  { topicId: 30006, front: 'What is incomplete dominance?', back: 'A type of inheritance where the heterozygous phenotype is an intermediate blend of the two homozygous phenotypes.', tags: ['genetics', 'inheritance patterns'] },
  { topicId: 30006, front: 'What is codominance?', back: 'A type of inheritance where both alleles are simultaneously and distinctly expressed in the heterozygote.', tags: ['genetics', 'inheritance patterns'] },
  { topicId: 30006, front: 'What are sex-linked traits?', back: 'Traits whose genes are located on the sex chromosomes, typically the X chromosome.', tags: ['genetics', 'sex-linked'] },
  { topicId: 30006, front: 'What is the purpose of a Punnett square?', back: 'To predict the genotype and phenotype ratios of offspring from a genetic cross.', tags: ['genetics', 'Punnett square'] },
  { topicId: 30006, front: 'What is crossing over?', back: 'The exchange of genetic material between homologous chromosomes during prophase I of meiosis, leading to genetic recombination.', tags: ['genetics', 'meiosis', 'crossing over'] },
  { topicId: 30006, front: 'What are the assumptions of Hardy-Weinberg equilibrium?', back: 'No mutation, random mating, no gene flow, infinite population size, and no natural selection.', tags: ['genetics', 'Hardy-Weinberg'] },

  // ── Topic 30007: Prokaryotes & Viruses ──
  { topicId: 30007, front: 'What are the key components of a prokaryotic cell?', back: 'Cell wall, plasma membrane, nucleoid, plasmids, pili, flagella.', tags: ['prokaryotes', 'cell structure'] },
  { topicId: 30007, front: 'Distinguish between Gram-positive and Gram-negative bacteria.', back: 'Gram-positive: Thick peptidoglycan layer, no outer membrane, stains purple. Gram-negative: Thin peptidoglycan layer between inner and outer membranes (with LPS), stains pink/red.', tags: ['prokaryotes', 'Gram stain'] },
  { topicId: 30007, front: 'Name the four phases of a typical bacterial growth curve.', back: 'Lag phase, log (exponential) phase, stationary phase, death phase.', tags: ['prokaryotes', 'growth curve'] },
  { topicId: 30007, front: 'What is binary fission?', back: 'Asexual reproduction in prokaryotes where a single cell divides into two identical daughter cells.', tags: ['prokaryotes', 'reproduction'] },
  { topicId: 30007, front: 'Describe the three main mechanisms of genetic variation in bacteria.', back: 'Transformation (uptake of environmental DNA), Transduction (DNA transfer via bacteriophages), Conjugation (direct DNA transfer via pilus).', tags: ['prokaryotes', 'genetics'] },
  { topicId: 30007, front: 'What is an operon? Give an example of inducible and repressible.', back: 'A cluster of genes under a single promoter. Lac operon (inducible — on in presence of lactose); Trp operon (repressible — off in presence of tryptophan).', tags: ['prokaryotes', 'operons'] },
  { topicId: 30007, front: 'What are the main components of a virus?', back: 'Genetic material (DNA or RNA), capsid (protein coat), and sometimes an outer envelope.', tags: ['viruses', 'structure'] },
  { topicId: 30007, front: 'Compare the lytic and lysogenic cycles of viral replication.', back: 'Lytic: Rapid replication, host cell lysis, new virions released. Lysogenic: Viral genome integrates into host genome (provirus/prophage), replicates with host, can enter lytic cycle later.', tags: ['viruses', 'replication cycles'] },
  { topicId: 30007, front: 'What is a retrovirus, and what enzyme is characteristic of them?', back: 'RNA viruses that use reverse transcriptase to synthesize DNA from their RNA genome, which then integrates into the host genome (e.g., HIV).', tags: ['viruses', 'retrovirus'] },
  { topicId: 30007, front: 'What are bacteriophages?', back: 'Viruses that specifically infect bacteria.', tags: ['viruses', 'bacteriophages'] },

  // ── Topic 30008: Cell Division & Differentiation ──
  { topicId: 30008, front: 'What are the four phases of the eukaryotic cell cycle?', back: 'G1, S, G2, and M phases.', tags: ['cell division', 'cell cycle'] },
  { topicId: 30008, front: 'Which cell cycle checkpoint ensures all chromosomes are properly attached to spindle fibers before anaphase?', back: 'Spindle assembly checkpoint.', tags: ['cell division', 'checkpoints'] },
  { topicId: 30008, front: 'What is the primary function of cyclins in cell cycle regulation?', back: 'To activate cyclin-dependent kinases (CDKs).', tags: ['cell division', 'cyclins'] },
  { topicId: 30008, front: 'During which stage of mitosis do sister chromatids separate and move to opposite poles?', back: 'Anaphase.', tags: ['cell division', 'mitosis'] },
  { topicId: 30008, front: 'What is the main difference in the outcome of mitosis versus meiosis?', back: 'Mitosis produces two genetically identical diploid cells; meiosis produces four genetically distinct haploid cells.', tags: ['cell division', 'mitosis vs meiosis'] },
  { topicId: 30008, front: 'What is the significance of crossing over during meiosis?', back: 'It increases genetic diversity by exchanging genetic material between homologous chromosomes.', tags: ['cell division', 'meiosis'] },
  { topicId: 30008, front: 'Define a totipotent stem cell.', back: 'A cell capable of differentiating into any cell type, including placental cells (e.g., a zygote).', tags: ['differentiation', 'stem cells'] },
  { topicId: 30008, front: 'What is apoptosis?', back: 'Programmed cell death — a controlled process for eliminating unwanted or damaged cells.', tags: ['cell division', 'apoptosis'] },
  { topicId: 30008, front: 'How does cancer relate to cell cycle regulation?', back: 'Cancer often results from a failure in cell cycle regulation, leading to uncontrolled cell proliferation and division.', tags: ['cell division', 'cancer'] },
];

// ─── QUIZ QUESTIONS ────────────────────────────────────────────────────────
const quizQuestions = [
  // ── Topic 30001: Proteins & Amino Acids ──
  { topicId: 30001, question: 'Which of the following amino acids has a net negative charge at a physiological pH of 7.4?', optionA: 'Arginine', optionB: 'Aspartic Acid', optionC: 'Alanine', optionD: 'Asparagine', correctOption: 'B', explanation: 'At pH 7.4, the carboxylic acid in the side chain of Aspartic Acid (pKa ~3.9) is deprotonated, giving it a negative charge. Arginine is basic, Alanine is nonpolar, and Asparagine is polar uncharged.', difficulty: 'medium' },
  { topicId: 30001, question: 'A mutation in a protein replaces a Leucine residue with a Serine residue. This change would most likely result in:', optionA: 'A disulfide bond forming.', optionB: 'The new residue being located in the hydrophobic core of the protein.', optionC: 'A disruption of the protein\'s tertiary structure due to changes in hydrophobicity.', optionD: 'No significant change, as both are similar in size.', correctOption: 'C', explanation: 'Leucine is hydrophobic (found in protein core); Serine is polar and hydrophilic. Replacing a hydrophobic residue with a hydrophilic one in the core would disrupt the hydrophobic interactions stabilizing tertiary structure.', difficulty: 'medium' },
  { topicId: 30001, question: 'The formation of a peptide bond between two amino acids is a(n) _______ reaction.', optionA: 'Hydrolysis', optionB: 'Dehydration (or Condensation)', optionC: 'Oxidation', optionD: 'Isomerization', correctOption: 'B', explanation: 'A peptide bond is formed between the carboxyl group of one amino acid and the amino group of another, with the release of one molecule of water — a dehydration/condensation reaction.', difficulty: 'easy' },
  { topicId: 30001, question: 'The α-helix and β-pleated sheet are examples of what level of protein structure?', optionA: 'Primary', optionB: 'Secondary', optionC: 'Tertiary', optionD: 'Quaternary', correctOption: 'B', explanation: 'Secondary structure refers to the local folding of the polypeptide backbone, stabilized by hydrogen bonds. The α-helix and β-sheet are the most common secondary structural elements.', difficulty: 'easy' },
  { topicId: 30001, question: 'An enzyme is treated with a compound that binds to an allosteric site, preventing the substrate from binding. What type of inhibition is this?', optionA: 'Competitive', optionB: 'Noncompetitive', optionC: 'Uncompetitive', optionD: 'Irreversible', correctOption: 'B', explanation: 'Noncompetitive inhibitors bind to an allosteric site, not the active site. This changes the enzyme\'s shape, reducing catalytic efficiency (lower Vmax).', difficulty: 'medium' },
  { topicId: 30001, question: 'In the presence of an uncompetitive inhibitor, what changes would be observed in the kinetic parameters of an enzyme?', optionA: 'Km increases, Vmax is unchanged.', optionB: 'Km decreases, Vmax decreases.', optionC: 'Km is unchanged, Vmax decreases.', optionD: 'Km increases, Vmax decreases.', correctOption: 'B', explanation: 'An uncompetitive inhibitor binds only to the enzyme-substrate complex, effectively locking the substrate in place. This increases the apparent affinity (lower Km) but prevents the reaction from proceeding, thus lowering Vmax.', difficulty: 'hard' },

  // ── Topic 30017: CARS ──
  { topicId: 30017, question: 'The correct answer to a CARS question is one that:', optionA: 'Seems plausible based on general knowledge.', optionB: 'Is directly and explicitly stated in the passage.', optionC: 'Is best supported by evidence found within the passage.', optionD: 'Reflects the most complex or academic-sounding option.', correctOption: 'C', explanation: 'While some answers may be explicitly stated (detail questions), many require inference. The key is that the correct answer will always have the strongest support from the text itself.', difficulty: 'medium' },
  { topicId: 30017, question: 'A student who struggles with CARS passages on unfamiliar topics like philosophy should focus on:', optionA: 'Studying basic philosophical concepts to gain background knowledge.', optionB: 'Improving their ability to identify argument structure (thesis, evidence, conclusion) regardless of the topic.', optionC: 'Reading the questions first to know what specific details to look for.', optionD: 'Skipping the passage and trying to answer based on the questions alone.', correctOption: 'B', explanation: 'CARS is a skills-based section. Success comes from applying a consistent analytical strategy to any text, not from having prior knowledge of the subject matter.', difficulty: 'easy' },
  { topicId: 30017, question: 'When reviewing a CARS practice test, the most productive step is to:', optionA: 'Count the number of questions missed and recalculate your score.', optionB: 'Focus only on the questions you got wrong and read the correct explanation.', optionC: 'Analyze both right and wrong answers to understand the underlying logic and identify patterns in your errors.', optionD: 'Reread the passages you found most difficult.', correctOption: 'C', explanation: 'A thorough review involves understanding why the right answer is right and why the wrong answers are wrong. This helps identify recurring traps and correct your reasoning process.', difficulty: 'medium' },

  // ── Topic 30002: DNA Replication & Transcription ──
  { topicId: 30002, question: 'A researcher observes that during DNA replication, the removal of RNA primers and their replacement with DNA nucleotides is impaired. Which enzyme is most likely deficient?', optionA: 'DNA ligase', optionB: 'DNA polymerase III', optionC: 'DNA primase', optionD: 'DNA polymerase I', correctOption: 'D', explanation: 'In prokaryotes, DNA polymerase I removes RNA primers (5\' to 3\' exonuclease activity) and replaces them with DNA nucleotides (5\' to 3\' polymerase activity).', difficulty: 'hard' },
  { topicId: 30002, question: 'A mutation prevents the addition of a poly-A tail to mRNA transcripts. Which is the most likely consequence?', optionA: 'Impaired binding of RNA polymerase to the promoter region.', optionB: 'Premature degradation of the mRNA transcript in the cytoplasm.', optionC: 'Inability to remove introns from the pre-mRNA molecule.', optionD: 'Incorrect amino acid sequence during protein synthesis.', correctOption: 'B', explanation: 'The poly-A tail protects the mRNA from enzymatic degradation in the cytoplasm and facilitates its export from the nucleus. Without it, the mRNA would be rapidly degraded.', difficulty: 'medium' },
  { topicId: 30002, question: 'During eukaryotic gene expression, a toxin inhibits the formation of phosphodiester bonds. Which process would be most severely affected?', optionA: 'The unwinding of the DNA double helix by helicase.', optionB: 'The synthesis of RNA primers by primase.', optionC: 'The joining of Okazaki fragments on the lagging strand.', optionD: 'The addition of nucleotides to the leading strand.', correctOption: 'C', explanation: 'DNA ligase forms phosphodiester bonds to join nicks between Okazaki fragments. If phosphodiester bond formation is inhibited, these fragments would remain unjoined.', difficulty: 'hard' },

  // ── Topic 30003: Cell Structure & Organelles ──
  { topicId: 30003, question: 'A cell is highly active in synthesizing and secreting proteins such as digestive enzymes. Which organelle would be most abundant and well-developed?', optionA: 'Smooth Endoplasmic Reticulum', optionB: 'Lysosomes', optionC: 'Rough Endoplasmic Reticulum', optionD: 'Peroxisomes', correctOption: 'C', explanation: 'The RER is responsible for synthesis, folding, modification, and transport of proteins destined for secretion. Cells highly active in secreting proteins would have an extensive RER.', difficulty: 'easy' },
  { topicId: 30003, question: 'A mutation impairs the cell\'s ability to generate ATP efficiently through aerobic respiration. Which cellular structure is most likely affected?', optionA: 'Nucleolus', optionB: 'Golgi apparatus', optionC: 'Mitochondria', optionD: 'Cytoskeleton', correctOption: 'C', explanation: 'Mitochondria are the "powerhouses" of the cell and the primary sites of aerobic respiration and ATP production.', difficulty: 'easy' },
  { topicId: 30003, question: 'Which type of cell junction is primarily responsible for preventing leakage of extracellular fluid across a layer of epithelial cells?', optionA: 'Gap junction', optionB: 'Desmosome', optionC: 'Plasmodesmata', optionD: 'Tight junction', correctOption: 'D', explanation: 'Tight junctions form a seal between adjacent cells, preventing the passage of fluids and solutes between them — crucial in epithelial layers lining the digestive tract.', difficulty: 'easy' },

  // ── Topic 30004: Nervous & Endocrine Systems ──
  { topicId: 30004, question: 'A patient presents with increased heart rate, dilated pupils, and inhibited digestion. Which division of the nervous system is primarily responsible?', optionA: 'Somatic nervous system', optionB: 'Parasympathetic nervous system', optionC: 'Central nervous system', optionD: 'Sympathetic nervous system', correctOption: 'D', explanation: 'The sympathetic nervous system is responsible for the "fight-or-flight" response, which includes increased heart rate, dilation of pupils, and inhibition of digestion.', difficulty: 'easy' },
  { topicId: 30004, question: 'A hormone is lipid-soluble, has slow but long-lasting effects, and increases protein synthesis. What is the most likely mechanism of action?', optionA: 'Binding to a cell surface receptor and activating a G protein cascade.', optionB: 'Diffusing across the cell membrane and binding to an intracellular receptor.', optionC: 'Stimulating the release of a second messenger like cAMP.', optionD: 'Directly altering the permeability of ion channels on the cell membrane.', correctOption: 'B', explanation: 'Steroid hormones are lipid-soluble, diffuse across the cell membrane, bind to intracellular receptors, and modulate gene expression — leading to slow but long-lasting protein synthesis changes.', difficulty: 'medium' },
  { topicId: 30004, question: 'During the repolarization phase of an action potential, which ion movement is primarily responsible for restoring the negative membrane potential?', optionA: 'Influx of sodium ions (Na⁺)', optionB: 'Efflux of potassium ions (K⁺)', optionC: 'Influx of calcium ions (Ca²⁺)', optionD: 'Efflux of chloride ions (Cl⁻)', correctOption: 'B', explanation: 'Repolarization is driven by the efflux of K⁺ through voltage-gated potassium channels. This outward movement of positive charge restores the negative resting membrane potential.', difficulty: 'medium' },

  // ── Topic 30005: Circulatory & Respiratory ──
  { topicId: 30005, question: 'A patient presents with metabolic acidosis. Which compensatory response would be expected from the respiratory system?', optionA: 'Decreased respiratory rate to retain CO₂', optionB: 'Increased respiratory rate to expel CO₂', optionC: 'Increased tidal volume with no change in respiratory rate', optionD: 'Decreased tidal volume with an increased respiratory rate', correctOption: 'B', explanation: 'To reduce acidity (increase pH), the body increases respiratory rate to expel CO₂, shifting the equilibrium CO₂ + H₂O ⇌ H₂CO₃ ⇌ H⁺ + HCO₃⁻ to the left, consuming H⁺ ions.', difficulty: 'medium' },
  { topicId: 30005, question: 'A mountaineer ascends to high altitude where O₂ partial pressure is low. Which change facilitates oxygen delivery to tissues?', optionA: 'A left shift, indicating increased hemoglobin affinity for oxygen', optionB: 'A right shift, indicating decreased hemoglobin affinity for oxygen', optionC: 'No significant change, as hemoglobin saturation remains constant', optionD: 'A flattening of the curve, indicating reduced cooperative binding', correctOption: 'B', explanation: 'At high altitudes, increased 2,3-BPG production causes a right shift in the oxyhemoglobin dissociation curve, decreasing hemoglobin\'s affinity for O₂ and releasing more O₂ to tissues.', difficulty: 'hard' },
  { topicId: 30005, question: 'During strenuous exercise, lactic acid decreases blood pH. Which best describes the immediate effect on oxygen transport?', optionA: 'Hemoglobin\'s affinity for oxygen increases, leading to less oxygen release; respiratory rate decreases.', optionB: 'Hemoglobin\'s affinity for oxygen decreases, leading to more oxygen release; respiratory rate increases.', optionC: 'Hemoglobin\'s affinity for oxygen remains unchanged; the kidneys immediately excrete excess acid.', optionD: 'Hemoglobin\'s affinity for oxygen increases, leading to more oxygen release; heart rate decreases.', correctOption: 'B', explanation: 'Decreased pH causes the Bohr effect — a right shift in the oxyhemoglobin dissociation curve, decreasing hemoglobin affinity for O₂ and releasing more O₂ to active tissues. Respiratory rate also increases to expel CO₂.', difficulty: 'hard' },

  // ── Topic 30006: Genetics & Heredity ──
  { topicId: 30006, question: 'A true-breeding tall pea plant (TT) is crossed with a true-breeding short pea plant (tt). If two F1 plants are crossed, what is the probability that an F2 plant will be short?', optionA: '0%', optionB: '25%', optionC: '50%', optionD: '75%', correctOption: 'B', explanation: 'F1 offspring are all Tt (tall). A Tt × Tt cross yields 1 TT : 2 Tt : 1 tt. Therefore, 25% of F2 will be homozygous recessive (tt) — short.', difficulty: 'easy' },
  { topicId: 30006, question: 'Blue scales (B) are codominant with yellow scales (Y), producing blue-and-yellow patches (BY). If a BY fish is crossed with a BB fish, what is the expected phenotypic ratio?', optionA: '1 Blue : 1 Blue and Yellow', optionB: '1 Blue : 1 Yellow', optionC: '1 Blue and Yellow : 1 Yellow', optionD: 'All Blue and Yellow', correctOption: 'A', explanation: 'BY × BB yields 50% BB (blue) and 50% BY (blue and yellow patches). Therefore, the phenotypic ratio is 1 Blue : 1 Blue and Yellow.', difficulty: 'medium' },
  { topicId: 30006, question: 'Which event contributes to genetic variation during meiosis but NOT during mitosis?', optionA: 'Sister chromatids separate', optionB: 'DNA replication', optionC: 'Crossing over', optionD: 'Alignment of chromosomes at the metaphase plate', correctOption: 'C', explanation: 'Crossing over (exchange of genetic material between homologous chromosomes during prophase I) is unique to meiosis and significantly increases genetic variation in gametes.', difficulty: 'medium' },

  // ── Topic 30007: Prokaryotes & Viruses ──
  { topicId: 30007, question: 'Electron microscopy reveals a thin peptidoglycan layer between an inner plasma membrane and an outer membrane containing LPS. Which statement is most likely true?', optionA: 'It will stain purple with Gram stain.', optionB: 'It is likely susceptible to antibiotics that target peptidoglycan synthesis, such as penicillin.', optionC: 'It possesses a cell wall structure characteristic of Gram-negative bacteria.', optionD: 'It lacks plasmids, which are typically found only in Gram-positive bacteria.', correctOption: 'C', explanation: 'A thin peptidoglycan layer between inner and outer membranes with LPS is the defining characteristic of Gram-negative bacteria. They stain pink/red (not purple) with Gram stain.', difficulty: 'medium' },
  { topicId: 30007, question: 'A bacterial culture initially shows no significant increase in cell number while bacteria adapt and synthesize enzymes. This is followed by rapid population growth. Which phases are described?', optionA: 'Log phase, Lag phase', optionB: 'Lag phase, Log phase', optionC: 'Stationary phase, Death phase', optionD: 'Death phase, Stationary phase', correctOption: 'B', explanation: 'The period of adaptation with no significant growth is the lag phase. The subsequent rapid increase in population is the log (exponential) phase.', difficulty: 'easy' },
  { topicId: 30007, question: 'A novel virus has a single-stranded RNA genome and carries an enzyme that synthesizes DNA from an RNA template. This DNA then integrates into the host genome. This virus is best classified as a:', optionA: 'Bacteriophage', optionB: 'DNA virus', optionC: 'Retrovirus', optionD: 'Lytic virus', correctOption: 'C', explanation: 'Single-stranded RNA genome + reverse transcriptase + integration into host genome are the defining features of a retrovirus (e.g., HIV).', difficulty: 'medium' },

  // ── Topic 30008: Cell Division & Differentiation ──
  { topicId: 30008, question: 'A researcher observes a cell where homologous chromosomes are separating and genetic recombination has occurred. This cell is most likely in which stage?', optionA: 'Mitotic Anaphase', optionB: 'Meiotic Anaphase I', optionC: 'Meiotic Anaphase II', optionD: 'Mitotic Telophase', correctOption: 'B', explanation: 'Homologous chromosomes separate during Anaphase I of meiosis. Genetic recombination (crossing over) occurs during Prophase I, and its effects are evident in the subsequent separation.', difficulty: 'medium' },
  { topicId: 30008, question: 'A drug specifically inhibits the activity of G2/M cyclins. What would be the most immediate consequence in rapidly dividing cancer cells?', optionA: 'Cells would arrest in the G1 phase, unable to enter S phase.', optionB: 'DNA replication would be inhibited, preventing chromosome duplication.', optionC: 'Cells would fail to enter mitosis and remain in the G2 phase.', optionD: 'The spindle assembly checkpoint would be bypassed, leading to aneuploidy.', correctOption: 'C', explanation: 'G2/M cyclins activate CDKs that drive entry into mitosis. If inhibited, the cell cannot transition from G2 to M phase, arresting at the G2/M checkpoint.', difficulty: 'hard' },
  { topicId: 30008, question: 'Which statement best describes the difference in potency between an embryonic stem cell and a hematopoietic stem cell?', optionA: 'Embryonic stem cells are multipotent, while hematopoietic stem cells are totipotent.', optionB: 'Embryonic stem cells are pluripotent (all three germ layers), whereas hematopoietic stem cells are multipotent (blood cell lineages only).', optionC: 'Both are pluripotent, but embryonic stem cells have a longer lifespan in culture.', optionD: 'Hematopoietic stem cells can differentiate into any cell type, while embryonic stem cells are limited to ectodermal derivatives.', correctOption: 'B', explanation: 'Embryonic stem cells are pluripotent (can form any cell type from the three germ layers). Hematopoietic stem cells are multipotent (restricted to blood cell lineages).', difficulty: 'medium' },
];

// ─── Insert flashcards ─────────────────────────────────────────────────────
console.log(`Inserting ${flashcards.length} flashcards...`);
for (let i = 0; i < flashcards.length; i++) {
  const fc = flashcards[i];
  await conn.execute(
    'INSERT INTO flashcards (topicId, front, back, hint, tags, sortOrder) VALUES (?, ?, ?, NULL, ?, ?)',
    [fc.topicId, fc.front, fc.back, JSON.stringify(fc.tags || []), i]
  );
}
console.log(`✓ Inserted ${flashcards.length} flashcards`);

// ─── Insert quiz questions ─────────────────────────────────────────────────
console.log(`Inserting ${quizQuestions.length} quiz questions...`);
for (let i = 0; i < quizQuestions.length; i++) {
  const q = quizQuestions[i];
  await conn.execute(
    'INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty, sortOrder) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [q.topicId, q.question, q.optionA, q.optionB, q.optionC, q.optionD, q.correctOption, q.explanation, q.difficulty, i]
  );
}
console.log(`✓ Inserted ${quizQuestions.length} quiz questions`);

await conn.end();
console.log('\n✅ All content seeded successfully!');
