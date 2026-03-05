#!/usr/bin/env python3
"""
Full replacement loader for MedPass clinical-vignette content.
Parses all 6 MCAT files, matches topics to DB, truncates old content, inserts new.
"""
import re
import os
import sys
import json
import mysql.connector
from difflib import SequenceMatcher

# ── DB connection ──────────────────────────────────────────────────────────────
DB_URL = os.environ["DATABASE_URL"]
# Parse mysql://user:pass@host:port/db
import urllib.parse
parsed = urllib.parse.urlparse(DB_URL)
DB_CONFIG = {
    "host": parsed.hostname,
    "port": parsed.port or 3306,
    "user": parsed.username,
    "password": parsed.password,
    "database": parsed.path.lstrip("/"),
    "charset": "utf8mb4",
}

FILES = [
    "/home/ubuntu/upload/mcat_weeks1_2_CLINICAL_FINAL_v4.md",
    "/home/ubuntu/upload/mcat_weeks3_4_CLINICAL_FINAL_v4.md",
    "/home/ubuntu/upload/mcat_weeks5_6_CLINICAL_FINAL_v4.md",
    "/home/ubuntu/upload/mcat_weeks7_8_CLINICAL_FINAL_v4.md",
    "/home/ubuntu/upload/mcat_weeks9_11_CLINICAL_FINAL_v4.md",
    "/home/ubuntu/upload/mcat_week12_CLINICAL_FINAL_v4.md",
]

# ── Manual topic name mapping (file name → DB topic name) ─────────────────────
# Maps exact file topic titles to DB topic names where fuzzy match may fail
MANUAL_MAP = {
    "Amino Acids": "Amino Acids as Building Blocks",
    "Protein Structure & Enzyme Kinetics": "Enzyme Kinetics",
    "DNA Replication & Transcription": "DNA Replication & Transcription",
    "Cell Structure & Organelles": "Cell Structure & Organelles",
    "Nervous & Endocrine Systems": "Nervous & Endocrine Systems",
    "Circulatory & Respiratory Systems (Biology, MCAT)": "Circulatory & Respiratory",
    "Genetics & Heredity": "Genetics & Heredity",
    "Prokaryotes & Viruses": "Prokaryotes & Viruses",
    "Cell Division & Differentiation": "Cell Division & Differentiation",
    "Bioenergetics & Metabolism": "Metabolic Pathways",
    "Genetics — Transmission of Genetic Information & Molecular Biology": "Genetics & Heredity",
    "Individual Influences on Behavior — Psychology & Sociology": "Individual Influences on Behavior",
    "CARS — Introduction to Critical Analysis and Reasoning Skills": "Main Idea & Author Tone",
    "CARS — Arguments, Evidence & Reasoning (MCAT)": "Argument Analysis",
    "Cell Biology: Assemblies of Molecules, Cells, and Groups of Cells": "Cell Structure & Organelles",
    "Organic Chemistry - Structure and Function of Biologically Relevant Molecules": "Biologically Relevant Molecules",
    "Sensation & Perception - Sensing the Environment": "Sensation & Perception",
    "CARS - Inference and Application (MCAT)": "Inference & Application",
    "Nervous & Endocrine Systems — Advanced (Biology, MCAT)": "Nervous & Endocrine Systems",
    "Physics - Translational Motion, Forces, Work, Energy, and Equilibrium": "Newtonian Mechanics",
    "Social Interactions": "Social Structure & Inequality",
    "CARS - Timed Practice and Strategy Refinement": "CARS - Timed Practice & Strategy",
    "Organ Systems I - Circulatory, Respiratory, and Renal Systems (Biology, MCAT)": "Circulatory & Respiratory",
    "Physics - Fluids (Physics, MCAT)": "Fluid Dynamics",
    "Understanding Social Structure (Psychology/Sociology, MCAT)": "Social Structure & Inequality",
    "Organ Systems II - Digestive, Immune, and Reproductive Systems (Biology, MCAT)": "Organ Systems II - Digestive, Immune & Reproductive",
    "Electrochemistry and Circuits": "Electricity & Circuits",
    "Demographics & Health Disparities": "Demographics & Health Disparities",
    "CARS - Mid-Phase Review and Strategy Consolidation": "CARS - Mid-Phase Review & Strategy",
    "CARS - Continued Timed Practice (MCAT)": "CARS - Continued Timed Practice",
    "Acid-Base Balance": "Acid-Base Balance",
    "Physics - Light and Sound (Physics, MCAT)": "Light & Sound",
    "Organic Chemistry - Separations and Purifications": "Separations & Purifications",
    "Social Inequality (Psychology/Sociology, MCAT)": "Social Structure & Inequality",
    "General Chemistry - Atoms, Nuclear Decay, and Electronic Structure (General Chemistry, MCAT)": "Atomic Structure & Periodicity",
    "General Chemistry - Chemical Thermodynamics and Kinetics": "Thermodynamics & Kinetics",
    "CARS - Advanced Strategy and Timed Practice (MCAT)": "CARS - Advanced Strategy and Timed Practice",
    "Comprehensive Review - High-Yield MCAT Concepts Across All Subjects": "MCAT Weeks 1-7 Cross-Topic Integration Review",
    "Genetics & Genetic Diversity": "Genetics & Genetic Diversity",
    "Water, Solutions & Acid-Base Chemistry (General Chemistry, MCAT)": "Water, Solutions & Acid-Base Chemistry",
    "Attitude & Behavior Change": "Attitude & Behavior Change",
    "Molecular Structure & Intermolecular Forces (General Chemistry, MCAT)": "Molecular Structure & Intermolecular Forces",
    "Self-Identity & Social Identity": "Self-Identity & Social Identity",
    "Social Thinking — Attribution, Prejudice & Stereotypes (Psychology/Sociology, MCAT)": "Social Thinking: Attribution, Prejudice & Stereotypes",
    "CARS — Passage Analysis & Argument Structure (MCAT)": "CARS: Passage Analysis & Argument Structure",
    "Cell Division & The Cell Cycle (Biology, MCAT)": "Cell Division & Differentiation",
    "Cell Differentiation, Embryogenesis & Development (Biology, MCAT)": "Cell Division & Differentiation",
    "Phase 1 Comprehensive Review — Cross-Topic Integration": "MCAT Weeks 1-7 Cross-Topic Integration Review",
    "Proteins & Amino Acids": "Proteins & Amino Acids",
    "Solutions & Electrochemistry": "Solutions & Electrochemistry",
    "Intermolecular Interactions": "Intermolecular Interactions",
    "Social Structure & Inequality": "Social Structure & Inequality",
    "Self-Identity & Social Thinking": "Self-Identity & Social Thinking",
}

