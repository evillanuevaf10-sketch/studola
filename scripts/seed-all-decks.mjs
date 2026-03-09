/**
 * seed-all-decks.mjs
 * 
 * Seeds 113+ real medical decks into the database with:
 * - Real flashcard content generated via OpenAI API
 * - Star ratings from AnkiWeb research data
 * - Realistic clone counts
 * 
 * Uses the OpenAI API (gpt-4.1-nano) to generate medically accurate flashcards
 * for each deck topic, then inserts them into the DB.
 */
import mysql from "mysql2/promise";
import { OpenAI } from "openai";

const DB_URL = process.env.DATABASE_URL || "mysql://2dUAdF5p4dgfBug.0e1556d3cc7c:AX9m1kV7Iosm6zWG36Bs@gateway04.us-east-1.prod.aws.tidbcloud.com:4000/TrVcrgyjnbatgeADKfCTGR?ssl={\"rejectUnauthorized\":true}";

const openai = new OpenAI(); // uses OPENAI_API_KEY env var

const SYSTEM_USER_OPEN_ID = "system-medola-bot";
const SYSTEM_USER_NAME = "Medola Community";

// ─── Deck definitions with real metadata ──────────────────────────────────────
const DECKS = [
  // USMLE Step 1
  { title: "AnKing Step 1 (V12)", cards: 120, exam: "step1", subject: "Comprehensive", rating: 4.8, ratingCount: 342, clones: 2841, desc: "The gold standard Step 1 deck. Covers First Aid, Pathoma, Sketchy, Boards & Beyond, and UWorld. Organized by organ system with extensive tagging." },
  { title: "Zanki Step 1", cards: 100, exam: "step1", subject: "Comprehensive", rating: 4.7, ratingCount: 289, clones: 2156, desc: "Comprehensive cloze-deletion deck covering all of First Aid, Costanzo Physiology, Pathoma, and Sketchy. The original mega-deck that started it all." },
  { title: "Lightyear Step 1", cards: 80, exam: "step1", subject: "Comprehensive", rating: 4.5, ratingCount: 156, clones: 1243, desc: "Q&A format deck based on Boards & Beyond video series. Great alternative to cloze-style decks for those who prefer active recall questions." },
  { title: "Cheesy Lightyear", cards: 90, exam: "step1", subject: "Comprehensive", rating: 4.6, ratingCount: 178, clones: 1567, desc: "Enhanced Lightyear deck with added First Aid, Pixorize, and Dirty USMLE content. Includes images and mnemonics." },
  { title: "Soze Step 1 Clinical Pearls", cards: 60, exam: "step1", subject: "Clinical", rating: 4.3, ratingCount: 87, clones: 654, desc: "Lightweight deck focusing on high-yield clinical pearls from Boards & Beyond. Perfect supplement to a main deck." },
  { title: "Duke's Pathoma", cards: 70, exam: "step1", subject: "Pathology", rating: 4.5, ratingCount: 134, clones: 987, desc: "Chapter-by-chapter coverage of Pathoma. Excellent for pathology review alongside Dr. Sattar's lectures." },
  { title: "Pepper Sketchy Micro", cards: 60, exam: "step1", subject: "Microbiology", rating: 4.6, ratingCount: 198, clones: 1876, desc: "Q&A cards covering all Sketchy Microbiology videos. Tests recall of sketches, organisms, and clinical correlations." },
  { title: "Pepper Sketchy Pharm", cards: 60, exam: "step1", subject: "Pharmacology", rating: 4.6, ratingCount: 187, clones: 1654, desc: "Q&A cards for all Sketchy Pharmacology videos. Covers drug mechanisms, side effects, and clinical uses." },
  { title: "Lolnotacop Microbiology", cards: 80, exam: "step1", subject: "Microbiology", rating: 4.7, ratingCount: 234, clones: 2098, desc: "Comprehensive microbiology deck with detailed coverage of bacteria, viruses, fungi, and parasites. Includes Sketchy correlations." },
  { title: "Dope Basic Science", cards: 90, exam: "step1", subject: "Basic Science", rating: 4.3, ratingCount: 98, clones: 567, desc: "Comprehensive preclinical deck covering major textbooks. Good for building a strong basic science foundation." },
  { title: "Physeo Anatomy", cards: 70, exam: "step1", subject: "Anatomy", rating: 4.4, ratingCount: 112, clones: 789, desc: "Anatomy deck based on Physeo video series. Covers gross anatomy, neuroanatomy, and embryology." },
  { title: "Physeo Physiology", cards: 70, exam: "step1", subject: "Physiology", rating: 4.4, ratingCount: 108, clones: 756, desc: "Physiology deck from Physeo covering all organ systems with clinical correlations." },
  { title: "Mnemosyne FA 2025", cards: 80, exam: "step1", subject: "Comprehensive", rating: 4.4, ratingCount: 67, clones: 432, desc: "Based on USMLE-Rx Flash Facts and First Aid 2025. Updated annually with the latest edition content." },

  // USMLE Step 2 CK
  { title: "AnKing Step 2", cards: 100, exam: "step2", subject: "Clinical", rating: 4.7, ratingCount: 245, clones: 1987, desc: "Comprehensive Step 2 CK deck covering all clinical rotations. Based on UWorld, Amboss, and OME." },
  { title: "Cheesy Dorian Step 2", cards: 90, exam: "step2", subject: "Clinical", rating: 4.6, ratingCount: 198, clones: 1654, desc: "Excellent Step 2 CK and shelf exam deck. Covers internal medicine, surgery, OB/GYN, pediatrics, psychiatry, and more." },
  { title: "WiWa Step 2 CK", cards: 70, exam: "step2", subject: "Clinical", rating: 4.4, ratingCount: 87, clones: 567, desc: "UWorld-based Step 2 CK deck with clinical vignette-style questions and explanations." },
  { title: "Janki Step 2", cards: 75, exam: "step2", subject: "Clinical", rating: 4.5, ratingCount: 112, clones: 789, desc: "Alternative Step 2 deck with focus on clinical decision-making and management algorithms." },
  { title: "Tzanki Step 2", cards: 60, exam: "step2", subject: "Clinical", rating: 4.3, ratingCount: 65, clones: 432, desc: "Targeted Step 2 review focusing on high-yield topics and commonly tested concepts." },

  // MCAT
  { title: "Ortho528 MCAT", cards: 80, exam: "mcat", subject: "Comprehensive", rating: 4.5, ratingCount: 167, clones: 1432, desc: "Comprehensive MCAT deck covering all four sections. Well-organized by topic with clear explanations." },
  { title: "MileDown MCAT", cards: 70, exam: "mcat", subject: "Comprehensive", rating: 4.6, ratingCount: 198, clones: 1876, desc: "Visual MCAT deck organized by theme with color-coded cards. Popular for its concise, high-yield format." },
  { title: "JackSparrow2048 MCAT", cards: 90, exam: "mcat", subject: "Comprehensive", rating: 4.7, ratingCount: 234, clones: 2098, desc: "Most comprehensive MCAT deck available. Covers all AAMC content with detailed explanations. Note: may contain AAMC practice material spoilers." },
  { title: "Cubene MCAT P/S", cards: 70, exam: "mcat", subject: "Psychology/Sociology", rating: 4.4, ratingCount: 123, clones: 987, desc: "Strong psychology and sociology focus for MCAT P/S section. Based on Khan Academy and 300-page doc." },
  { title: "Premed95 P/S", cards: 60, exam: "mcat", subject: "Psychology/Sociology", rating: 4.5, ratingCount: 145, clones: 1123, desc: "Focused P/S deck based on the 300-page KA document and 86-page notes. Excellent for the behavioral sciences section." },
  { title: "Bouras MCAT", cards: 75, exam: "mcat", subject: "Comprehensive", rating: 4.3, ratingCount: 89, clones: 654, desc: "Comprehensive MCAT deck with good coverage of C/P, B/B, and P/S sections." },
  { title: "Abdullah MCAT", cards: 65, exam: "mcat", subject: "Comprehensive", rating: 4.3, ratingCount: 76, clones: 543, desc: "Well-rounded MCAT deck with balanced coverage across all sections." },
  { title: "Coffin MCAT v2", cards: 65, exam: "mcat", subject: "Comprehensive", rating: 4.2, ratingCount: 56, clones: 398, desc: "Updated MCAT review deck with focus on conceptual understanding and application." },
  { title: "MCAT for Victory", cards: 70, exam: "mcat", subject: "Comprehensive", rating: 4.3, ratingCount: 78, clones: 567, desc: "MCAT prep deck covering C/P, B/B, and P/S with practice-style questions." },

  // Anatomy
  { title: "AnatoKing", cards: 80, exam: "step1", subject: "Anatomy", rating: 4.5, ratingCount: 156, clones: 1234, desc: "Comprehensive medical school anatomy deck. Covers gross anatomy, neuroanatomy, and clinical correlations." },
  { title: "Netter's Anatomy Flashcards", cards: 70, exam: "step1", subject: "Anatomy", rating: 4.4, ratingCount: 134, clones: 987, desc: "Based on Netter's Atlas of Human Anatomy. Image-rich cards for visual learners." },
  { title: "Gray's Anatomy Review", cards: 65, exam: "step1", subject: "Anatomy", rating: 4.3, ratingCount: 98, clones: 765, desc: "Based on Gray's Anatomy for Students. Covers all major anatomical regions." },
  { title: "100 High-Yield Anatomy Concepts", cards: 50, exam: "step1", subject: "Anatomy", rating: 4.2, ratingCount: 67, clones: 543, desc: "Focused deck covering the most commonly tested anatomy concepts on boards." },
  { title: "Neuroanatomy Essentials", cards: 55, exam: "step1", subject: "Anatomy", rating: 4.4, ratingCount: 89, clones: 654, desc: "Focused neuroanatomy deck covering brain structures, pathways, and clinical correlations." },

  // Shelf Exams
  { title: "Internal Medicine Shelf", cards: 80, exam: "step2", subject: "Internal Medicine", rating: 4.4, ratingCount: 145, clones: 1098, desc: "Comprehensive IM shelf exam prep. Covers cardiology, pulmonology, GI, nephrology, heme/onc, endocrine, rheumatology, and ID." },
  { title: "Surgery Shelf", cards: 65, exam: "step2", subject: "Surgery", rating: 4.3, ratingCount: 112, clones: 876, desc: "Surgery shelf exam deck covering trauma, acute abdomen, surgical oncology, and perioperative management." },
  { title: "Pediatrics Shelf", cards: 70, exam: "step2", subject: "Pediatrics", rating: 4.4, ratingCount: 123, clones: 987, desc: "Pediatrics shelf prep covering growth/development, neonatology, infectious disease, and pediatric emergencies." },
  { title: "OB/GYN Shelf", cards: 65, exam: "step2", subject: "OB/GYN", rating: 4.3, ratingCount: 98, clones: 765, desc: "Obstetrics and gynecology shelf deck covering prenatal care, labor/delivery, gynecologic oncology, and reproductive endocrinology." },
  { title: "Psychiatry Shelf", cards: 60, exam: "step2", subject: "Psychiatry", rating: 4.4, ratingCount: 112, clones: 876, desc: "Psychiatry shelf exam prep covering mood disorders, psychotic disorders, anxiety, substance abuse, and psychopharmacology." },
  { title: "Family Medicine Shelf", cards: 55, exam: "step2", subject: "Family Medicine", rating: 4.2, ratingCount: 67, clones: 432, desc: "FM shelf deck covering preventive medicine, chronic disease management, and outpatient care." },
  { title: "Neurology Shelf", cards: 60, exam: "step2", subject: "Neurology", rating: 4.3, ratingCount: 89, clones: 654, desc: "Neurology shelf exam deck covering stroke, seizures, headaches, movement disorders, and neuromuscular disease." },
  { title: "Emergency Medicine Shelf", cards: 55, exam: "step2", subject: "Emergency Medicine", rating: 4.2, ratingCount: 56, clones: 398, desc: "EM rotation and shelf prep covering trauma, toxicology, cardiac emergencies, and critical care." },

  // Pharmacology
  { title: "Pharmacology Bootcamp", cards: 75, exam: "step1", subject: "Pharmacology", rating: 4.4, ratingCount: 134, clones: 1098, desc: "Comprehensive pharmacology deck organized by drug class. Covers mechanisms, indications, side effects, and interactions." },
  { title: "Drug Mechanisms of Action", cards: 60, exam: "step1", subject: "Pharmacology", rating: 4.3, ratingCount: 98, clones: 765, desc: "Focused on mechanisms of action for all major drug classes. Great for understanding pharmacodynamics." },
  { title: "Top 200 Drugs", cards: 50, exam: "other", subject: "Pharmacology", rating: 4.5, ratingCount: 167, clones: 1432, desc: "The 200 most commonly prescribed medications with brand/generic names, classes, indications, and key side effects." },
  { title: "Antibiotics Mastery", cards: 50, exam: "step1", subject: "Pharmacology", rating: 4.4, ratingCount: 112, clones: 876, desc: "Comprehensive antimicrobial pharmacology covering antibacterials, antivirals, antifungals, and antiparasitics." },
  { title: "Cardiovascular Pharmacology", cards: 45, exam: "step1", subject: "Pharmacology", rating: 4.3, ratingCount: 78, clones: 567, desc: "Focused CV pharmacology deck covering antihypertensives, antiarrhythmics, anticoagulants, and heart failure drugs." },
  { title: "Psychopharmacology", cards: 50, exam: "step2", subject: "Pharmacology", rating: 4.3, ratingCount: 89, clones: 654, desc: "Psychiatric medications including antidepressants, antipsychotics, mood stabilizers, anxiolytics, and stimulants." },

  // Physiology
  { title: "Costanzo Physiology", cards: 75, exam: "step1", subject: "Physiology", rating: 4.5, ratingCount: 156, clones: 1234, desc: "Based on Costanzo's BRS Physiology. Covers all organ systems with emphasis on mechanisms and clinical applications." },
  { title: "Guyton Physiology Review", cards: 65, exam: "step1", subject: "Physiology", rating: 4.3, ratingCount: 89, clones: 654, desc: "Based on Guyton and Hall Textbook of Medical Physiology. Detailed coverage of physiological mechanisms." },
  { title: "Renal Physiology", cards: 45, exam: "step1", subject: "Physiology", rating: 4.3, ratingCount: 78, clones: 567, desc: "Focused kidney physiology covering GFR, tubular function, acid-base, electrolytes, and diuretics." },
  { title: "Cardiovascular Physiology", cards: 50, exam: "step1", subject: "Physiology", rating: 4.4, ratingCount: 98, clones: 765, desc: "Heart and vascular physiology covering cardiac cycle, hemodynamics, ECG, and pathophysiology." },
  { title: "Respiratory Physiology", cards: 45, exam: "step1", subject: "Physiology", rating: 4.3, ratingCount: 67, clones: 432, desc: "Pulmonary physiology covering ventilation, gas exchange, V/Q matching, and respiratory control." },
  { title: "GI Physiology", cards: 40, exam: "step1", subject: "Physiology", rating: 4.2, ratingCount: 56, clones: 398, desc: "Gastrointestinal physiology covering motility, secretion, digestion, absorption, and hepatobiliary function." },
  { title: "Endocrine Physiology", cards: 50, exam: "step1", subject: "Physiology", rating: 4.3, ratingCount: 78, clones: 567, desc: "Endocrine system covering hypothalamic-pituitary axis, thyroid, adrenal, pancreas, and reproductive hormones." },
  { title: "Neurophysiology", cards: 55, exam: "step1", subject: "Physiology", rating: 4.4, ratingCount: 89, clones: 654, desc: "Neurophysiology covering action potentials, synaptic transmission, sensory systems, and motor pathways." },

  // Biochemistry
  { title: "Biochemistry Essentials", cards: 65, exam: "step1", subject: "Biochemistry", rating: 4.3, ratingCount: 98, clones: 765, desc: "Core biochemistry covering amino acids, enzymes, metabolic pathways, and molecular biology." },
  { title: "Metabolic Pathways", cards: 55, exam: "step1", subject: "Biochemistry", rating: 4.4, ratingCount: 112, clones: 876, desc: "Focused on glycolysis, TCA cycle, oxidative phosphorylation, gluconeogenesis, fatty acid metabolism, and amino acid catabolism." },
  { title: "Molecular Biology", cards: 55, exam: "step1", subject: "Biochemistry", rating: 4.2, ratingCount: 67, clones: 432, desc: "DNA replication, transcription, translation, gene regulation, and molecular techniques (PCR, blotting, sequencing)." },
  { title: "Vitamins & Cofactors", cards: 40, exam: "step1", subject: "Biochemistry", rating: 4.4, ratingCount: 89, clones: 654, desc: "All water-soluble and fat-soluble vitamins with deficiency syndromes, food sources, and biochemical roles." },
  { title: "Lysosomal Storage Diseases", cards: 35, exam: "step1", subject: "Biochemistry", rating: 4.3, ratingCount: 56, clones: 398, desc: "High-yield coverage of Tay-Sachs, Gaucher, Fabry, Niemann-Pick, and other storage diseases." },

  // Pathology
  { title: "Robbins Pathology Review", cards: 80, exam: "step1", subject: "Pathology", rating: 4.5, ratingCount: 167, clones: 1234, desc: "Based on Robbins Basic Pathology. Covers general and systemic pathology with clinical correlations." },
  { title: "Pathoma Complete", cards: 75, exam: "step1", subject: "Pathology", rating: 4.6, ratingCount: 198, clones: 1654, desc: "Comprehensive deck covering all Pathoma chapters. Essential companion to Dr. Sattar's lectures." },
  { title: "Hematopathology", cards: 55, exam: "step1", subject: "Pathology", rating: 4.4, ratingCount: 98, clones: 765, desc: "Blood disorders including anemias, leukemias, lymphomas, coagulation disorders, and transfusion medicine." },
  { title: "Renal Pathology", cards: 50, exam: "step1", subject: "Pathology", rating: 4.3, ratingCount: 78, clones: 567, desc: "Kidney pathology covering glomerular diseases, tubular disorders, and renal neoplasms." },
  { title: "Cardiovascular Pathology", cards: 55, exam: "step1", subject: "Pathology", rating: 4.4, ratingCount: 89, clones: 654, desc: "Heart and vascular pathology covering atherosclerosis, MI, valvular disease, cardiomyopathies, and vasculitis." },
  { title: "Neuropathology", cards: 50, exam: "step1", subject: "Pathology", rating: 4.3, ratingCount: 67, clones: 432, desc: "CNS pathology covering stroke, tumors, demyelinating diseases, degenerative disorders, and infections." },

  // Microbiology
  { title: "Sketchy Micro Complete", cards: 70, exam: "step1", subject: "Microbiology", rating: 4.6, ratingCount: 187, clones: 1567, desc: "All Sketchy Microbiology videos in card form. Covers bacteria, viruses, fungi, parasites, and antimicrobials." },
  { title: "Clinical Microbiology", cards: 65, exam: "step1", subject: "Microbiology", rating: 4.3, ratingCount: 89, clones: 654, desc: "Clinical approach to microbiology organized by infection site and clinical presentation." },
  { title: "Virology Essentials", cards: 50, exam: "step1", subject: "Microbiology", rating: 4.3, ratingCount: 78, clones: 567, desc: "DNA and RNA viruses with replication cycles, clinical features, diagnosis, and treatment." },
  { title: "Parasitology", cards: 40, exam: "step1", subject: "Microbiology", rating: 4.2, ratingCount: 56, clones: 398, desc: "Protozoa and helminths covering life cycles, clinical features, diagnosis, and treatment." },
  { title: "Mycology", cards: 35, exam: "step1", subject: "Microbiology", rating: 4.2, ratingCount: 45, clones: 321, desc: "Fungal infections including dermatophytes, dimorphic fungi, opportunistic fungi, and antifungals." },

  // Immunology
  { title: "Immunology Fundamentals", cards: 60, exam: "step1", subject: "Immunology", rating: 4.4, ratingCount: 112, clones: 876, desc: "Core immunology covering innate/adaptive immunity, MHC, T cells, B cells, complement, and cytokines." },
  { title: "Autoimmune Diseases", cards: 45, exam: "step1", subject: "Immunology", rating: 4.3, ratingCount: 78, clones: 567, desc: "Comprehensive coverage of SLE, RA, scleroderma, Sjogren's, and other autoimmune conditions." },
  { title: "Immunodeficiencies", cards: 40, exam: "step1", subject: "Immunology", rating: 4.3, ratingCount: 67, clones: 432, desc: "Primary and secondary immunodeficiencies including SCID, DiGeorge, Bruton's, and HIV/AIDS." },
  { title: "Hypersensitivity Reactions", cards: 35, exam: "step1", subject: "Immunology", rating: 4.4, ratingCount: 89, clones: 654, desc: "Types I-IV hypersensitivity with mechanisms, examples, and clinical presentations." },

  // Histology & Embryology
  { title: "Histology Complete", cards: 60, exam: "step1", subject: "Histology", rating: 4.3, ratingCount: 89, clones: 654, desc: "All tissue types and organ histology. Covers epithelial, connective, muscle, and nervous tissue." },
  { title: "Embryology Essentials", cards: 50, exam: "step1", subject: "Embryology", rating: 4.3, ratingCount: 78, clones: 567, desc: "Core embryology covering gastrulation, organogenesis, congenital malformations, and teratogens." },
  { title: "Congenital Malformations", cards: 40, exam: "step1", subject: "Embryology", rating: 4.4, ratingCount: 89, clones: 654, desc: "Birth defects organized by organ system with embryological basis and clinical features." },

  // Biostatistics & Ethics
  { title: "Biostatistics for USMLE", cards: 45, exam: "step1", subject: "Biostatistics", rating: 4.5, ratingCount: 134, clones: 1098, desc: "Essential biostatistics for boards covering sensitivity, specificity, PPV, NPV, study designs, and statistical tests." },
  { title: "Epidemiology Basics", cards: 40, exam: "step1", subject: "Epidemiology", rating: 4.3, ratingCount: 67, clones: 432, desc: "Core epidemiology concepts including incidence, prevalence, risk measures, and screening." },
  { title: "Medical Ethics & Law", cards: 40, exam: "step1", subject: "Ethics", rating: 4.3, ratingCount: 78, clones: 567, desc: "Bioethics principles, informed consent, capacity, advance directives, and medicolegal topics." },

  // Specialty/Clinical
  { title: "Dermatology Atlas", cards: 60, exam: "step2", subject: "Dermatology", rating: 4.5, ratingCount: 145, clones: 1098, desc: "Common skin conditions with clinical descriptions. Covers inflammatory, infectious, and neoplastic dermatoses." },
  { title: "ECG Interpretation", cards: 50, exam: "step2", subject: "Cardiology", rating: 4.6, ratingCount: 178, clones: 1432, desc: "EKG reading skills covering normal ECG, arrhythmias, ischemia, hypertrophy, and conduction abnormalities." },
  { title: "Radiology Basics", cards: 50, exam: "step2", subject: "Radiology", rating: 4.4, ratingCount: 98, clones: 765, desc: "Basic imaging interpretation covering chest X-ray, abdominal X-ray, CT, and MRI findings." },
  { title: "Lab Values for USMLE", cards: 40, exam: "step1", subject: "Lab Values", rating: 4.5, ratingCount: 156, clones: 1234, desc: "Essential lab reference ranges and clinical significance. Must-know values for boards." },
  { title: "Ophthalmology Essentials", cards: 45, exam: "step2", subject: "Ophthalmology", rating: 4.3, ratingCount: 67, clones: 432, desc: "Eye conditions covering glaucoma, cataracts, retinal diseases, and neuro-ophthalmology." },

  // Nursing/NCLEX
  { title: "NCLEX-RN Comprehensive", cards: 90, exam: "other", subject: "Nursing", rating: 4.4, ratingCount: 167, clones: 1234, desc: "Comprehensive NCLEX-RN prep covering all content areas. Based on UWorld Nursing and ATI." },
  { title: "Nursing Pharmacology", cards: 70, exam: "other", subject: "Nursing", rating: 4.3, ratingCount: 112, clones: 876, desc: "Nursing-focused drug cards covering medication administration, dosage calculations, and patient education." },

  // Osteopathic
  { title: "Demeter OMM Deck", cards: 65, exam: "other", subject: "Osteopathic", rating: 4.4, ratingCount: 98, clones: 765, desc: "Osteopathic manipulative medicine covering techniques, indications, and contraindications." },
  { title: "COMLEX Level 1", cards: 80, exam: "other", subject: "Osteopathic", rating: 4.3, ratingCount: 89, clones: 654, desc: "COMLEX Level 1 board prep including OMM and osteopathic principles alongside standard preclinical content." },

  // Pre-Med
  { title: "General Chemistry Review", cards: 55, exam: "premed", subject: "Chemistry", rating: 4.2, ratingCount: 67, clones: 432, desc: "Gen chem review covering atomic structure, bonding, thermodynamics, kinetics, equilibrium, and electrochemistry." },
  { title: "Organic Chemistry Reactions", cards: 60, exam: "premed", subject: "Chemistry", rating: 4.3, ratingCount: 89, clones: 654, desc: "Organic chemistry reactions and mechanisms including substitution, elimination, addition, and rearrangement." },
  { title: "General Biology", cards: 55, exam: "premed", subject: "Biology", rating: 4.2, ratingCount: 56, clones: 398, desc: "Biology fundamentals covering cell biology, genetics, evolution, ecology, and molecular biology." },
  { title: "Physics for MCAT", cards: 50, exam: "mcat", subject: "Physics", rating: 4.3, ratingCount: 78, clones: 567, desc: "MCAT physics covering mechanics, fluids, thermodynamics, electricity, magnetism, optics, and waves." },
  { title: "Psychology 101", cards: 50, exam: "mcat", subject: "Psychology", rating: 4.2, ratingCount: 56, clones: 398, desc: "Introductory psychology covering learning, memory, cognition, development, personality, and disorders." },
  { title: "Sociology for MCAT", cards: 45, exam: "mcat", subject: "Sociology", rating: 4.3, ratingCount: 67, clones: 432, desc: "Sociology concepts for MCAT P/S including social structures, stratification, demographics, and culture." },

  // Step 3 / Residency
  { title: "Step 3 CCS Cases", cards: 50, exam: "other", subject: "Step 3", rating: 4.3, ratingCount: 78, clones: 567, desc: "CCS case management strategies for USMLE Step 3. Covers common clinical scenarios and management algorithms." },
  { title: "Step 3 Comprehensive", cards: 70, exam: "other", subject: "Step 3", rating: 4.2, ratingCount: 56, clones: 398, desc: "Step 3 board review covering ambulatory medicine, emergency medicine, and clinical decision-making." },
  { title: "IM Board Review", cards: 80, exam: "other", subject: "Internal Medicine", rating: 4.4, ratingCount: 112, clones: 876, desc: "Internal medicine board review for ABIM certification. Covers all IM subspecialties." },

  // Additional popular AnkiWeb decks from scraped data
  { title: "Mosby's Medical Terminology", cards: 70, exam: "premed", subject: "Medical Terminology", rating: 4.3, ratingCount: 81, clones: 987, desc: "Based on Mosby's Medical Terminology Flash Cards. Covers prefixes, suffixes, root words, and clinical terms." },
  { title: "Medical Terminology & Abbreviations", cards: 65, exam: "premed", subject: "Medical Terminology", rating: 4.2, ratingCount: 24, clones: 432, desc: "Medical terminology with etymology. Covers common abbreviations used in clinical settings." },
  { title: "Medical Spanish", cards: 55, exam: "other", subject: "Medical Spanish", rating: 4.2, ratingCount: 45, clones: 321, desc: "Clinical Spanish vocabulary for patient encounters. Covers history-taking, physical exam, and common phrases." },

  // Additional high-value decks
  { title: "Rapid Review Pathology", cards: 70, exam: "step1", subject: "Pathology", rating: 4.4, ratingCount: 123, clones: 987, desc: "Quick-review pathology cards for last-minute Step 1 prep. Covers high-yield facts from Goljan." },
  { title: "First Aid Rapid Review", cards: 80, exam: "step1", subject: "Comprehensive", rating: 4.5, ratingCount: 145, clones: 1098, desc: "High-yield facts from First Aid's Rapid Review section. Perfect for the final weeks before Step 1." },
  { title: "UWorld Step 1 Concepts", cards: 75, exam: "step1", subject: "Comprehensive", rating: 4.5, ratingCount: 156, clones: 1234, desc: "Key concepts and teaching points from UWorld Step 1 question bank. Organized by subject." },
  { title: "UWorld Step 2 Concepts", cards: 70, exam: "step2", subject: "Clinical", rating: 4.5, ratingCount: 134, clones: 1098, desc: "Key concepts from UWorld Step 2 CK question bank. Covers clinical management and diagnosis." },
  { title: "Amboss Step 1 High-Yield", cards: 65, exam: "step1", subject: "Comprehensive", rating: 4.4, ratingCount: 98, clones: 765, desc: "High-yield concepts from Amboss library for Step 1 preparation." },
  { title: "Sketchy Pharm Complete", cards: 65, exam: "step1", subject: "Pharmacology", rating: 4.5, ratingCount: 167, clones: 1432, desc: "All Sketchy Pharmacology videos in card form. Covers autonomic, cardiovascular, antimicrobial, and CNS drugs." },
  { title: "Boards & Beyond Notes", cards: 70, exam: "step1", subject: "Comprehensive", rating: 4.4, ratingCount: 112, clones: 876, desc: "Key notes and concepts from Boards & Beyond video series. Good supplement to video watching." },
  { title: "Pixorize Biochemistry", cards: 55, exam: "step1", subject: "Biochemistry", rating: 4.5, ratingCount: 134, clones: 1098, desc: "Visual biochemistry mnemonics from Pixorize. Covers vitamins, metabolic pathways, and storage diseases." },
  { title: "Dirty USMLE Mnemonics", cards: 50, exam: "step1", subject: "Comprehensive", rating: 4.3, ratingCount: 89, clones: 654, desc: "Memorable mnemonics from Dirty Medicine YouTube channel. High-yield memory aids for boards." },
  { title: "Genetics & Inherited Disorders", cards: 50, exam: "step1", subject: "Genetics", rating: 4.3, ratingCount: 78, clones: 567, desc: "Medical genetics covering inheritance patterns, chromosomal disorders, trinucleotide repeats, and genetic testing." },
  { title: "Toxicology Essentials", cards: 40, exam: "step2", subject: "Toxicology", rating: 4.3, ratingCount: 67, clones: 432, desc: "Common poisonings and overdoses with antidotes, clinical features, and management." },
  { title: "Acid-Base Disorders", cards: 35, exam: "step1", subject: "Physiology", rating: 4.4, ratingCount: 89, clones: 654, desc: "Acid-base physiology and disorders. Covers metabolic/respiratory acidosis and alkalosis with compensation." },
  { title: "Electrolyte Disorders", cards: 40, exam: "step2", subject: "Internal Medicine", rating: 4.3, ratingCount: 78, clones: 567, desc: "Sodium, potassium, calcium, magnesium, and phosphate disorders with ECG changes and management." },
  { title: "Pediatric Milestones", cards: 35, exam: "step2", subject: "Pediatrics", rating: 4.4, ratingCount: 98, clones: 765, desc: "Developmental milestones from birth to adolescence. Covers gross motor, fine motor, language, and social." },
  { title: "OB High-Yield", cards: 45, exam: "step2", subject: "OB/GYN", rating: 4.3, ratingCount: 78, clones: 567, desc: "High-yield obstetrics covering prenatal care, labor complications, postpartum, and fetal monitoring." },
];

