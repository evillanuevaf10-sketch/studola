#!/usr/bin/env python3
"""
Parser for mcat_weeks7_8_master_cleaned.md
Extracts flashcards and quiz questions for each topic.
"""
import re
import json

INPUT = "/home/ubuntu/upload/mcat_weeks7_8_master_cleaned.md"

with open(INPUT, "r") as f:
    content = f.read()

# Split into topic blocks on top-level "# Topic Name" headers
# We want only real content topics (not the title line)
TOPIC_HEADERS = [
    "Physics - Light and Sound",
    "Organic Chemistry - Separations and Purifications",
    "Social Inequality",
    "General Chemistry - Atoms, Nuclear Decay, and Electronic Structure",
    "General Chemistry - Chemical Thermodynamics and Kinetics",
    "CARS - Advanced Strategy and Timed Practice",
    "MCAT Weeks 1-7 Cross-Topic Integration Review",
]

# Find line numbers for each topic
lines = content.split("\n")
topic_starts = {}
for i, line in enumerate(lines):
    for t in TOPIC_HEADERS:
        if line.strip() == f"# {t}":
            # Use the SECOND occurrence (first is duplicate lesson header)
            if t not in topic_starts:
                topic_starts[t] = i
            else:
                # Already found once, this is the real content start
                pass

# Actually find all occurrences and pick the first one per topic
topic_occurrences = {t: [] for t in TOPIC_HEADERS}
for i, line in enumerate(lines):
    for t in TOPIC_HEADERS:
        if line.strip() == f"# {t}":
            topic_occurrences[t].append(i)

# Build topic blocks: from first occurrence to next topic start
ordered_starts = []
for t in TOPIC_HEADERS:
    if topic_occurrences[t]:
        ordered_starts.append((topic_occurrences[t][0], t))
ordered_starts.sort()

topic_blocks = {}
for idx, (start, name) in enumerate(ordered_starts):
    end = ordered_starts[idx + 1][0] if idx + 1 < len(ordered_starts) else len(lines)
    topic_blocks[name] = "\n".join(lines[start:end])

def parse_flashcards(block):
    """Parse flashcards from a topic block."""
    cards = []
    # Find the ## Flashcards section
    fc_match = re.search(r'^## Flashcards\s*\n(.*?)(?=^## |\Z)', block, re.MULTILINE | re.DOTALL)
    if not fc_match:
        return cards
    fc_text = fc_match.group(1)
    
    # Match Card N pattern
    card_pattern = re.compile(
        r'\*\*Card\s+\d+\*\*\s*\nFront:\s*(.+?)\s*\nBack:\s*(.+?)(?=\n\*\*Card|\Z)',
        re.DOTALL
    )
    for m in card_pattern.finditer(fc_text):
        front = m.group(1).strip()
        back = m.group(2).strip()
        if front and back:
            cards.append({"front": front, "back": back})
    return cards

def parse_quiz(block):
    """Parse quiz questions from a topic block."""
    questions = []
    # Find the ## Quiz Questions section
    quiz_match = re.search(r'^## Quiz Questions\s*\n(.*?)(?=^## |\Z)', block, re.MULTILINE | re.DOTALL)
    if not quiz_match:
        return questions
    quiz_text = quiz_match.group(1)
    
    # Match Q pattern
    q_pattern = re.compile(
        r'\*\*Q(\d+)\.\*\*\s+(.+?)\n'
        r'A\)\s*(.+?)\n'
        r'B\)\s*(.+?)\n'
        r'C\)\s*(.+?)\n'
        r'D\)\s*(.+?)\n'
        r'\*\*Answer:\s*([A-D])\*\*\s*\n'
        r'\*\*Explanation:\*\*\s*(.+?)(?=\n\*\*Q\d+\.|\Z)',
        re.DOTALL
    )
    for m in q_pattern.finditer(quiz_text):
        q_text = m.group(2).strip()
        opt_a = m.group(3).strip()
        opt_b = m.group(4).strip()
        opt_c = m.group(5).strip()
        opt_d = m.group(6).strip()
        correct = m.group(7).strip()
        explanation = m.group(8).strip()
        questions.append({
            "question": q_text,
            "optionA": opt_a,
            "optionB": opt_b,
            "optionC": opt_c,
            "optionD": opt_d,
            "correctOption": correct,
            "explanation": explanation,
        })
    return questions

# Parse all topics
results = {}
for name in TOPIC_HEADERS:
    if name not in topic_blocks:
        print(f"WARNING: topic block not found for '{name}'")
        continue
    block = topic_blocks[name]
    flashcards = parse_flashcards(block)
    quiz = parse_quiz(block)
    results[name] = {"flashcards": flashcards, "quiz": quiz}
    print(f"  {name}: {len(flashcards)} flashcards, {len(quiz)} quiz questions")

# Save to JSON
with open("/home/ubuntu/medpass/scripts/weeks7_8_parsed.json", "w") as f:
    json.dump(results, f, indent=2)

print(f"\nTotal topics: {len(results)}")
total_fc = sum(len(v['flashcards']) for v in results.values())
total_q = sum(len(v['quiz']) for v in results.values())
print(f"Total flashcards: {total_fc}")
print(f"Total quiz questions: {total_q}")