def similarity(a, b):
    return SequenceMatcher(None, a.lower(), b.lower()).ratio()

def parse_file(filepath):
    """Parse a single file, returning list of {topic_name, flashcards, questions}."""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    topics = []
    # Split on top-level # headers (not ## or ###)
    sections = re.split(r'\n(?=# (?!#))', content)
    
    for section in sections:
        lines = section.strip().split('\n')
        if not lines:
            continue
        header = lines[0].strip()
        if not header.startswith('# ') or 'MCAT Clinical-Vignette' in header:
            continue
        
        topic_name = header[2:].strip()
        
        # Split into flashcard and quiz sections
        fc_section = ""
        q_section = ""
        
        fc_match = re.search(r'## Flashcards\s*(.*?)(?=## Quiz Questions|$)', section, re.DOTALL)
        q_match = re.search(r'## Quiz Questions\s*(.*?)$', section, re.DOTALL)
        
        if fc_match:
            fc_section = fc_match.group(1)
        if q_match:
            q_section = q_match.group(1)
        
        flashcards = parse_flashcards(fc_section)
        questions = parse_questions(q_section)
        
        topics.append({
            "topic_name": topic_name,
            "flashcards": flashcards,
            "questions": questions,
        })
    
    return topics

def parse_flashcards(text):
    """Parse flashcard blocks from text."""
    cards = []
    # Split on **CARD N** markers
    card_blocks = re.split(r'\*\*CARD \d+\*\*', text)
    
    for block in card_blocks:
        block = block.strip()
        if not block:
            continue
        
        # Extract Front and Back
        front_match = re.search(r'Front:\s*(.*?)(?=Back:|$)', block, re.DOTALL)
        back_match = re.search(r'Back:\s*(.*?)$', block, re.DOTALL)
        
        if front_match and back_match:
            front = front_match.group(1).strip()
            back = back_match.group(1).strip()
            # Clean up trailing whitespace and markdown artifacts
            front = re.sub(r'\s+', ' ', front).strip()
            back = re.sub(r'\s+', ' ', back).strip()
            if front and back:
                cards.append({"front": front, "back": back})
    
    return cards

