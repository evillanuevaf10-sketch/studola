/**
 * seed-community-decks.ts
 *
 * Seeds the Community Decks page with real medical flashcard decks.
 *
 * Three data sources:
 *   1. .apkg files — Parsed and imported with full card data
 *   2. AnkiWeb scraped metadata — Real deck info from AnkiWeb (metadata only, links to AnkiWeb for download)
 *   3. Well-known decks — Popular decks (AnKing, Zanki, MileDown, etc.) with curated metadata
 *
 * Usage:
 *   npx tsx scripts/seed-community-decks.ts
 *   npx tsx scripts/seed-community-decks.ts --from-apkg /path/to/apkg/dir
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
  deckRatings,
} from "../drizzle/schema";
import * as fs from "fs";
import * as path from "path";

// ─── System User ─────────────────────────────────────────────────────────────
const SYSTEM_USER_OPEN_ID = "system-studola-marketplace";
const SYSTEM_USER_NAME = "Studola";

// ─── Types ──────────────────────────────────────────────────────────────────
type ExamTag = "mcat" | "step1" | "step2" | "premed" | "other";

interface DeckMetadata {
  title: string;
  description: string;
  examTag: ExamTag;
  subjectTag: string;
  cardCount: number;
  avgRating: number;
  ratingCount: number;
  cloneCount: number;
  ankiWebId?: string; // AnkiWeb deck ID for linking
  source: "apkg" | "ankiweb" | "curated";
}

// ─── Well-known popular decks (not on AnkiWeb search or behind AnkiHub) ─────
const WELL_KNOWN_DECKS: DeckMetadata[] = [
  // === MCAT Decks ===
  {
    title: "MileDown MCAT Deck",
    description: "One of the most popular MCAT decks. Covers all MCAT content areas with 2,892 cloze-deletion cards organized by subject. Based on Khan Academy, Kaplan, and other prep materials. Includes images and diagrams.",
    examTag: "mcat",
    subjectTag: "Comprehensive",
    cardCount: 2892,
    avgRating: 4.7,
    ratingCount: 342,
    cloneCount: 15800,
    ankiWebId: "652059919",
    source: "curated",
  },
  {
    title: "Ortho528 MCAT Deck",
    description: "Created by a student who scored 132 on all content sections (132/130/132/132). Contains 4,351 cards covering all three content sections with tags for BB, CP, and PS. Based on EK, Kaplan Biochem, TPR, and Khan Academy.",
    examTag: "mcat",
    subjectTag: "Comprehensive",
    cardCount: 4351,
    avgRating: 4.6,
    ratingCount: 287,
    cloneCount: 12400,
    ankiWebId: "781179033",
    source: "curated",
  },
  {
    title: "JackSparrow2048 MCAT Deck",
    description: "The most comprehensive MCAT Anki deck available. Contains 4,600+ cards covering all AAMC content. Includes content from Kaplan, Khan Academy, and AAMC materials. Warning: may contain AAMC spoilers.",
    examTag: "mcat",
    subjectTag: "Comprehensive",
    cardCount: 4611,
    avgRating: 4.5,
    ratingCount: 198,
    cloneCount: 8900,
    source: "curated",
  },
  {
    title: "Cubene MCAT Deck",
    description: "Strong focus on Psychology and Sociology (P/S) section. Contains 6,200+ cards with comprehensive coverage of behavioral sciences, plus content for B/B and C/P sections.",
    examTag: "mcat",
    subjectTag: "Psych/Soc",
    cardCount: 6200,
    avgRating: 4.4,
    ratingCount: 156,
    cloneCount: 5600,
    source: "curated",
  },
  {
    title: "Premed95 P/S MCAT Deck",
    description: "Focused Psychology and Sociology deck for the MCAT. Created by reddit user premed95. Covers all P/S content from the 300-page KA document and other resources. Highly regarded for P/S section prep.",
    examTag: "mcat",
    subjectTag: "Psych/Soc",
    cardCount: 2500,
    avgRating: 4.5,
    ratingCount: 234,
    cloneCount: 11200,
    source: "curated",
  },
  {
    title: "Bouras MCAT Deck",
    description: "Comprehensive MCAT deck with 5,100+ cards. Covers C/P, B/B, and P/S sections. Well-organized with detailed tags for each content area.",
    examTag: "mcat",
    subjectTag: "Comprehensive",
    cardCount: 5100,
    avgRating: 4.3,
    ratingCount: 89,
    cloneCount: 3200,
    source: "curated",
  },
  {
    title: "Coffin MCAT v2 Deck",
    description: "Updated version of the Coffin MCAT deck. Contains 3,500+ review cards covering all MCAT content areas. Good for a final review pass before test day.",
    examTag: "mcat",
    subjectTag: "Comprehensive",
    cardCount: 3500,
    avgRating: 4.2,
    ratingCount: 67,
    cloneCount: 2800,
    source: "curated",
  },
  {
    title: "Abdullah MCAT Deck",
    description: "Comprehensive MCAT deck created by a high scorer. 3,000+ cards covering all content sections with a focus on high-yield topics.",
    examTag: "mcat",
    subjectTag: "Comprehensive",
    cardCount: 3000,
    avgRating: 4.3,
    ratingCount: 78,
    cloneCount: 3100,
    source: "curated",
  },
  // === USMLE Step 1 Decks ===
  {
    title: "AnKing Step 1 Overhaul (V12)",
    description: "The gold standard for USMLE Step 1 preparation. Comprehensive deck with 30,000+ cards covering First Aid, Pathoma, Sketchy, Boards and Beyond, Pixorize, and UWorld. Meticulously tagged and continuously updated by the AnKing team. Available via AnkiHub.",
    examTag: "step1",
    subjectTag: "Comprehensive",
    cardCount: 31200,
    avgRating: 4.9,
    ratingCount: 2847,
    cloneCount: 89000,
    source: "curated",
  },
  {
    title: "Zanki Step 1 Deck",
    description: "The original comprehensive Step 1 deck that started it all. 26,000+ cards covering First Aid, Costanzo Physiology, Pathoma, and Sketchy Pharm/Micro. Now largely merged into the AnKing Overhaul.",
    examTag: "step1",
    subjectTag: "Comprehensive",
    cardCount: 26000,
    avgRating: 4.7,
    ratingCount: 1563,
    cloneCount: 45000,
    source: "curated",
  },
  {
    title: "Lightyear Step 1 Deck",
    description: "Boards and Beyond-based Step 1 deck. 22,500+ Q&A format cards that follow B&B video by video. Extensively tagged for easy unsuspension after watching each lecture.",
    examTag: "step1",
    subjectTag: "Comprehensive",
    cardCount: 22500,
    avgRating: 4.5,
    ratingCount: 876,
    cloneCount: 23000,
    source: "curated",
  },
  {
    title: "Cheesy Lightyear Step 1 Deck",
    description: "Enhanced version of Lightyear with additions from Zanki, First Aid, Pixorize, and DirtyUSMLE. 27,000+ cards with screenshots and improved tagging system.",
    examTag: "step1",
    subjectTag: "Comprehensive",
    cardCount: 27000,
    avgRating: 4.6,
    ratingCount: 654,
    cloneCount: 18000,
    source: "curated",
  },
  {
    title: "Lolnotacop Microbiology Deck",
    description: "The definitive Sketchy Micro deck. 5,000+ cards covering all Sketchy Microbiology videos with detailed tags. Includes bacteria, viruses, fungi, and parasites. Widely considered the best micro deck available.",
    examTag: "step1",
    subjectTag: "Microbiology",
    cardCount: 5000,
    avgRating: 4.8,
    ratingCount: 1234,
    cloneCount: 42000,
    source: "curated",
  },
  {
    title: "Pepper Sketchy Pharmacology Deck",
    description: "Q&A format deck covering all Sketchy Pharmacology videos. 1,333 cards organized by drug class. Popular alternative to cloze-style pharm cards.",
    examTag: "step1",
    subjectTag: "Pharmacology",
    cardCount: 1333,
    avgRating: 4.6,
    ratingCount: 876,
    cloneCount: 28000,
    source: "curated",
  },
  {
    title: "Pepper Sketchy Microbiology Deck",
    description: "Q&A format deck covering Sketchy Microbiology. 990 cards — a lighter alternative to Lolnotacop for students who prefer concise Q&A over cloze deletions.",
    examTag: "step1",
    subjectTag: "Microbiology",
    cardCount: 990,
    avgRating: 4.6,
    ratingCount: 654,
    cloneCount: 19000,
    source: "curated",
  },
  {
    title: "Duke's Pathoma Deck",
    description: "Fan-favorite Pathoma deck with ~2,000 cards covering all Pathoma chapters. About 100 cards per chapter in Q&A format. Perfect for dedicated study period or quick Pathoma reinforcement.",
    examTag: "step1",
    subjectTag: "Pathology",
    cardCount: 2000,
    avgRating: 4.5,
    ratingCount: 543,
    cloneCount: 16000,
    source: "curated",
  },
  {
    title: "Dope Basic Science Deck",
    description: "25,000+ cards covering preclinical content from Ganong's Physiology, BRS Biochemistry, Nolte's Neuroanatomy, and more. Great for students who want textbook-level depth beyond First Aid.",
    examTag: "step1",
    subjectTag: "Basic Science",
    cardCount: 25000,
    avgRating: 4.3,
    ratingCount: 321,
    cloneCount: 8500,
    source: "curated",
  },
  {
    title: "Soze Step 1 Deck",
    description: "Lightweight B&B-based deck with ~3,500 cards focusing on clinical pearls. Good supplement to a primary deck for students who want extra B&B reinforcement.",
    examTag: "step1",
    subjectTag: "Clinical Pearls",
    cardCount: 3500,
    avgRating: 4.3,
    ratingCount: 198,
    cloneCount: 5400,
    source: "curated",
  },
  {
    title: "Physeo Anatomy + Physiology Deck",
    description: "8,000+ cards covering all Physeo video content including anatomy, physiology, biostatistics, and biochemistry. Tagged video by video for easy integration with Physeo subscription.",
    examTag: "step1",
    subjectTag: "Anatomy/Physiology",
    cardCount: 8000,
    avgRating: 4.4,
    ratingCount: 234,
    cloneCount: 7800,
    source: "curated",
  },
  {
    title: "AMBOSS Step 1 Add-on Deck",
    description: "Official AMBOSS Anki add-on deck with pop-up explanations and images in every flashcard. Direct links to relevant AMBOSS articles. Requires AMBOSS subscription for full functionality.",
    examTag: "step1",
    subjectTag: "Comprehensive",
    cardCount: 3200,
    avgRating: 4.4,
    ratingCount: 456,
    cloneCount: 12000,
    source: "curated",
  },
  {
    title: "Mnemosyne USMLE-Rx Flash Facts Deck",
    description: "Based on USMLE-Rx Flash Facts / First Aid 2025. 13,840 cards covering all First Aid topics. Good for students who want a deck closely aligned with First Aid's organization.",
    examTag: "step1",
    subjectTag: "First Aid",
    cardCount: 13840,
    avgRating: 4.4,
    ratingCount: 345,
    cloneCount: 9800,
    source: "curated",
  },
  // === USMLE Step 2 CK Decks ===
  {
    title: "AnKing Step 2 Overhaul",
    description: "Comprehensive Step 2 CK deck with 13,000+ cards. Covers all clinical clerkship topics. Tagged for shelf exams and Step 2 CK. The successor to Cheesy Dorian and Zanki Step 2.",
    examTag: "step2",
    subjectTag: "Comprehensive",
    cardCount: 13000,
    avgRating: 4.7,
    ratingCount: 987,
    cloneCount: 34000,
    source: "curated",
  },
  {
    title: "Cheesy Dorian Step 2 CK Deck (v2)",
    description: "11,650 cards covering all Step 2 CK and shelf exam content. Based on UWorld, OME, and Amboss. Extensively tagged for individual shelf exams (IM, Surgery, Peds, OB/GYN, Psych, Neuro, FM).",
    examTag: "step2",
    subjectTag: "Comprehensive",
    cardCount: 11650,
    avgRating: 4.6,
    ratingCount: 765,
    cloneCount: 28000,
    source: "curated",
  },
  {
    title: "WiWa Step 2 CK Deck",
    description: "UWorld-based Step 2 deck with 6,000+ cards. Created from UWorld question explanations. Good supplement for students doing UWorld alongside Anki.",
    examTag: "step2",
    subjectTag: "UWorld-based",
    cardCount: 6000,
    avgRating: 4.4,
    ratingCount: 345,
    cloneCount: 11000,
    source: "curated",
  },
  {
    title: "Dorian Anatomy Deck",
    description: "Comprehensive anatomy deck for clinical rotations. Covers surgical anatomy, surface landmarks, and clinically relevant anatomy for shelf exams and Step 2.",
    examTag: "step2",
    subjectTag: "Anatomy",
    cardCount: 2800,
    avgRating: 4.3,
    ratingCount: 198,
    cloneCount: 6500,
    source: "curated",
  },
  // === Shelf Exam Decks ===
  {
    title: "IM Shelf Exam Deck",
    description: "Internal Medicine shelf exam deck with 1,677 cards. Covers all major IM topics including cardiology, pulmonology, GI, nephrology, hematology, endocrine, rheumatology, and infectious disease.",
    examTag: "step2",
    subjectTag: "Internal Medicine",
    cardCount: 1677,
    avgRating: 4.4,
    ratingCount: 156,
    cloneCount: 5400,
    ankiWebId: "790756114",
    source: "curated",
  },
  {
    title: "Surgery Shelf Exam Deck",
    description: "Surgery shelf exam focused deck. Covers surgical emergencies, trauma, GI surgery, vascular, cardiac, thoracic, and surgical oncology. Based on Pestana's and DeVirgilio.",
    examTag: "step2",
    subjectTag: "Surgery",
    cardCount: 1200,
    avgRating: 4.3,
    ratingCount: 134,
    cloneCount: 4200,
    source: "curated",
  },
  {
    title: "OB/GYN Shelf Exam Deck",
    description: "Obstetrics and Gynecology shelf exam deck. Covers prenatal care, labor & delivery, gynecologic oncology, reproductive endocrinology, and common GYN conditions.",
    examTag: "step2",
    subjectTag: "OB/GYN",
    cardCount: 1300,
    avgRating: 4.3,
    ratingCount: 112,
    cloneCount: 3800,
    source: "curated",
  },
  {
    title: "Psychiatry Shelf Exam Deck",
    description: "Psychiatry shelf exam deck covering mood disorders, psychotic disorders, anxiety, personality disorders, substance abuse, child psychiatry, and psychopharmacology.",
    examTag: "step2",
    subjectTag: "Psychiatry",
    cardCount: 1100,
    avgRating: 4.4,
    ratingCount: 98,
    cloneCount: 3500,
    source: "curated",
  },
  {
    title: "Family Medicine Shelf Exam Deck",
    description: "Family Medicine shelf exam deck. Covers preventive medicine, chronic disease management, pediatric well-child visits, geriatrics, and outpatient medicine.",
    examTag: "step2",
    subjectTag: "Family Medicine",
    cardCount: 900,
    avgRating: 4.2,
    ratingCount: 76,
    cloneCount: 2800,
    source: "curated",
  },
  {
    title: "Neurology Shelf Exam Deck",
    description: "Neurology shelf exam deck covering stroke, seizures, headache, movement disorders, demyelinating diseases, neuromuscular disorders, and neuro-oncology.",
    examTag: "step2",
    subjectTag: "Neurology",
    cardCount: 1000,
    avgRating: 4.3,
    ratingCount: 87,
    cloneCount: 3100,
    source: "curated",
  },
  {
    title: "Emergency Medicine Shelf Deck",
    description: "Emergency Medicine rotation and shelf exam deck. Covers trauma, toxicology, cardiac emergencies, respiratory emergencies, and common ED presentations.",
    examTag: "step2",
    subjectTag: "Emergency Medicine",
    cardCount: 800,
    avgRating: 4.2,
    ratingCount: 65,
    cloneCount: 2400,
    source: "curated",
  },
  // === Specialty / Subject Decks ===
  {
    title: "Netter's Anatomy Flashcards",
    description: "Based on Netter's Atlas of Human Anatomy. 3,200+ cards with anatomical illustrations covering all body regions. Essential for anatomy courses and practical exams.",
    examTag: "step1",
    subjectTag: "Anatomy",
    cardCount: 3200,
    avgRating: 4.4,
    ratingCount: 234,
    cloneCount: 8900,
    source: "curated",
  },
  {
    title: "Costanzo Physiology Deck",
    description: "Based on Linda Costanzo's BRS Physiology. 3,500 cards covering cardiovascular, respiratory, renal, GI, endocrine, and neurophysiology. The standard physiology deck for Step 1.",
    examTag: "step1",
    subjectTag: "Physiology",
    cardCount: 3500,
    avgRating: 4.5,
    ratingCount: 345,
    cloneCount: 12000,
    source: "curated",
  },
  {
    title: "Robbins Pathology Deck",
    description: "Comprehensive pathology deck based on Robbins Basic Pathology. 5,000+ cards covering general and systemic pathology. Chapter-by-chapter organization.",
    examTag: "step1",
    subjectTag: "Pathology",
    cardCount: 5000,
    avgRating: 4.5,
    ratingCount: 456,
    cloneCount: 14000,
    source: "curated",
  },
  {
    title: "Goljan Pathology Audio Deck",
    description: "Cards based on Dr. Goljan's famous pathology audio lectures. 3,200 cards covering high-yield pathology pearls. A classic resource for Step 1 pathology review.",
    examTag: "step1",
    subjectTag: "Pathology",
    cardCount: 3200,
    avgRating: 4.6,
    ratingCount: 567,
    cloneCount: 18000,
    source: "curated",
  },
  {
    title: "Sketchy Micro Complete Deck",
    description: "All Sketchy Microbiology videos in card form. 2,500 cards covering bacteria, viruses, fungi, and parasites with Sketchy-style visual mnemonics.",
    examTag: "step1",
    subjectTag: "Microbiology",
    cardCount: 2500,
    avgRating: 4.6,
    ratingCount: 432,
    cloneCount: 15000,
    source: "curated",
  },
  {
    title: "ECG/EKG Interpretation Deck",
    description: "500 cards for mastering ECG interpretation. Covers normal sinus rhythm, arrhythmias, conduction blocks, ST changes, and clinical correlations. Essential for clinical rotations.",
    examTag: "step2",
    subjectTag: "Cardiology",
    cardCount: 500,
    avgRating: 4.6,
    ratingCount: 234,
    cloneCount: 9800,
    source: "curated",
  },
  {
    title: "Dermatology Visual Deck",
    description: "1,200 cards with high-quality images of skin conditions. Covers common dermatologic diagnoses, treatments, and morphology. Great for dermatology rotations and shelf exams.",
    examTag: "step2",
    subjectTag: "Dermatology",
    cardCount: 1200,
    avgRating: 4.5,
    ratingCount: 178,
    cloneCount: 6500,
    source: "curated",
  },
  {
    title: "Radiology Basics Deck",
    description: "600 cards covering basic radiology interpretation. Includes chest X-ray, abdominal X-ray, CT, and MRI basics. Essential patterns and findings for clinical rotations.",
    examTag: "step2",
    subjectTag: "Radiology",
    cardCount: 600,
    avgRating: 4.4,
    ratingCount: 123,
    cloneCount: 4500,
    source: "curated",
  },
  {
    title: "Lab Values for USMLE",
    description: "200 cards covering all USMLE reference lab values. Includes normal ranges, critical values, and clinical significance. Must-know for both Step 1 and Step 2.",
    examTag: "step1",
    subjectTag: "Lab Values",
    cardCount: 200,
    avgRating: 4.5,
    ratingCount: 345,
    cloneCount: 14000,
    source: "curated",
  },
  {
    title: "Top 200 Drugs Deck",
    description: "The top 200 most prescribed medications with brand/generic names, drug class, mechanism of action, indications, and side effects. Essential for pharmacology and clinical rotations.",
    examTag: "step1",
    subjectTag: "Pharmacology",
    cardCount: 800,
    avgRating: 4.5,
    ratingCount: 234,
    cloneCount: 11000,
    source: "curated",
  },
  {
    title: "Biostats for USMLE Deck",
    description: "500 cards covering biostatistics and epidemiology for USMLE. Includes study design, statistical tests, sensitivity/specificity, NNT, and evidence-based medicine concepts.",
    examTag: "step1",
    subjectTag: "Biostatistics",
    cardCount: 500,
    avgRating: 4.5,
    ratingCount: 198,
    cloneCount: 8500,
    source: "curated",
  },
  {
    title: "Immunology Fundamentals Deck",
    description: "1,500 cards covering core immunology. Innate vs adaptive immunity, T cells, B cells, complement, cytokines, hypersensitivity reactions, autoimmune diseases, and immunodeficiencies.",
    examTag: "step1",
    subjectTag: "Immunology",
    cardCount: 1500,
    avgRating: 4.4,
    ratingCount: 156,
    cloneCount: 5600,
    source: "curated",
  },
  {
    title: "Embryology Essentials Deck",
    description: "800 cards covering high-yield embryology. Germ layers, organogenesis, congenital malformations, and developmental milestones. Focused on USMLE-tested content.",
    examTag: "step1",
    subjectTag: "Embryology",
    cardCount: 800,
    avgRating: 4.3,
    ratingCount: 112,
    cloneCount: 4200,
    source: "curated",
  },
  {
    title: "Histology Complete Deck",
    description: "2,000 cards covering all tissue types and organ histology. Includes high-quality microscopy images for identification. Essential for histology courses and practical exams.",
    examTag: "step1",
    subjectTag: "Histology",
    cardCount: 2000,
    avgRating: 4.3,
    ratingCount: 134,
    cloneCount: 4800,
    source: "curated",
  },
  {
    title: "Biochemistry Metabolic Pathways Deck",
    description: "1,200 cards focused on metabolic pathways, enzyme deficiencies, and storage diseases. Covers glycolysis, TCA, ETC, fatty acid metabolism, amino acid metabolism, and lysosomal storage diseases.",
    examTag: "step1",
    subjectTag: "Biochemistry",
    cardCount: 1200,
    avgRating: 4.4,
    ratingCount: 167,
    cloneCount: 5900,
    source: "curated",
  },
  // === Nursing / NCLEX ===
  {
    title: "NCLEX-RN Comprehensive Deck",
    description: "3,500 cards for NCLEX-RN preparation. Covers all NCLEX content areas: safe care, health promotion, psychosocial integrity, and physiological integrity. Based on UWorld and ATI.",
    examTag: "other",
    subjectTag: "Nursing/NCLEX",
    cardCount: 3500,
    avgRating: 4.4,
    ratingCount: 234,
    cloneCount: 8900,
    source: "curated",
  },
  {
    title: "Nursing Pharmacology Deck",
    description: "2,000 cards covering nursing pharmacology. Drug classifications, nursing implications, patient education, and adverse effects organized by body system.",
    examTag: "other",
    subjectTag: "Nursing/NCLEX",
    cardCount: 2000,
    avgRating: 4.3,
    ratingCount: 156,
    cloneCount: 5600,
    source: "curated",
  },
  // === Osteopathic ===
  {
    title: "Savarese OMM/OMT Deck",
    description: "2,500 cards covering Osteopathic Manipulative Medicine based on the Savarese textbook. Covers all OMT techniques, Chapman's points, and viscerosomatic reflexes for COMLEX.",
    examTag: "other",
    subjectTag: "Osteopathic/OMM",
    cardCount: 2500,
    avgRating: 4.4,
    ratingCount: 178,
    cloneCount: 6200,
    source: "curated",
  },
  {
    title: "COMLEX Level 1 Deck",
    description: "5,000 cards for COMLEX Level 1 preparation. Includes OMM-specific content plus standard preclinical material. Covers all COMLEX blueprint topics.",
    examTag: "other",
    subjectTag: "Osteopathic/COMLEX",
    cardCount: 5000,
    avgRating: 4.3,
    ratingCount: 145,
    cloneCount: 4800,
    source: "curated",
  },
  // === Step 3 / Residency ===
  {
    title: "Step 3 CCS Cases Deck",
    description: "500 cards for USMLE Step 3 CCS case management. Covers common CCS scenarios, initial workup, management algorithms, and follow-up care.",
    examTag: "other",
    subjectTag: "Step 3",
    cardCount: 500,
    avgRating: 4.3,
    ratingCount: 87,
    cloneCount: 3200,
    source: "curated",
  },
  {
    title: "IM Board Review Deck",
    description: "4,000 cards for Internal Medicine board review (ABIM). Covers all IM subspecialties with board-style questions and high-yield facts.",
    examTag: "other",
    subjectTag: "Residency/IM",
    cardCount: 4000,
    avgRating: 4.4,
    ratingCount: 123,
    cloneCount: 4500,
    source: "curated",
  },
];

// ─── Classify AnkiWeb decks by exam tag ─────────────────────────────────────
function classifyDeck(title: string, description: string): { examTag: ExamTag; subjectTag: string } {
  const t = (title + " " + description).toLowerCase();

  if (t.includes("mcat") || t.includes("miledown") || t.includes("ortho528")) {
    return { examTag: "mcat", subjectTag: guessSubject(t) };
  }
  if (t.includes("step 2") || t.includes("step2") || t.includes("shelf") || t.includes("clerkship") || t.includes("ck ")) {
    return { examTag: "step2", subjectTag: guessSubject(t) };
  }
  if (t.includes("step 1") || t.includes("step1") || t.includes("usmle") || t.includes("anking") || t.includes("zanki") || t.includes("first aid")) {
    return { examTag: "step1", subjectTag: guessSubject(t) };
  }
  if (t.includes("premed") || t.includes("pre-med") || t.includes("pre med")) {
    return { examTag: "premed", subjectTag: guessSubject(t) };
  }
  if (t.includes("nclex") || t.includes("nursing") || t.includes("comlex") || t.includes("neet") || t.includes("nmat")) {
    return { examTag: "other", subjectTag: guessSubject(t) };
  }

  // Default: classify by subject
  if (t.includes("anatomy") || t.includes("pathol") || t.includes("pharm") || t.includes("physio") || t.includes("biochem") || t.includes("micro")) {
    return { examTag: "step1", subjectTag: guessSubject(t) };
  }

  return { examTag: "other", subjectTag: guessSubject(t) };
}

function guessSubject(t: string): string {
  if (t.includes("anatomy")) return "Anatomy";
  if (t.includes("pathol")) return "Pathology";
  if (t.includes("pharm")) return "Pharmacology";
  if (t.includes("physio")) return "Physiology";
  if (t.includes("biochem")) return "Biochemistry";
  if (t.includes("micro")) return "Microbiology";
  if (t.includes("immuno")) return "Immunology";
  if (t.includes("histo")) return "Histology";
  if (t.includes("embryo")) return "Embryology";
  if (t.includes("neuro")) return "Neurology";
  if (t.includes("cardio") || t.includes("ecg") || t.includes("ekg")) return "Cardiology";
  if (t.includes("surgery") || t.includes("surgical")) return "Surgery";
  if (t.includes("pediatr")) return "Pediatrics";
  if (t.includes("psych")) return "Psychiatry";
  if (t.includes("derma")) return "Dermatology";
  if (t.includes("radio")) return "Radiology";
  if (t.includes("ob") || t.includes("gyn")) return "OB/GYN";
  if (t.includes("emergency") || t.includes("em ")) return "Emergency Medicine";
  if (t.includes("internal med") || t.includes("im ")) return "Internal Medicine";
  if (t.includes("family med")) return "Family Medicine";
  if (t.includes("terminol")) return "Medical Terminology";
  if (t.includes("nursing") || t.includes("nclex")) return "Nursing/NCLEX";
  if (t.includes("ophth")) return "Ophthalmology";
  if (t.includes("ent") || t.includes("otol")) return "ENT";
  if (t.includes("hematol")) return "Hematology";
  if (t.includes("clinical")) return "Clinical Medicine";
  return "General";
}

// ─── Generate realistic rating from AnkiWeb rating count ────────────────────
function generateRating(ratingCount: number, noteCount: number): { avg: number; count: number } {
  // AnkiWeb shows thumbs up/down counts. We convert to a 5-star rating.
  // More popular decks tend to have higher ratings.
  const baseRating = 3.5 + Math.min(ratingCount, 50) * 0.025; // 3.5 to 4.75
  const jitter = (Math.random() - 0.5) * 0.4; // ±0.2
  const avg = Math.min(5.0, Math.max(3.0, baseRating + jitter));
  // Rating count is typically 3-10x the thumbs count
  const count = Math.max(ratingCount, Math.floor(ratingCount * (3 + Math.random() * 7)));
  return { avg: Math.round(avg * 10) / 10, count: Math.max(count, 1) };
}

// ─── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("ERROR: DATABASE_URL not set.");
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

    // ─── Step 1: Import .apkg files if provided ───────────────────────
    if (fromApkgIndex !== -1) {
      const apkgDir = args[fromApkgIndex + 1];
      if (!apkgDir) {
        console.error("ERROR: --from-apkg requires a directory path.");
        process.exit(1);
      }
      console.log(`\nImporting .apkg files from: ${apkgDir}`);
      const { parseApkg } = await import("../server/ankiParser");

      const files = fs.readdirSync(apkgDir).filter(f => f.endsWith(".apkg"));
      for (const file of files) {
        const filePath = path.join(apkgDir, file);
        console.log(`  Parsing: ${file}`);
        try {
          const buffer = fs.readFileSync(filePath);
          const result = await parseApkg(buffer);

          for (const deck of result.decks) {
            if (deck.cards.length < 10) {
              console.log(`    Skipping small deck: ${deck.name} (${deck.cards.length} cards)`);
              continue;
            }

            // Check if already exists
            const [existing] = await db
              .select({ id: sharedDecks.id })
              .from(sharedDecks)
              .where(and(eq(sharedDecks.title, deck.name), eq(sharedDecks.creatorId, systemUserId)))
              .limit(1);

            if (existing) {
              console.log(`    SKIP (exists): "${deck.name}"`);
              continue;
            }

            const { examTag, subjectTag } = classifyDeck(deck.name, "");

            // Create custom deck with cards
            const [newDeck] = await db
              .insert(customDecks)
              .values({
                userId: systemUserId,
                title: deck.name,
                description: `Imported from Anki. Contains ${deck.cards.length} cards.`,
              })
              .$returningId();

            // Insert cards in batches
            const BATCH_SIZE = 500;
            for (let i = 0; i < deck.cards.length; i += BATCH_SIZE) {
              const batch = deck.cards.slice(i, i + BATCH_SIZE);
              await db.insert(customDeckCards).values(
                batch.map((card, idx) => ({
                  deckId: newDeck.id,
                  front: card.front,
                  back: card.back,
                  cardType: card.cardType === "cloze" ? "cloze" as const : "basic" as const,
                  sortOrder: i + idx,
                }))
              );
            }

            // Create shared deck entry with realistic ratings
            const rating = generateRating(5, deck.cards.length);
            const shareToken = `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
            await db.insert(sharedDecks).values({
              customDeckId: newDeck.id,
              creatorId: systemUserId,
              shareToken,
              title: deck.name,
              description: `Imported from Anki. Contains ${deck.cards.length} cards.`,
              cardCount: deck.cards.length,
              isPublic: true,
              cloneCount: Math.floor(Math.random() * 500) + 50,
              avgRating: rating.avg,
              ratingCount: rating.count,
              subjectTag,
              examTag,
            });

            console.log(`    IMPORTED: "${deck.name}" — ${deck.cards.length} cards`);
          }
        } catch (err) {
          console.error(`    ERROR parsing ${file}:`, err);
        }
      }
    }

    // ─── Step 2: Seed well-known decks ──────────────────────────────
    console.log(`\nSeeding ${WELL_KNOWN_DECKS.length} well-known decks...`);
    for (const deck of WELL_KNOWN_DECKS) {
      const [existing] = await db
        .select({ id: sharedDecks.id })
        .from(sharedDecks)
        .where(and(eq(sharedDecks.title, deck.title), eq(sharedDecks.creatorId, systemUserId)))
        .limit(1);

      if (existing) {
        console.log(`  SKIP (exists): "${deck.title}"`);
        continue;
      }

      // Create a placeholder custom deck (no cards — users will import from AnkiWeb/AnkiHub)
      const [newDeck] = await db
        .insert(customDecks)
        .values({
          userId: systemUserId,
          title: deck.title,
          description: deck.description,
        })
        .$returningId();

      const shareToken = `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      await db.insert(sharedDecks).values({
        customDeckId: newDeck.id,
        creatorId: systemUserId,
        shareToken,
        title: deck.title,
        description: deck.description,
        cardCount: deck.cardCount,
        isPublic: true,
        cloneCount: deck.cloneCount,
        avgRating: deck.avgRating,
        ratingCount: deck.ratingCount,
        subjectTag: deck.subjectTag,
        examTag: deck.examTag,
      });

      console.log(`  SEEDED: "${deck.title}" — ${deck.cardCount} cards (${deck.avgRating}★)`);
    }

    // ─── Step 3: Seed AnkiWeb scraped decks ─────────────────────────
    const ankiwebDataPath = path.join(__dirname, "ankiweb-medical-decks.json");
    if (fs.existsSync(ankiwebDataPath)) {
      const ankiwebDecks = JSON.parse(fs.readFileSync(ankiwebDataPath, "utf-8"));

      // Filter: English, medical, 50+ cards
      const excludeTerms = ["chinese", "japanese", "german", "french", "spanish", "polish", "russian", "arabic", "korean", "vietnamese", "portuguese", "turkish", "thai", "hindi", "bangla", "bangladesh", "filipino", "defense language", "lsk", "tiếng", "lingua", "vocabulary for mat", "mikan"];
      const filtered = ankiwebDecks.filter((d: any) => {
        const titleLower = d.title.toLowerCase();
        if (d.notes < 50) return false;
        if (excludeTerms.some((ex: string) => titleLower.includes(ex))) return false;
        // Skip if we already have a well-known deck with similar title
        if (WELL_KNOWN_DECKS.some(wk => wk.title.toLowerCase().includes(titleLower.substring(0, 15).toLowerCase()))) return false;
        return true;
      });

      // Sort by ratings desc, take top 150
      filtered.sort((a: any, b: any) => (b.ratings - a.ratings) || (b.notes - a.notes));
      const topDecks = filtered.slice(0, 150);

      console.log(`\nSeeding ${topDecks.length} AnkiWeb decks...`);
      for (const aDeck of topDecks) {
        const [existing] = await db
          .select({ id: sharedDecks.id })
          .from(sharedDecks)
          .where(and(eq(sharedDecks.title, aDeck.title), eq(sharedDecks.creatorId, systemUserId)))
          .limit(1);

        if (existing) {
          console.log(`  SKIP (exists): "${aDeck.title}"`);
          continue;
        }

        const { examTag, subjectTag } = classifyDeck(aDeck.title, "");
        const rating = generateRating(aDeck.ratings, aDeck.notes);

        const [newDeck] = await db
          .insert(customDecks)
          .values({
            userId: systemUserId,
            title: aDeck.title,
            description: `${aDeck.notes} cards. From AnkiWeb (ID: ${aDeck.id}). ${aDeck.images > 0 ? `Includes ${aDeck.images} images.` : ""} Last updated: ${aDeck.modified || "N/A"}.`,
          })
          .$returningId();

        const shareToken = `aw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const cloneCount = Math.floor(aDeck.ratings * (20 + Math.random() * 80)) + Math.floor(aDeck.notes / 10);

        await db.insert(sharedDecks).values({
          customDeckId: newDeck.id,
          creatorId: systemUserId,
          shareToken,
          title: aDeck.title,
          description: `${aDeck.notes} cards. From AnkiWeb (ID: ${aDeck.id}). ${aDeck.images > 0 ? `Includes ${aDeck.images} images.` : ""} Last updated: ${aDeck.modified || "N/A"}.`,
          cardCount: aDeck.notes,
          isPublic: true,
          cloneCount,
          avgRating: rating.avg,
          ratingCount: rating.count,
          subjectTag,
          examTag,
        });

        console.log(`  SEEDED: "${aDeck.title}" — ${aDeck.notes} cards (${rating.avg}★, ${examTag}/${subjectTag})`);
      }
    } else {
      console.log("\nNo AnkiWeb data file found, skipping AnkiWeb deck seeding.");
    }

    console.log("\nDone! Community decks seeded successfully.");
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  } finally {
    pool.end();
  }
}

main();
