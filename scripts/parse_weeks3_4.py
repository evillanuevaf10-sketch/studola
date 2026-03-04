#!/usr/bin/env python3
"""
Parser for mcat_weeks3_4_master.md
8 topics, 100 flashcards + 100 quiz questions each
"""
import re
import json

INPUT_FILE = '/home/ubuntu/upload/mcat_weeks3_4_master.md'
OUTPUT_SQL = '/home/ubuntu/medpass/scripts/weeks3_4_content.sql'

# Topic mapping: file topic header → DB topic ID
# New topics that need to be created first are handled in the SQL
TOPIC_MAP = {
    'Cell Biology: Assemblies of Molecules, Cells, and Groups of Cells': 30003,
    'Organic Chemistry - Structure and Function of Biologically Relevant Molecules': 30015,
    'Sensation & Perception - Sensing the Environment': 30040,  # new
    'CARS - Inference and Application': 30027,
    'Nervous & Endocrine Systems': 30004,
    'Physics - Translational Motion, Forces, Work, Energy, and Equilibrium': 30018,
    'Social Interactions': 30023,
    'CARS - Timed Practice and Strategy Refinement': 30041,  # new
}

# New topics to create (id, subjectId, slug, name, sortOrder)
NEW_TOPICS = [
    (30040, 1, 'sensation-perception', 'Sensation & Perception', 9),
    (30041, 7, 'cars-timed-practice', 'CARS - Timed Practice & Strategy', 4),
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

def parse_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Split by top-level topic headers (# TopicName)
    # Find all topic sections
    topic_sections = re.split(r'\n(?=# (?!MCAT Complete))', content)
    
    all_flashcards = {}
    all_questions = {}
    
    for section in topic_sections:
        # Identify which topic this is
        topic_id = None
        for topic_name, tid in TOPIC_MAP.items():
            if topic_name in section[:200]:
                topic_id = tid
                break
        
        if topic_id is None:
            continue
        
        # Parse flashcards
        flashcards = []
        # Pattern: **Card N**\nFront: ...\nBack: ...
        card_pattern = re.compile(
            r'\*\*Card\s+\d+\*\*\s*\nFront:\s*(.*?)\nBack:\s*(.*?)(?=\n\*\*Card|\n## Quiz|\Z)',
            re.DOTALL
        )
        for m in card_pattern.finditer(section):
            front = m.group(1).strip()
            back = m.group(2).strip()
            if front and back:
                flashcards.append({'topic_id': topic_id, 'front': front, 'back': back})
        
        # Parse quiz questions
        questions = []
        # Pattern: **Q1.** or Q1. ... A) ... B) ... C) ... D) ... **Answer: X** **Explanation:** ...
        quiz_section_match = re.search(r'## Quiz Questions(.*?)(?=\n# |\Z)', section, re.DOTALL)
        if quiz_section_match:
            quiz_text = quiz_section_match.group(1)
            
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
                
                if q_text and opt_a and correct in ['A','B','C','D']:
                    questions.append({
                        'topic_id': topic_id,
                        'question': q_text,
                        'options': json.dumps([opt_a, opt_b, opt_c, opt_d]),
                        'correct_index': ord(correct) - ord('A'),
                        'explanation': explanation,
                        'difficulty': 'medium'
                    })
        
        if topic_id not in all_flashcards:
            all_flashcards[topic_id] = []
            all_questions[topic_id] = []
        all_flashcards[topic_id].extend(flashcards)
        all_questions[topic_id].extend(questions)
    
    return all_flashcards, all_questions

def generate_sql(all_flashcards, all_questions, output_file):
    topic_ids = set(all_flashcards.keys()) | set(all_questions.keys())
    topic_ids_str = ','.join(str(t) for t in sorted(topic_ids))
    
    flashcards = [fc for fcs in all_flashcards.values() for fc in fcs]
    questions = [q for qs in all_questions.values() for q in qs]
    
    with open(output_file, 'w', encoding='utf-8') as f:
        # Create new topics if needed
        f.write("-- Create new topics if they don't exist\n")
        for (tid, subj_id, slug, name, sort_order) in NEW_TOPICS:
            f.write(f"INSERT IGNORE INTO topics (id, subjectId, slug, name, sortOrder, xpReward) VALUES "
                    f"({tid}, {subj_id}, '{slug}', '{name}', {sort_order}, 50);\n")
        f.write("\n")
        
        f.write(f"-- Delete existing content for these topics\n")
        f.write(f"DELETE FROM flashcards WHERE topicId IN ({topic_ids_str});\n")
        f.write(f"DELETE FROM quiz_questions WHERE topicId IN ({topic_ids_str});\n\n")
        
        # Insert flashcards in batches of 100
        f.write(f"-- Insert {len(flashcards)} flashcards\n")
        batch_size = 100
        for i in range(0, len(flashcards), batch_size):
            batch = flashcards[i:i+batch_size]
            f.write("INSERT INTO flashcards (topicId, front, back) VALUES\n")
            rows = []
            for fc in batch:
                rows.append(f"  ({fc['topic_id']}, {escape_sql(fc['front'])}, {escape_sql(fc['back'])})")
            f.write(',\n'.join(rows))
            f.write(';\n\n')
        
        # Insert quiz questions in batches of 50
        f.write(f"-- Insert {len(questions)} quiz questions\n")
        for i in range(0, len(questions), 50):
            batch = questions[i:i+50]
            f.write("INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty) VALUES\n")
            rows = []
            for q in batch:
                opts = json.loads(q['options'])
                correct_letter = chr(ord('A') + q['correct_index'])
                rows.append(
                    f"  ({q['topic_id']}, {escape_sql(q['question'])}, "
                    f"{escape_sql(opts[0])}, {escape_sql(opts[1])}, {escape_sql(opts[2])}, {escape_sql(opts[3])}, "
                    f"'{correct_letter}', {escape_sql(q['explanation'])}, {escape_sql(q['difficulty'])})"
                )
            f.write(',\n'.join(rows))
            f.write(';\n\n')

if __name__ == '__main__':
    print(f"Parsing {INPUT_FILE}...")
    all_flashcards, all_questions = parse_file(INPUT_FILE)
    
    total_fc = sum(len(v) for v in all_flashcards.values())
    total_qq = sum(len(v) for v in all_questions.values())
    print(f"Total flashcards parsed: {total_fc}")
    print(f"Total quiz questions parsed: {total_qq}")
    print("Per-topic counts:")
    for tid in sorted(set(list(all_flashcards.keys()) + list(all_questions.keys()))):
        fc_count = len(all_flashcards.get(tid, []))
        qq_count = len(all_questions.get(tid, []))
        print(f"  Topic {tid}: {fc_count} flashcards, {qq_count} questions")
    
    print(f"\nGenerating SQL to {OUTPUT_SQL}...")
    generate_sql(all_flashcards, all_questions, OUTPUT_SQL)
    print("Done!")