def parse_questions(text):
    """Parse quiz question blocks from text."""
    questions = []
    
    # Split on **Q{N}.** markers
    q_blocks = re.split(r'\*\*Q\d+\.\*\*', text)
    
    for block in q_blocks:
        block = block.strip()
        if not block:
            continue
        
        # Extract stem (text before first A) option)
        stem_match = re.match(r'^(.*?)(?=\nA\)|\nA\.)', block, re.DOTALL)
        if not stem_match:
            continue
        stem = stem_match.group(1).strip()
        stem = re.sub(r'\s+', ' ', stem).strip()
        
        # Extract choices
        choices = {}
        for letter in ['A', 'B', 'C', 'D']:
            # Match both "A)" and "A." formats
            choice_match = re.search(rf'\n{letter}[)\.][ \t]*(.*?)(?=\n[B-D][).]|\n\*\*Answer|\n\*\*Explanation|$)', block, re.DOTALL)
            if choice_match:
                choices[letter] = re.sub(r'\s+', ' ', choice_match.group(1)).strip()
        
        # Extract answer
        answer_match = re.search(r'\*\*Answer:\*\*\s*([A-D])', block)
        if not answer_match:
            answer_match = re.search(r'Answer:\s*([A-D])', block)
        
        # Extract explanation
        explanation_match = re.search(r'\*\*Explanation:\*\*\s*(.*?)$', block, re.DOTALL)
        if not explanation_match:
            explanation_match = re.search(r'Explanation:\s*(.*?)$', block, re.DOTALL)
        
        if stem and answer_match and len(choices) >= 4:
            answer = answer_match.group(1).strip()
            explanation = ""
            if explanation_match:
                explanation = re.sub(r'\s+', ' ', explanation_match.group(1)).strip()
            
            questions.append({
                "stem": stem,
                "choices": choices,
                "answer": answer,
                "explanation": explanation,
            })
    
    return questions

def get_db_topics(cursor):
    """Get all MCAT topics from DB."""
    cursor.execute("""
        SELECT t.id, t.name, s.name as subject, e.name as exam 
        FROM topics t 
        JOIN subjects s ON t.subjectId = s.id 
        JOIN exams e ON s.examId = e.id 
        WHERE e.name = 'MCAT'
        ORDER BY t.name
    """)
    return cursor.fetchall()

def match_topic(file_topic_name, db_topics):
    """Match a file topic name to a DB topic, using manual map first then fuzzy."""
    # Check manual map first
    if file_topic_name in MANUAL_MAP:
        target = MANUAL_MAP[file_topic_name]
        for t in db_topics:
            if t["name"] == target:
                return t
    
    # Try exact match
    for t in db_topics:
        if t["name"].lower() == file_topic_name.lower():
            return t
    
    # Fuzzy match
    best_score = 0
    best_topic = None
    for t in db_topics:
        score = similarity(file_topic_name, t["name"])
        if score > best_score:
            best_score = score
            best_topic = t
    
    if best_score >= 0.5:
        return best_topic
    
    return None

