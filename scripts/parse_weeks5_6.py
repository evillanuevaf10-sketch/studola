#!/usr/bin/env python3
"""
Parser for mcat_weeks5_6_master.md - line-range based approach to handle duplicate headers
"""
import re

INPUT_FILE = '/home/ubuntu/upload/mcat_weeks5_6_master.md'
OUTPUT_SQL = '/home/ubuntu/medpass/scripts/weeks5_6_content.sql'

# Define each topic by the line range of its flashcard section
# Format: (topic_id, flashcard_start_line, quiz_start_line, end_line)
# Lines are 1-indexed as shown by grep
TOPIC_RANGES = [
    # (topic_id, fc_start, quiz_start, section_end)
    (30005, 55,   459,  1188),   # Organ Systems I (Circulatory/Respiratory/Renal)
    (30019, 1223, 1627, 2431),   # Physics - Fluids
    (30023, 2491, 2895, 3699),   # Social Structure (Psychology & Sociology)
    (30042, 3821, 4225, 5029),   # Organ Systems II (Digestive/Immune/Reproductive)
    (30021, 5174, 5578, 6382),   # Electrochemistry and Circuits
    (30043, 6422, 6826, 7630),   # Demographics
    (30044, 7651, 8055, 8861),   # CARS - Mid-Phase Review
    (30045, 8923, 9327, 10133),  # CARS - Continued Timed Practice
    (30046, 10196, 10600, 11406), # Acid-Base Balance
]

NEW_TOPICS = [
    (30042, 1, 'organ-systems-ii', 'Organ Systems II - Digestive, Immune & Reproductive', 10),
    (30043, 6, 'demographics', 'Demographics & Health Disparities', 5),
    (30044, 7, 'cars-mid-phase-review', 'CARS - Mid-Phase Review & Strategy', 5),
    (30045, 7, 'cars-continued-practice', 'CARS - Continued Timed Practice', 6),
    (30046, 3, 'acid-base-balance', 'Acid-Base Balance', 4),
]

def escape_sql(s):
    if s is None:
        return 'NULL'
    s = str(s)
    s = s.replace('\\', '\\\\')
    s = s.replace("'", "\\'")
    s = s.replace('\n', '\\n')
    s = s.replace('\r', '')
    return f"'{s}'"

def parse_section(lines, fc_start, quiz_start, section_end, topic_id):
    """Parse flashcards and quiz questions from a line range."""
    # lines is 0-indexed, fc_start/quiz_start/section_end are 1-indexed
    fc_lines = lines[fc_start-1:quiz_start-1]
    quiz_lines = lines[quiz_start-1:section_end]
    
    fc_text = ''.join(fc_lines)
    quiz_text = ''.join(quiz_lines)
    
    # Parse flashcards
    flashcards = []
    card_pattern = re.compile(
        r'\*\*Card\s+\d+\*\*\s*\nFront:\s*(.*?)\nBack:\s*(.*?)(?=\n\*\*Card\s+\d+|\Z)',
        re.DOTALL
    )
    for m in card_pattern.finditer(fc_text):
        front = m.group(1).strip()
        back = m.group(2).strip()
        if front and back and len(front) > 3:
            flashcards.append({'topic_id': topic_id, 'front': front, 'back': back})
    
    # Parse quiz questions
    questions = []
    q_pattern = re.compile(
        r'\*?\*?Q\d+[\.\)]\*?\*?\s*(.*?)\n'
        r'A[\)\.]\s*(.*?)\n'
        r'B[\)\.]\s*(.*?)\n'
        r'C[\)\.]\s*(.*?)\n'
        r'D[\)\.]\s*(.*?)\n'
        r'\*?\*?Answer:\s*([A-D])\*?\*?'
        r'(?:\s*\*?\*?Explanation:\*?\*?\s*(.*?))?(?=\n\*?\*?Q\d+|\Z)',
        re.DOTALL
    )
    for m in q_pattern.finditer(quiz_text):
        q_text = m.group(1).strip()
        opt_a = m.group(2).strip()
        opt_b = m.group(3).strip()
        opt_c = m.group(4).strip()
        opt_d = m.group(5).strip()
        correct = m.group(6).strip().upper()
        explanation = m.group(7).strip() if m.group(7) else ''
        if q_text and opt_a and correct in ['A', 'B', 'C', 'D']:
            questions.append({
                'topic_id': topic_id,
                'question': q_text,
                'optionA': opt_a,
                'optionB': opt_b,
                'optionC': opt_c,
                'optionD': opt_d,
                'correct': correct,
                'explanation': explanation,
                'difficulty': 'medium'
            })
    
    return flashcards, questions

