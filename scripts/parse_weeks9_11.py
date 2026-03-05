#!/usr/bin/env python3
"""Parser for mcat_weeks9_11_master.md — extracts flashcards and quiz questions per topic."""

import re
import json

SOURCE = "/home/ubuntu/upload/mcat_weeks9_11_master.md"

# Topic name -> subject_id mapping (use canonical names)
SUBJECT_MAP = {
    "Genetics & Genetic Diversity": 1,
    "Water, Solutions & Acid-Base Chemistry": 3,
    "Attitude & Behavior Change": 6,
    "Molecular Structure & Intermolecular Forces": 3,
    "Self-Identity & Social Identity": 6,
    "Prokaryotes & Viruses": 1,
    "Social Thinking: Attribution, Prejudice & Stereotypes": 6,
    "CARS: Passage Analysis & Argument Structure": 7,
}

# Raw header -> canonical name
CANONICAL = {
    "Genetics & Genetic Diversity": "Genetics & Genetic Diversity",
    "Water, Solutions & Acid-Base Chemistry": "Water, Solutions & Acid-Base Chemistry",
    "Attitude & Behavior Change": "Attitude & Behavior Change",
    "Molecular Structure & Intermolecular Forces": "Molecular Structure & Intermolecular Forces",
    "Self-Identity & Social Identity": "Self-Identity & Social Identity",
    "Prokaryotes & Viruses": "Prokaryotes & Viruses",
    "Social Thinking — Attribution, Prejudice & Stereotypes": "Social Thinking: Attribution, Prejudice & Stereotypes",
    "Social Thinking: Attribution, Prejudice & Stereotypes": "Social Thinking: Attribution, Prejudice & Stereotypes",
    "CARS — Passage Analysis & Argument Structure": "CARS: Passage Analysis & Argument Structure",
    "CARS: Passage Analysis & Argument Structure": "CARS: Passage Analysis & Argument Structure",
}

with open(SOURCE, "r", encoding="utf-8") as f:
    lines = f.readlines()

# First pass: find all occurrences of each canonical topic header with line numbers
occurrences = {}  # canonical -> list of line indices
for i, line in enumerate(lines):
    stripped = line.rstrip('\n')
    if stripped.startswith("# ") and not stripped.startswith("# MCAT Complete"):
        raw = stripped[2:].strip()
        canonical = CANONICAL.get(raw)
        if canonical:
            occurrences.setdefault(canonical, []).append(i)

print("Header occurrences:")
for k, v in occurrences.items():
    print(f"  {k}: lines {v}")

# For each topic, pick the occurrence that has flashcards (has "## Flashcards" after it)
# Strategy: use the occurrence whose following content contains "## Flashcards"
def find_content_block(canonical, occ_lines):
    """Return the content block (list of lines) for the given topic."""
    # Find which occurrence has flashcards
    for idx, start_line in enumerate(occ_lines):
        # Determine end: next topic header or EOF
        end_line = len(lines)
        for other_canonical, other_occs in occurrences.items():
            for occ in other_occs:
                if occ > start_line and occ < end_line:
                    end_line = occ
        
        block = "".join(lines[start_line:end_line])
        if "## Flashcards" in block and "## Quiz Questions" in block:
            return block
    return ""

topic_blocks = {}
for canonical in SUBJECT_MAP:
    occs = occurrences.get(canonical, [])
    if not occs:
        print(f"WARNING: No occurrences found for {canonical}")
        continue
    block = find_content_block(canonical, occs)
    topic_blocks[canonical] = block

print(f"\nFound {len(topic_blocks)} topics")

def parse_flashcards(block):
    cards = []
    fc_match = re.search(r'## Flashcards\n(.*?)(?=\n## Quiz|\Z)', block, re.DOTALL)
    if not fc_match:
        return cards
    fc_text = fc_match.group(1)
    card_splits = re.split(r'\*\*Card \d+\*\*\s*\n?', fc_text)
    for chunk in card_splits:
        chunk = chunk.strip()
        if not chunk:
            continue
        front_m = re.search(r'Front:\s*(.+?)(?=\nBack:|\Z)', chunk, re.DOTALL)
        back_m = re.search(r'Back:\s*(.+?)$', chunk, re.DOTALL)
        if front_m and back_m:
            front = front_m.group(1).strip()
            back = back_m.group(1).strip()
            if front and back:
                cards.append({"front": front, "back": back})
    return cards

def parse_quiz(block):
    questions = []
    quiz_match = re.search(r'## Quiz Questions\n(.*?)$', block, re.DOTALL)
    if not quiz_match:
        return questions
    quiz_text = quiz_match.group(1)
    q_splits = re.split(r'\*\*Q\d+\.\*\*\s*', quiz_text)
    for chunk in q_splits:
        chunk = chunk.strip()
        if not chunk:
            continue
        lines_q = chunk.split('\n')
        if not lines_q:
            continue
        question_text = lines_q[0].strip()
        options = {}
        correct = None
        explanation = ""
        for line in lines_q[1:]:
            line = line.strip()
            opt_m = re.match(r'^([A-D])\)\s*(.+)', line)
            if opt_m:
                options[opt_m.group(1)] = opt_m.group(2).strip()
            ans_m = re.match(r'\*\*Answer:\s*([A-D])\*\*', line)
            if ans_m:
                correct = ans_m.group(1)
            exp_m = re.match(r'\*\*Explanation:\*\*\s*(.+)', line)
            if exp_m:
                explanation = exp_m.group(1).strip()
        if question_text and len(options) >= 4 and correct:
            questions.append({
                "question": question_text,
                "optionA": options.get("A", ""),
                "optionB": options.get("B", ""),
                "optionC": options.get("C", ""),
                "optionD": options.get("D", ""),
                "correctOption": correct,
                "explanation": explanation,
            })
    return questions

results = {}
for topic_name, block in topic_blocks.items():
    flashcards = parse_flashcards(block)
    quiz = parse_quiz(block)
    results[topic_name] = {
        "subject_id": SUBJECT_MAP[topic_name],
        "flashcards": flashcards,
        "quiz": quiz,
    }
    print(f"  {topic_name}: {len(flashcards)} FC, {len(quiz)} Q")

with open("/home/ubuntu/medpass/scripts/weeks9_11_data.json", "w") as f:
    json.dump(results, f, indent=2)

print("\nSaved to weeks9_11_data.json")