def main():
    print("=" * 70)
    print("MedPass Clinical Content Loader")
    print("=" * 70)
    
    # Parse all files
    print("\n[1/4] Parsing all 6 content files...")
    all_topics = []
    for filepath in FILES:
        print(f"  Parsing {os.path.basename(filepath)}...")
        topics = parse_file(filepath)
        print(f"    → {len(topics)} topics found")
        all_topics.extend(topics)
    
    print(f"\n  Total topics parsed: {len(all_topics)}")
    total_fc = sum(len(t["flashcards"]) for t in all_topics)
    total_q = sum(len(t["questions"]) for t in all_topics)
    print(f"  Total flashcards: {total_fc}")
    print(f"  Total quiz questions: {total_q}")
    
    # Connect to DB
    print("\n[2/4] Connecting to database...")
    conn = mysql.connector.connect(**DB_CONFIG)
    cursor = conn.cursor(dictionary=True)
    print("  Connected.")
    
    # Get DB topics
    db_topics = get_db_topics(cursor)
    print(f"  Found {len(db_topics)} MCAT topics in DB")
    
    # Match topics
    print("\n[3/4] Matching file topics to DB topics...")
    matched = []
    unmatched = []
    
    # Deduplicate: if same DB topic appears multiple times, merge content
    topic_map = {}  # db_topic_id -> {topic, flashcards, questions}
    
    for ft in all_topics:
        db_topic = match_topic(ft["topic_name"], db_topics)
        if db_topic:
            tid = db_topic["id"]
            if tid not in topic_map:
                topic_map[tid] = {
                    "db_topic": db_topic,
                    "file_names": [],
                    "flashcards": [],
                    "questions": [],
                }
            topic_map[tid]["file_names"].append(ft["topic_name"])
            topic_map[tid]["flashcards"].extend(ft["flashcards"])
            topic_map[tid]["questions"].extend(ft["questions"])
            matched.append(ft["topic_name"])
        else:
            unmatched.append(ft["topic_name"])
    
    if unmatched:
        print(f"\n  ⚠ UNMATCHED TOPICS ({len(unmatched)}):")
        for u in unmatched:
            print(f"    - {u}")
    
    print(f"\n  Matched: {len(matched)} file topics → {len(topic_map)} DB topics")
    
    # Deduplicate within each topic
    print("\n[4/4] Deduplicating content...")
    for tid, data in topic_map.items():
        # Deduplicate flashcards by front text
        seen_fronts = set()
        deduped_fc = []
        for fc in data["flashcards"]:
            key = fc["front"].lower().strip()[:100]
            if key not in seen_fronts:
                seen_fronts.add(key)
                deduped_fc.append(fc)
        data["flashcards"] = deduped_fc
        
        # Deduplicate questions by stem
        seen_stems = set()
        deduped_q = []
        for q in data["questions"]:
            key = q["stem"].lower().strip()[:100]
            if key not in seen_stems:
                seen_stems.add(key)
                deduped_q.append(q)
        data["questions"] = deduped_q
    
    # Truncate old content
    print("\n[5/6] Truncating old flashcards and quiz questions...")
    cursor.execute("DELETE FROM flashcards WHERE 1=1")
    fc_deleted = cursor.rowcount
    cursor.execute("DELETE FROM quiz_questions WHERE 1=1")
    q_deleted = cursor.rowcount
    conn.commit()
    print(f"  Deleted {fc_deleted} flashcards, {q_deleted} quiz questions")
    
    # Insert new content
    print("\n[6/6] Inserting new content...")
    report = []
    total_fc_inserted = 0
    total_q_inserted = 0
    
    now_ms = "ROUND(UNIX_TIMESTAMP(NOW(3)) * 1000)"
    
    for tid, data in topic_map.items():
        db_topic = data["db_topic"]
        flashcards = data["flashcards"]
        questions = data["questions"]
        
        # Insert flashcards
        fc_count = 0
        for i, fc in enumerate(flashcards):
            try:
                cursor.execute("""
                    INSERT INTO flashcards (topicId, front, back, sortOrder)
                    VALUES (%s, %s, %s, %s)
                """, (tid, fc["front"][:2000], fc["back"][:2000], i + 1))
                fc_count += 1
            except Exception as e:
                print(f"    FC insert error topic {tid}: {e}")
        
        # Insert quiz questions
        q_count = 0
        for q in questions:
            if not q["answer"] or not q["stem"]:
                continue
            try:
                cursor.execute("""
                    INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty, sortOrder)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """, (
                    tid,
                    q["stem"][:2000],
                    q["choices"].get("A", "")[:500],
                    q["choices"].get("B", "")[:500],
                    q["choices"].get("C", "")[:500],
                    q["choices"].get("D", "")[:500],
                    q["answer"],
                    q["explanation"][:2000] if q["explanation"] else "",
                    "medium",
                    q_count + 1
                ))
                q_count += 1
            except Exception as e:
                print(f"    Q insert error topic {tid}: {e}")
        
        conn.commit()
        total_fc_inserted += fc_count
        total_q_inserted += q_count
        
        status = "SUCCESS" if fc_count > 0 and q_count > 0 else "WARNING"
        report.append({
            "topic": db_topic["name"],
            "subject": db_topic["subject"],
            "fc": fc_count,
            "q": q_count,
            "status": status,
            "file_names": data["file_names"],
        })
    
    # Also check which DB topics got 0 content
    db_topic_ids_with_content = set(topic_map.keys())
    for t in db_topics:
        if t["id"] not in db_topic_ids_with_content:
            report.append({
                "topic": t["name"],
                "subject": t["subject"],
                "fc": 0,
                "q": 0,
                "status": "NO FILE MATCH",
                "file_names": [],
            })
    
    # Print report
    print("\n" + "=" * 70)
    print("FINAL REPORT")
    print("=" * 70)
    print(f"{'Topic':<55} {'FC':>5} {'Q':>5} {'Status':<15}")
    print("-" * 70)
    
    for r in sorted(report, key=lambda x: (x["status"] != "SUCCESS", x["subject"], x["topic"])):
        icon = "✓" if r["status"] == "SUCCESS" else "⚠"
        print(f"{icon} {r['topic'][:53]:<53} {r['fc']:>5} {r['q']:>5}  {r['status']}")
    
    print("-" * 70)
    print(f"  TOTAL: {total_fc_inserted} flashcards, {total_q_inserted} quiz questions inserted")
    
    success_count = sum(1 for r in report if r["status"] == "SUCCESS")
    warning_count = sum(1 for r in report if r["status"] != "SUCCESS")
    print(f"  Topics: {success_count} SUCCESS, {warning_count} WARNING/MISSING")
    
    cursor.close()
    conn.close()
    print("\nDone.")

if __name__ == "__main__":
    main()