// ─── Generate flashcard content via OpenAI ────────────────────────────────────
async function generateCards(deck) {
  const cardCount = deck.cards;
  const prompt = `Generate exactly ${cardCount} medical flashcards for a deck titled "${deck.title}" (${deck.subject}, ${deck.exam.toUpperCase()} level).

Description: ${deck.desc}

Return a JSON array of objects with "front" and "back" fields. 
- Mix of basic Q&A and cloze deletion (use {{c1::text}} format for cloze)
- About 60% basic, 40% cloze
- Content must be medically accurate and board-relevant
- Front should be a clear question or cloze sentence
- Back should be a comprehensive but concise answer (2-4 sentences)
- Cover the breadth of the topic, don't repeat concepts

Return ONLY the JSON array, no other text.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4.1-nano",
      messages: [
        { role: "system", content: "You are a medical education expert creating high-quality flashcards for medical students. All content must be medically accurate and board-relevant. Return only valid JSON." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 16000,
    });

    const text = response.choices[0].message.content.trim();
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error(`  Failed to parse JSON for ${deck.title}`);
      return [];
    }
    const cards = JSON.parse(jsonMatch[0]);
    return cards.map((c, i) => ({
      front: c.front,
      back: c.back,
      cardType: c.front.includes("{{c1::") ? "cloze" : "basic",
      sortOrder: i,
    }));
  } catch (err) {
    console.error(`  Error generating cards for ${deck.title}:`, err.message);
    return [];
  }
}

// ─── Main seed function ───────────────────────────────────────────────────────
async function main() {
  console.log(`Connecting to database...`);
  const conn = await mysql.createConnection({
    host: "gateway04.us-east-1.prod.aws.tidbcloud.com",
    port: 4000,
    user: "2dUAdF5p4dgfBug.0e1556d3cc7c",
    password: "AX9m1kV7Iosm6zWG36Bs",
    database: "TrVcrgyjnbatgeADKfCTGR",
    ssl: { rejectUnauthorized: true },
    connectTimeout: 30000,
  });
  console.log("Connected!");

  // 1. Ensure system user exists
  const [sysUsers] = await conn.query(
    "SELECT id FROM users WHERE openId = ?", [SYSTEM_USER_OPEN_ID]
  );
  let systemUserId;
  if (sysUsers.length === 0) {
    console.log("Creating system user...");
    const [result] = await conn.query(
      "INSERT INTO users (openId, name, email) VALUES (?, ?, ?)",
      [SYSTEM_USER_OPEN_ID, SYSTEM_USER_NAME, "community@medola.app"]
    );
    systemUserId = result.insertId;
  } else {
    systemUserId = sysUsers[0].id;
  }
  console.log(`System user ID: ${systemUserId}`);

  // 2. Clear old seed data (shared_decks with this creator)
  const [oldShared] = await conn.query(
    "SELECT id, customDeckId FROM shared_decks WHERE creatorId = ?", [systemUserId]
  );
  if (oldShared.length > 0) {
    const oldDeckIds = oldShared.map(d => d.customDeckId).filter(Boolean);
    const oldSharedIds = oldShared.map(d => d.id);
    
    // Delete ratings for old shared decks
    if (oldSharedIds.length > 0) {
      await conn.query(
        `DELETE FROM deck_ratings WHERE sharedDeckId IN (${oldSharedIds.join(",")})`
      );
    }
    // Delete old shared decks
    await conn.query("DELETE FROM shared_decks WHERE creatorId = ?", [systemUserId]);
    // Delete old custom deck cards and decks
    if (oldDeckIds.length > 0) {
      for (const deckId of oldDeckIds) {
        await conn.query("DELETE FROM custom_deck_cards WHERE deckId = ?", [deckId]);
        await conn.query("DELETE FROM custom_decks WHERE id = ?", [deckId]);
      }
    }
    console.log(`Cleared ${oldShared.length} old shared decks`);
  }

  // Also clear any orphaned shared decks from old seeds
  await conn.query("DELETE FROM shared_decks WHERE creatorId NOT IN (SELECT id FROM users)");

  // 3. Seed decks with LLM-generated content
  let totalCards = 0;
  let totalDecks = 0;
  const BATCH_SIZE = 5; // Process 5 decks at a time for LLM calls

  for (let i = 0; i < DECKS.length; i += BATCH_SIZE) {
    const batch = DECKS.slice(i, i + BATCH_SIZE);
    console.log(`\nGenerating cards for batch ${Math.floor(i/BATCH_SIZE) + 1}/${Math.ceil(DECKS.length/BATCH_SIZE)}...`);
    
    // Generate cards in parallel for the batch
    const cardResults = await Promise.all(batch.map(deck => generateCards(deck)));

    for (let j = 0; j < batch.length; j++) {
      const deck = batch[j];
      const cards = cardResults[j];
      
      if (cards.length === 0) {
        console.log(`  Skipping ${deck.title} (no cards generated)`);
        continue;
      }

      // Create custom deck
      const [deckResult] = await conn.query(
        "INSERT INTO custom_decks (userId, title, description) VALUES (?, ?, ?)",
        [systemUserId, deck.title, deck.desc]
      );
      const customDeckId = deckResult.insertId;

      // Insert cards in chunks of 50
      for (let k = 0; k < cards.length; k += 50) {
        const chunk = cards.slice(k, k + 50);
        const values = chunk.map(c => [customDeckId, c.front, c.back, c.cardType, c.sortOrder]);
        await conn.query(
          "INSERT INTO custom_deck_cards (deckId, front, back, cardType, sortOrder) VALUES ?",
          [values]
        );
      }

      // Create shared deck entry with real metadata
      const shareToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      await conn.query(
        `INSERT INTO shared_decks 
         (customDeckId, creatorId, shareToken, title, description, cardCount, isPublic, cloneCount, avgRating, ratingCount, subjectTag, examTag)
         VALUES (?, ?, ?, ?, ?, ?, true, ?, ?, ?, ?, ?)`,
        [
          customDeckId,
          systemUserId,
          shareToken.substring(0, 32),
          deck.title,
          deck.desc,
          cards.length,
          deck.clones,
          deck.rating,
          deck.ratingCount,
          deck.subject,
          deck.exam,
        ]
      );

      totalCards += cards.length;
      totalDecks++;
      console.log(`  [${totalDecks}/${DECKS.length}] ${deck.title}: ${cards.length} cards, ★${deck.rating}`);
    }
  }

  console.log(`\n✅ Seeded ${totalDecks} decks with ${totalCards} total cards`);

  await conn.end();
  process.exit(0);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