def generate_sql(all_flashcards, all_questions, output_file):
    topic_ids = sorted(set(list(all_flashcards.keys()) + list(all_questions.keys())))
    topic_ids_str = ','.join(str(t) for t in topic_ids)
    flashcards = [fc for fcs in all_flashcards.values() for fc in fcs]
    questions = [q for qs in all_questions.values() for q in qs]

    with open(output_file, 'w', encoding='utf-8') as f:
        f.write("-- Create new topics\n")
        for (tid, subj_id, slug, name, sort_order) in NEW_TOPICS:
            f.write(f"INSERT IGNORE INTO topics (id, subjectId, slug, name, sortOrder, xpReward) VALUES "
                    f"({tid}, {subj_id}, '{slug}', '{name}', {sort_order}, 50);\n")
        f.write("\n")

        f.write(f"-- Clear existing content\n")
        f.write(f"DELETE FROM flashcards WHERE topicId IN ({topic_ids_str});\n")
        f.write(f"DELETE FROM quiz_questions WHERE topicId IN ({topic_ids_str});\n\n")

        f.write(f"-- Insert {len(flashcards)} flashcards\n")
        for i in range(0, len(flashcards), 100):
            batch = flashcards[i:i+100]
            f.write("INSERT INTO flashcards (topicId, front, back) VALUES\n")
            rows = [f"  ({fc['topic_id']}, {escape_sql(fc['front'])}, {escape_sql(fc['back'])})" for fc in batch]
            f.write(',\n'.join(rows) + ';\n\n')

        f.write(f"-- Insert {len(questions)} quiz questions\n")
        for i in range(0, len(questions), 50):
            batch = questions[i:i+50]
            f.write("INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty) VALUES\n")
            rows = [
                f"  ({q['topic_id']}, {escape_sql(q['question'])}, "
                f"{escape_sql(q['optionA'])}, {escape_sql(q['optionB'])}, {escape_sql(q['optionC'])}, {escape_sql(q['optionD'])}, "
                f"'{q['correct']}', {escape_sql(q['explanation'])}, {escape_sql(q['difficulty'])})"
                for q in batch
            ]
            f.write(',\n'.join(rows) + ';\n\n')

if __name__ == '__main__':
    print(f"Reading {INPUT_FILE}...")
    with open(INPUT_FILE, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    print(f"Total lines: {len(lines)}")

    all_flashcards = {}
    all_questions = {}

    for (topic_id, fc_start, quiz_start, section_end) in TOPIC_RANGES:
        fcs, qs = parse_section(lines, fc_start, quiz_start, section_end, topic_id)
        all_flashcards[topic_id] = fcs
        all_questions[topic_id] = qs

    total_fc = sum(len(v) for v in all_flashcards.values())
    total_qq = sum(len(v) for v in all_questions.values())
    print(f"Total flashcards: {total_fc}")
    print(f"Total quiz questions: {total_qq}")
    print("Per-topic breakdown:")
    for tid in sorted(all_flashcards.keys()):
        fc = len(all_flashcards.get(tid, []))
        qq = len(all_questions.get(tid, []))
        print(f"  Topic {tid}: {fc} flashcards, {qq} questions")

    print(f"\nGenerating SQL → {OUTPUT_SQL}...")
    generate_sql(all_flashcards, all_questions, OUTPUT_SQL)
    print("Done!")
